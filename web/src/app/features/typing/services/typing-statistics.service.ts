import { Injectable } from '@angular/core';
import { TypingResult } from '../models/typing-result.model';
import {
  CharStatus,
  CompletionReason,
  GeneratedContent,
  TypingStatistics,
} from '../models/typing-session.model';
import {
  KeystrokeCounts,
  calculateAccuracy,
  calculateWordsPerMinute,
  countCharacterStatuses,
} from '../utils/typing-calculator.util';

@Injectable({ providedIn: 'root' })
export class TypingStatisticsService {
  /**
   * Thống kê hiện tại.
   * - WPM dựa trên số ký tự đang khớp trong văn bản (sửa lỗi xong thì chữ đó được tính).
   * - Accuracy và các bộ đếm đúng/sai/tổng dựa trên mọi lần gõ (`keystrokes`), nên lỗi đã
   *   mắc vẫn bị tính dù sau đó được sửa bằng Backspace.
   */
  calculateStatistics(
    statuses: readonly CharStatus[],
    elapsedMs: number,
    keystrokes: KeystrokeCounts,
  ): TypingStatistics {
    const matchedCharacters = countCharacterStatuses(statuses).correct;
    const attempted = keystrokes.correct + keystrokes.incorrect;
    return {
      correct: keystrokes.correct,
      incorrect: keystrokes.incorrect,
      attempted,
      wpm: calculateWordsPerMinute(matchedCharacters, elapsedMs),
      accuracy: calculateAccuracy(keystrokes.correct, attempted),
    };
  }

  /** Tạo kết quả cuối cùng (làm tròn số nguyên để hiển thị). */
  buildTypingResult(params: {
    statistics: TypingStatistics;
    content: GeneratedContent;
    durationSeconds: number;
    elapsedMs: number;
    completion: CompletionReason;
  }): TypingResult {
    const { statistics, content, durationSeconds, elapsedMs, completion } = params;
    return {
      wpm: Math.round(statistics.wpm),
      accuracy: Math.round(statistics.accuracy),
      correctChars: statistics.correct,
      incorrectChars: statistics.incorrect,
      totalTypedChars: statistics.attempted,
      mode: content.mode,
      topicName: content.topicName,
      durationSeconds,
      elapsedSeconds: Math.round(elapsedMs / 1000),
      completion,
    };
  }
}
