import { LearningItem } from './learning-content.model';
import { TypingMode } from './typing-settings.model';

/** Idle: chờ gõ · Running: đang thi · Completed: hết giờ/hết nội dung · Aborted: người dùng dừng. */
export type SessionState = 'idle' | 'running' | 'completed' | 'aborted';

export type CharStatus = 'pending' | 'correct' | 'incorrect';

/** Hết giờ · gõ hết văn bản · người dùng tự kết thúc (chế độ không giới hạn thời gian). */
export type CompletionReason = 'time-up' | 'content-completed' | 'finished-by-user';

/** Vị trí của một từ trong chuỗi mục tiêu: [start, end) không gồm khoảng trắng phía sau. */
export interface WordSegment {
  readonly item: LearningItem;
  readonly start: number;
  readonly end: number;
}

/** Nội dung đã sinh cho một phiên gõ, độc lập với engine và UI. */
export interface GeneratedContent {
  readonly mode: TypingMode;
  readonly topicId: string | null;
  readonly topicName: string | null;
  readonly text: string;
  readonly segments: readonly WordSegment[];
}

export interface CharacterCounts {
  readonly correct: number;
  readonly incorrect: number;
  /** Tổng ký tự người dùng đang nhập = correct + incorrect. */
  readonly attempted: number;
}

export interface TypingStatistics extends CharacterCounts {
  readonly wpm: number;
  /** Phần trăm 0–100. */
  readonly accuracy: number;
}
