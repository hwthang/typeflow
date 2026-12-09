import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ContentError } from '../models/learning-content.model';
import { ContentGeneratorService } from './content-generator.service';
import { TypingEngineService } from './typing-engine.service';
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
