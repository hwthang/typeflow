import { shuffleArray } from '../../typing/utils/shuffle.util';
import { CardDirection, CardItem, Deck } from '../models/card.model';

/**
 * Tạo lượt chơi mới: mỗi từ xuất hiện đúng một lần theo thứ tự ngẫu nhiên, một nửa phải gõ thuật ngữ
 * và một nửa phải gõ nghĩa. Danh sách hướng được xáo độc lập với thứ tự từ, nên mỗi lượt một từ có
 * thể bị hỏi theo hướng khác và hai hướng trộn lẫn nhau.
 */
export function createDeck(items: readonly CardItem[], random: () => number = Math.random): Deck {
  const directions = shuffleArray(
    items.map((_, i): CardDirection => (i % 2 === 0 ? 'term' : 'meaning')),
    random,
  );
  return {
    cards: shuffleArray(items, random).map((item, i) => ({
      id: item.id,
      direction: directions[i],
    })),
    done: 0,
  };
}

/** Lượt đã lưu chỉ dùng được khi chứa đúng bộ từ hiện tại (dữ liệu chưa thay đổi). */
export function isDeckFor(deck: Deck, items: readonly CardItem[]): boolean {
  const ids = new Set(deck.cards.map((card) => card.id));
  return (
    deck.cards.length === items.length &&
    ids.size === items.length &&
    items.every((item) => ids.has(item.id)) &&
    deck.done >= 0 &&
    deck.done <= deck.cards.length
  );
}

/** Bỏ qua card hiện tại: đưa nó xuống cuối, vẫn phải gõ xong mới hết chủ đề. */
export function skipCurrent(deck: Deck): Deck {
  const current = deck.cards[deck.done];
  if (!current) return deck;
  const cards = [...deck.cards];
  cards.splice(deck.done, 1);
  cards.push(current);
  return { cards, done: deck.done };
}
