import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ContentError } from '../models/learning-content.model';
import { ContentGeneratorService } from './content-generator.service';
import { getCompletedWordIds } from '../utils/content-generation.util';
import { TypingEngineService } from './typing-engine.service';
import { VocabularyProgressService } from './vocabulary-progress.service';
import { TypingTimerService } from './typing-timer.service';

const dataset = (topicId: string, words: string[]) => ({
  topicId,
  topicName: topicId.toUpperCase(),
  items: words.map((word, i) => ({ id: `${topicId}-${i}`, word, meaning: 'nghĩa', example: '' })),
});

describe('ContentGeneratorService', () => {
  let service: ContentGeneratorService;
  let http: HttpTestingController;

  /** Tải topic với các phản hồi giả; `null` mô phỏng file bị thiếu. */
  function load(responses: Record<string, unknown>): void {
    service.loadTopics().subscribe();
    http.expectOne('data/topics/index.json').flush({ topics: Object.keys(responses) });
    for (const [id, body] of Object.entries(responses)) {
      const request = http.expectOne(`data/topics/${id}.json`);
      if (body === null) request.flush('not found', { status: 404, statusText: 'Not Found' });
      else request.flush(body as object);
    }
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ContentGeneratorService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    TestBed.inject(TypingTimerService).stop();
  });

  it('loads topics and reports ready', () => {
    load({ a: dataset('a', ['alpha']), b: dataset('b', ['beta']) });
    expect(service.status()).toBe('ready');
    expect(service.topics().map((t) => t.topicId)).toEqual(['a', 'b']);
  });

  it('keeps working when one topic is missing, and reports the issue', () => {
    load({ a: dataset('a', ['alpha']), b: null });
    expect(service.status()).toBe('ready');
    expect(service.topics()).toHaveLength(1);
    expect(service.issues()).toHaveLength(1);
  });

  it('reports an error when no topic is usable (invalid and empty data)', () => {
    load({ a: { topicId: 'a', items: [] }, b: 'garbage' });
    expect(service.status()).toBe('error');
    expect(service.issues()).toHaveLength(2);
  });

  it('reports an error when the manifest is missing', () => {
    service.loadTopics().subscribe();
    http.expectOne('data/topics/index.json').flush('nope', { status: 404, statusText: 'Not Found' });
    expect(service.status()).toBe('error');
  });

  it('topic mode only uses words of the selected topic', () => {
    load({ a: dataset('a', ['alpha', 'apple']), b: dataset('b', ['beta', 'bravo']) });
    const content = service.generateContent({ mode: 'topic', topicId: 'a' }, 30);
    const words = content.segments.map((s) => s.item.word);
    expect(words.every((w) => ['alpha', 'apple'].includes(w))).toBe(true);
    expect(content.topicName).toBe('A');
  });

  it('prefers words that have not been practiced yet', () => {
    load({ a: dataset('a', ['w0', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9']) });
    const seenIds = new Set(['a-0', 'a-1', 'a-2', 'a-3', 'a-4', 'a-5', 'a-6', 'a-7']);
    const content = service.generateContent({ mode: 'topic', topicId: 'a' }, 30, { seenIds });
    const firstTwo = content.segments
      .slice(0, 2)
      .map((s) => s.item.id)
      .sort();
    expect(firstTwo).toEqual(['a-8', 'a-9']);
  });

  it('describes the vocabulary scope used to track progress', () => {
    load({ a: dataset('a', ['alpha', 'alpha2']), b: dataset('b', ['alpha', 'beta']) });
    expect(service.getScope({ mode: 'topic', topicId: 'a' }).key).toBe('a');
    const random = service.getScope({ mode: 'random', topicId: null });
    expect(random.key).toBe('random');
    expect(random.items.map((i) => i.word)).toEqual(['alpha', 'alpha2', 'beta']); // đã loại trùng
  });

  it('random mode combines every topic and varies between runs', () => {
    load({ a: dataset('a', ['alpha', 'apple', 'ant']), b: dataset('b', ['beta', 'bravo', 'bee']) });
    const first = service.generateContent({ mode: 'random', topicId: null }, 30);
    const words = new Set(first.segments.map((s) => s.item.word));
    expect(['alpha', 'beta'].every((w) => words.has(w))).toBe(true);

    const texts = new Set(
      Array.from({ length: 10 }, () => service.generateContent({ mode: 'random', topicId: null }, 30).text),
    );
    expect(texts.size).toBeGreaterThan(1);
  });

  it('throws a friendly ContentError for an unknown topic or no data', () => {
    load({ a: dataset('a', ['alpha']) });
    expect(() => service.generateContent({ mode: 'topic', topicId: 'zzz' }, 30)).toThrow(ContentError);
  });

  it('covers a whole topic across short sessions once progress is tracked (integration)', () => {
    localStorage.clear();
    const words = Array.from({ length: 40 }, (_, i) => 'word' + String(i).padStart(2, '0'));
    load({ a: dataset('a', words) });
    const progress = TestBed.inject(VocabularyProgressService);
    const scope = service.getScope({ mode: 'topic', topicId: 'a' });

    const practiced = new Set<string>();
    let sessions = 0;
    while (practiced.size < words.length && sessions < 10) {
      const content = service.generateContent({ mode: 'topic', topicId: 'a' }, 30, {
        seenIds: progress.seenIds(scope.key),
      });
      // Mỗi lượt ngắn người dùng chỉ gõ xong 10 từ đầu tiên của văn bản.
      const typedLength = content.segments[9].end;
      const ids = getCompletedWordIds(content, typedLength);
      ids.forEach((id) => practiced.add(id));
      progress.markSeen(scope.key, ids, scope.items);
      sessions++;
    }

    expect(practiced.size).toBe(40);
    expect(sessions).toBe(4); // 40 từ / 10 từ mỗi lượt, không từ nào bị bỏ sót hay lặp lại sớm
    expect(progress.countSeen(scope.key, scope.items)).toBe(0); // đủ vòng nên tự bắt đầu vòng mới
  });

  it('feeds the typing engine (integration)', () => {
    load({ a: dataset('a', ['alpha', 'apple']) });
    const engine = TestBed.inject(TypingEngineService);
    const content = service.generateContent({ mode: 'topic', topicId: 'a' }, 30);
    engine.resetTypingSession(content, 30);
    engine.updateInput(content.text.slice(0, 5));
    expect(engine.state()).toBe('running');
    expect(engine.statistics().accuracy).toBe(100);
  });
});
