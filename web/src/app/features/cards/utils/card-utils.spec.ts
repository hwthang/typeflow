import { CardItem } from '../models/card.model';
import { compareAnswer, isCorrectAnswer, splitNote } from './answer-matching.util';
import { createDeck, deckKey, isDeckFor, skipCurrent } from './card-deck.util';

const items: CardItem[] = Array.from({ length: 200 }, (_, i) => ({
  id: `c-${i}`,
  term: `term ${i}`,
  meaning: `nghĩa ${i}`,
  ipa: '',
  partOfSpeech: '',
  pattern: '',
  examples: [],
}));

describe('isCorrectAnswer', () => {
  it('ignores case, extra spaces, tone placement and Unicode form', () => {
    expect(isCorrectAnswer('  Hoạt động  ngoại khóa ', 'hoạt động ngoại khoá')).toBe(true);
    expect(isCorrectAnswer('giáo dục'.normalize('NFD'), 'giáo dục')).toBe(true);
  });

  it('requires the diacritics and every word', () => {
    expect(isCorrectAnswer('giao duc', 'giáo dục')).toBe(false);
    expect(isCorrectAnswer('giáo', 'giáo dục')).toBe(false);
    expect(isCorrectAnswer('dạy', 'đạy')).toBe(false);
  });

  it('marks characters word by word', () => {
    const [first, second] = compareAnswer('khóa hx', 'khoá học');
    expect(first.every((c) => c.status === 'correct')).toBe(true);
    expect(second.map((c) => c.status)).toEqual(['correct', 'incorrect', 'pending']);
  });
});

describe('splitNote', () => {
  it('keeps parenthesised notes out of the text to type', () => {
    expect(splitNote('dịch chuyển xã hội (giữa các tầng lớp)')).toEqual({
      answer: 'dịch chuyển xã hội',
      note: '(giữa các tầng lớp)',
    });
    expect(splitNote('bảo tồn (rừng); giữ').answer).toBe('bảo tồn; giữ');
  });
});

describe('card deck', () => {
  it('uses every item once, half typed as term and half as meaning, mixed together', () => {
    const deck = createDeck(items);

    expect(isDeckFor(deck, items)).toBe(true);
    expect(deck.cards.filter((card) => card.direction === 'term')).toHaveLength(100);
    const firstHalf = deck.cards.slice(0, 100);
    expect(new Set(firstHalf.map((card) => card.direction)).size).toBe(2);
  });

  it('asks every card in one direction in the single-direction modes', () => {
    expect(createDeck(items, 'term').cards.every((card) => card.direction === 'term')).toBe(true);
    expect(createDeck(items, 'meaning').cards.every((card) => card.direction === 'meaning')).toBe(
      true,
    );
  });

  it('keeps separate progress per topic and mode, and the old key for mixed', () => {
    expect(deckKey('basic-a1', 'mixed')).toBe('basic-a1');
    expect(
      new Set([deckKey('t', 'term'), deckKey('t', 'meaning'), deckKey('t', 'mixed')]).size,
    ).toBe(3);
  });

  it('changes the typed side between plays', () => {
    const side = () =>
      new Map(createDeck(items).cards.map((card) => [card.id, card.direction] as const));
    const first = side();
    const second = side();

    expect([...first].some(([id, direction]) => second.get(id) !== direction)).toBe(true);
  });

  it('moves a skipped card to the end without counting it', () => {
    const deck = createDeck(items);
    const skipped = skipCurrent(deck);

    expect(skipped.done).toBe(0);
    expect(skipped.cards.at(-1)).toEqual(deck.cards[0]);
    expect(isDeckFor(skipped, items)).toBe(true);
  });

  it('rejects a saved deck when the data has changed', () => {
    expect(isDeckFor(createDeck(items), items.slice(1))).toBe(false);
  });
});
