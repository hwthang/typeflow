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

export interface DeckCard {
  readonly id: string;
  readonly direction: CardDirection;
}

/** Một lượt chơi một chủ đề; `done` là số card đầu danh sách đã gõ xong. */
export interface Deck {
  readonly cards: readonly DeckCard[];
  readonly done: number;
}
