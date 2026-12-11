import { LearningItem } from '../models/learning-content.model';
import {
  buildWordSequence,
  composeContent,
  dedupeItemsByWord,
  estimateRequiredCharacters,
  UNLIMITED_BATCH_CHARACTERS,
} from './content-generation.util';

const item = (word: string, id = word): LearningItem => ({ id, word, meaning: 'm', examples: [] });

describe('estimateRequiredCharacters', () => {
  it('grows with the duration', () => {
    expect(estimateRequiredCharacters(60)).toBeGreaterThan(estimateRequiredCharacters(30));
    expect(estimateRequiredCharacters(30)).toBe(375);
  });

  it('uses a fixed batch size when there is no time limit', () => {
    expect(estimateRequiredCharacters(0)).toBe(UNLIMITED_BATCH_CHARACTERS);
  });
});

describe('dedupeItemsByWord', () => {
  it('keeps the first item of repeated words, ignoring case', () => {
    const result = dedupeItemsByWord([item('Apple', 'a'), item('apple', 'b'), item('pear')]);
    expect(result.map((i) => i.id)).toEqual(['a', 'pear']);
  });
});

describe('buildWordSequence', () => {
  const items = ['apple', 'database', 'network', 'security'].map((w) => item(w));

  it('returns an empty sequence for an empty dataset', () => {
    expect(buildWordSequence([], 100)).toEqual([]);
  });

  it('generates enough characters', () => {
    const text = buildWordSequence(items, 200).map((i) => i.word).join(' ');
    expect(text.length).toBeGreaterThanOrEqual(200 - 1);
  });

  it('does not repeat a word within the first pass when enough unique words exist', () => {
    const sequence = buildWordSequence(items, 20);
    const words = sequence.map((i) => i.word);
    expect(new Set(words).size).toBe(words.length);
  });

  it('repeats a short dataset when necessary and never puts equal words side by side', () => {
    const sequence = buildWordSequence([item('a'), item('b')], 60);
    expect(sequence.length).toBeGreaterThan(2);
    for (let i = 1; i < sequence.length; i++) {
      expect(sequence[i].word).not.toBe(sequence[i - 1].word);
    }
  });

  it('terminates for a single-word dataset', () => {
    expect(buildWordSequence([item('only')], 30).length).toBeGreaterThan(1);
  });

  it('does not modify the input items', () => {
    const copy = [...items];
    buildWordSequence(items, 100);
    expect(items).toEqual(copy);
  });
});

describe('composeContent', () => {
  it('joins words with spaces and records their positions', () => {
    const content = composeContent([item('ab'), item('cde')], {
      mode: 'random',
      topicId: null,
      topicName: null,
    });
    expect(content.text).toBe('ab cde');
    expect(content.segments.map((s) => [s.start, s.end])).toEqual([
      [0, 2],
      [3, 6],
    ]);
  });
});
