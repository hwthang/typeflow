import { shuffleArray } from '../../typing/utils/shuffle.util';
import { CardDirection, CardItem, CardMode, Deck } from '../models/card.model';

/**
 * Khóa lưu lượt chơi: mỗi cặp (chủ đề, cách chơi) có tiến độ riêng. Chế độ trộn giữ khóa cũ là id
 * chủ đề để không mất tiến độ đã lưu trước khi có các cách chơi.
 */
export function deckKey(topicId: string, mode: CardMode): string {
  return mode === 'mixed' ? topicId : `${mode}-${topicId}`;
}

/**
 * Tạo lượt chơi mới: mỗi từ xuất hiện đúng một lần theo thứ tự ngẫu nhiên.
 *
 * Chế độ trộn: một nửa phải gõ thuật ngữ, một nửa phải gõ nghĩa. Danh sách hướng được xáo độc lập
 * với thứ tự từ, nên mỗi lượt một từ có thể bị hỏi theo hướng khác và hai hướng trộn lẫn nhau.
 * Hai chế độ còn lại dùng một hướng cho mọi card.
 */
export function createDeck(
  items: readonly CardItem[],
  mode: CardMode = 'mixed',
  random: () => number = Math.random,
): Deck {
  const directions =
    mode === 'mixed'
      ? shuffleArray(
          items.map((_, i): CardDirection => (i % 2 === 0 ? 'term' : 'meaning')),
          random,
        )
      : items.map((): CardDirection => mode);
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
