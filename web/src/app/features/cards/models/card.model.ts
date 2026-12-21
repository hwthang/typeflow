/** Một thuật ngữ trong bộ card. */
export interface CardItem {
  readonly id: string;
  readonly term: string;
  readonly ipa: string;
  readonly meaning: string;
  readonly partOfSpeech: string;
  readonly pattern: string;
  readonly examples: readonly string[];
}

export interface CardTopicRef {
  readonly id: string;
  readonly name: string;
}

export interface CardTopic {
  readonly topicId: string;
  readonly topicName: string;
  readonly items: readonly CardItem[];
}

/** Phía người dùng phải gõ: thuật ngữ tiếng Anh hoặc nghĩa tiếng Việt. */
export type CardDirection = 'term' | 'meaning';

/** Cách chơi: chỉ gõ thuật ngữ, chỉ gõ nghĩa, hoặc trộn cả hai. */
export type CardMode = CardDirection | 'mixed';

export interface CardModeOption {
  readonly value: CardMode;
  readonly label: string;
  readonly hint: string;
}

export const CARD_MODES: readonly CardModeOption[] = [
  { value: 'term', label: 'Meaning → English', hint: 'See the meaning, type the English' },
  { value: 'meaning', label: 'English → Meaning', hint: 'See the English, type the meaning' },
  { value: 'mixed', label: 'Mixed', hint: 'Both directions, shuffled' },
];

export interface DeckCard {
  readonly id: string;
  readonly direction: CardDirection;
}

/** Một lượt chơi một chủ đề; `done` là số card đầu danh sách đã gõ xong. */
export interface Deck {
  readonly cards: readonly DeckCard[];
  readonly done: number;
}
