import { CompletionReason } from './typing-session.model';
import { TypingMode } from './typing-settings.model';

export interface TypingResult {
  readonly wpm: number;
  readonly accuracy: number;
  readonly correctChars: number;
  readonly incorrectChars: number;
  readonly totalTypedChars: number;
  readonly mode: TypingMode;
  readonly topicName: string | null;
  /** Thời lượng người dùng đã chọn. */
  readonly durationSeconds: number;
  /** Thời gian thực tế đã gõ. */
  readonly elapsedSeconds: number;
  readonly completion: CompletionReason;
}
