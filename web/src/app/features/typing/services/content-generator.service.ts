import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { ContentError, TopicDataset } from '../models/learning-content.model';
import { GeneratedContent } from '../models/typing-session.model';
import { TypingMode } from '../models/typing-settings.model';
import {
  buildWordSequence,
  composeContent,
  estimateRequiredCharacters,
} from '../utils/content-generation.util';
import { validateManifest, validateTopicDataset } from '../utils/content-validator.util';

const TOPICS_BASE_URL = 'data/topics';

export type ContentLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

type TopicLoadResult = { dataset: TopicDataset } | { issue: string };

/**
 * Tải dữ liệu từ vựng và sinh nội dung gõ.
 * Service này không phụ thuộc engine, timer hay UI nên có thể thêm chiến lược sinh nội dung mới.
 */
@Injectable({ providedIn: 'root' })
export class ContentGeneratorService {
  private readonly http = inject(HttpClient);

  private readonly _topics = signal<readonly TopicDataset[]>([]);
  private readonly _status = signal<ContentLoadStatus>('idle');
  private readonly _issues = signal<readonly string[]>([]);

  readonly topics = this._topics.asReadonly();
  readonly status = this._status.asReadonly();
  /** Thông báo thân thiện cho các topic không tải được. */
  readonly issues = this._issues.asReadonly();

  /**
   * Tải manifest rồi tải song song từng topic. Một topic lỗi không làm hỏng các topic còn lại;
   * chỉ khi không có topic nào dùng được thì trạng thái mới là `error`.
   */
  loadTopics(): Observable<void> {
    this._status.set('loading');
    this._issues.set([]);

    return this.http.get<unknown>(`${TOPICS_BASE_URL}/index.json`).pipe(
      map((raw) => validateManifest(raw)),
      switchMap((ids) => forkJoin(ids.map((id) => this.loadTopic(id)))),
      tap((results) => this.applyLoadResults(results)),
      map(() => undefined),
      catchError((error: unknown) => {
        this._topics.set([]);
        this._issues.set([this.describeError(error, 'the topic list')]);
        this._status.set('error');
        return of(undefined);
      }),
    );
  }

  /**
   * Sinh nội dung cho một bài thi.
   * - Random: gộp từ vựng của mọi topic đã tải rồi xáo trộn.
   * - Topic: chỉ dùng từ vựng của topic được chọn.
   *
   * @throws ContentError nếu không có dữ liệu phù hợp.
   */
  generateContent(
    request: { mode: TypingMode; topicId: string | null },
    durationSeconds: number,
    random: () => number = Math.random,
  ): GeneratedContent {
    const requiredCharacters = estimateRequiredCharacters(durationSeconds);

    if (request.mode === 'topic') {
      const topic = this._topics().find((candidate) => candidate.topicId === request.topicId);
      if (!topic) {
        throw new ContentError('This topic is not available. Please choose another topic.');
      }
      return composeContent(buildWordSequence(topic.items, requiredCharacters, random), {
        mode: 'topic',
        topicId: topic.topicId,
        topicName: topic.topicName,
      });
    }

    const allItems = this._topics().flatMap((topic) => topic.items);
    if (allItems.length === 0) {
      throw new ContentError('No vocabulary is available to practice.');
    }
    return composeContent(buildWordSequence(allItems, requiredCharacters, random), {
      mode: 'random',
      topicId: null,
      topicName: null,
    });
  }

  private loadTopic(id: string): Observable<TopicLoadResult> {
    return this.http.get<unknown>(`${TOPICS_BASE_URL}/${id}.json`).pipe(
      map((raw): TopicLoadResult => ({ dataset: validateTopicDataset(raw, id) })),
      catchError((error: unknown) => of({ issue: this.describeError(error, `topic "${id}"`) })),
    );
  }

  private applyLoadResults(results: readonly TopicLoadResult[]): void {
    const datasets: TopicDataset[] = [];
    const issues: string[] = [];
    const seenIds = new Set<string>();

    for (const result of results) {
      if ('issue' in result) {
        issues.push(result.issue);
      } else if (seenIds.has(result.dataset.topicId)) {
        issues.push(`Topic "${result.dataset.topicId}" is defined more than once.`);
      } else {
        seenIds.add(result.dataset.topicId);
        datasets.push(result.dataset);
      }
    }

    this._topics.set(datasets);
    this._issues.set(issues);
    this._status.set(datasets.length > 0 ? 'ready' : 'error');
  }

  private describeError(error: unknown, subject: string): string {
    if (error instanceof ContentError) return error.message;
    return `Could not load ${subject}. The file may be missing or invalid.`;
  }
}
