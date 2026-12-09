/** Một câu ví dụ: câu tiếng Anh, bản dịch tiếng Việt và phiên âm (hai trường sau là tùy chọn). */
export interface ExampleSentence {
  readonly en: string;
  readonly vi?: string;
  readonly ipa?: string;
}

/** Một mục từ vựng trong file JSON (xem public/data/topics/*.json). */
export interface LearningItem {
  readonly id: string;
  /** Từ hoặc cụm từ tiếng Anh mà người dùng sẽ gõ. */
  readonly word: string;
  /** Nghĩa tiếng Việt. */
  readonly meaning: string;
  readonly partOfSpeech?: string;
  /** Phiên âm của từ, ví dụ "/ˈdɪstəns ˈlɜːnɪŋ/". */
  readonly ipa?: string;
  /** Cách dùng / mẫu câu, ví dụ "danh từ không đếm được; through/by + distance learning". */
  readonly usage?: string;
  /** Các câu ví dụ (có thể rỗng). */
  readonly examples: readonly ExampleSentence[];
}

/** Một bộ dữ liệu theo chủ đề đã được validate. */
export interface TopicDataset {
  readonly topicId: string;
  readonly topicName: string;
  readonly description: string;
  readonly items: readonly LearningItem[];
}

/**
 * Lỗi nội dung (thiếu file, JSON sai cấu trúc, topic rỗng...).
 * `message` luôn là câu thân thiện, có thể hiển thị trực tiếp cho người dùng.
 */
export class ContentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentError';
  }
}
