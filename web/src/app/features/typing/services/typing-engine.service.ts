import { Injectable, computed, inject, signal } from '@angular/core';
import { TypingResult } from '../models/typing-result.model';
import {
  CompletionReason,
  GeneratedContent,
  SessionState,
} from '../models/typing-session.model';
import { compareCharacters, countNewKeystrokes } from '../utils/typing-calculator.util';
import { TypingStatisticsService } from './typing-statistics.service';
import { TypingTimerService } from './typing-timer.service';

/**
 * Bảng chuyển trạng thái hợp lệ. Mọi thay đổi state đều đi qua `transitionTo`, nên các hành động
 * không hợp lệ (ví dụ nhập tiếp sau khi hoàn thành) bị từ chối thay vì làm hỏng phiên.
 *
 * idle → running: gõ ký tự đầu tiên.
 * running → completed: hết giờ hoặc gõ hết nội dung. running → aborted: người dùng dừng/restart.
 * completed/aborted → idle: chuẩn bị bài mới.
 */
const ALLOWED_TRANSITIONS: Record<SessionState, readonly SessionState[]> = {
  idle: ['running'],
  running: ['completed', 'aborted'],
  completed: ['idle'],
  aborted: ['idle'],
};

/** Engine của một phiên gõ: giữ state, xử lý input, kiểm tra ký tự và chốt kết quả. */
@Injectable({ providedIn: 'root' })
export class TypingEngineService {
  private readonly timer = inject(TypingTimerService);
  private readonly statisticsService = inject(TypingStatisticsService);

  private readonly _state = signal<SessionState>('idle');
  private readonly _content = signal<GeneratedContent | null>(null);
  private readonly _input = signal('');
  /** Số lần gõ đúng/sai tích lũy cả phiên; Backspace không làm giảm các số này. */
  private readonly _correctKeystrokes = signal(0);
  private readonly _incorrectKeystrokes = signal(0);
  private readonly _durationSeconds = signal(0);
  private readonly _finalElapsedMs = signal<number | null>(null);
  private readonly _result = signal<TypingResult | null>(null);

  readonly state = this._state.asReadonly();
  readonly content = this._content.asReadonly();
  readonly input = this._input.asReadonly();
  readonly result = this._result.asReadonly();

  readonly targetText = computed(() => this._content()?.text ?? '');
  readonly characterStates = computed(() => compareCharacters(this.targetText(), this._input()));
  readonly caretIndex = computed(() => this._input().length);

  /** Sau khi kết thúc dùng elapsed đã chốt, để số liệu không đổi nữa. */
  readonly elapsedMs = computed(() => this._finalElapsedMs() ?? this.timer.elapsedMs());
  readonly remainingSeconds = computed(() => Math.ceil(this.timer.remainingMs() / 1000));
  readonly elapsedSeconds = computed(() => Math.floor(this.elapsedMs() / 1000));
  /** Bài tập không giới hạn thời gian: không đếm ngược, người dùng tự kết thúc. */
  readonly isUnlimited = computed(() => this._content() !== null && this._durationSeconds() === 0);
  readonly keystrokes = computed(() => ({
    correct: this._correctKeystrokes(),
    incorrect: this._incorrectKeystrokes(),
  }));
  readonly statistics = computed(() =>
    this.statisticsService.calculateStatistics(
      this.characterStates(),
      this.elapsedMs(),
      this.keystrokes(),
    ),
  );

  /**
   * Nạp nội dung mới và đưa phiên về Idle (dùng cho cả lần đầu lẫn restart).
   * Nếu đang chạy, phiên cũ được đánh dấu Aborted trước khi reset.
   */
  resetTypingSession(content: GeneratedContent, durationSeconds: number): void {
    if (this._state() === 'running') {
      this.abortTypingSession();
    }
    this.transitionTo('idle');

    this.timer.reset(durationSeconds * 1000);
    this._content.set(content);
    this._durationSeconds.set(durationSeconds);
    this.resetInputAndKeystrokes();
    this._finalElapsedMs.set(null);
    this._result.set(null);
  }

  /** Xóa nội dung (dùng khi không thể sinh nội dung mới). */
  clearTypingSession(): void {
    this.timer.reset(0);
    this._content.set(null);
    this.resetInputAndKeystrokes();
    this._finalElapsedMs.set(null);
    this._result.set(null);
    if (this._state() === 'running') this.transitionTo('aborted');
    this.transitionTo('idle');
  }

  /** Idle → Running và khởi động đồng hồ. Được gọi khi gõ ký tự hợp lệ đầu tiên. */
  startTypingSession(): void {
    if (!this.transitionTo('running')) return;
    this.timer.start(this._durationSeconds() * 1000, () => this.completeTypingSession('time-up'));
  }

  /** Running → Completed và chốt kết quả. Gọi lặp lại là vô hại (transition bị từ chối). */
  completeTypingSession(reason: CompletionReason): void {
    const content = this._content();
    if (!content || !this.transitionTo('completed')) return;

    this.timer.stop();
    const durationMs = this._durationSeconds() * 1000;
    // Hết giờ: dùng đúng thời lượng đã chọn; kết thúc sớm: dùng thời gian thực tế.
    // Thời lượng 0 là không giới hạn nên không có mốc trần để cắt elapsed.
    const limitMs = durationMs > 0 ? durationMs : Number.POSITIVE_INFINITY;
    const elapsedMs = reason === 'time-up' ? durationMs : Math.min(this.timer.elapsedMs(), limitMs);
    this._finalElapsedMs.set(elapsedMs);

    const statistics = this.statisticsService.calculateStatistics(
      this.characterStates(),
      elapsedMs,
      this.keystrokes(),
    );
    this._result.set(
      this.statisticsService.buildTypingResult({
        statistics,
        content,
        durationSeconds: this._durationSeconds(),
        elapsedMs,
        completion: reason,
      }),
    );
  }

  /**
   * Người dùng chủ động kết thúc (chế độ không giới hạn thời gian) và xem kết quả.
   * Tick trước để elapsed là thời điểm bấm, không phải lần cập nhật 100ms gần nhất.
   */
  finishTypingSession(): void {
    if (this._state() !== 'running') return;
    this.timer.tick();
    this.completeTypingSession('finished-by-user');
  }

  /**
   * Nối thêm nội dung vào cuối văn bản đang gõ (chế độ không giới hạn thời gian).
   * Vị trí các từ mới được dịch sang phải bằng độ dài văn bản cũ cộng một khoảng trắng ngăn cách;
   * phần người dùng đã gõ và vị trí con trỏ không bị ảnh hưởng.
   */
  extendContent(extra: GeneratedContent): void {
    const content = this._content();
    const state = this._state();
    if (!content || extra.segments.length === 0 || state === 'completed' || state === 'aborted') return;

    const offset = content.text.length + 1;
    this._content.set({
      ...content,
      text: `${content.text} ${extra.text}`,
      segments: [
        ...content.segments,
        ...extra.segments.map((segment) => ({
          ...segment,
          start: segment.start + offset,
          end: segment.end + offset,
        })),
      ],
    });
  }

  /** Running → Aborted: người dùng dừng bài thi (Esc). */
  abortTypingSession(): void {
    if (this.transitionTo('aborted')) {
      this.timer.stop();
    }
  }

  /**
   * Nhận toàn bộ chuỗi người dùng đã nhập (giá trị của ô input ẩn) và đồng bộ state.
   * Dùng giá trị đầy đủ thay vì từng phím để xử lý đúng Backspace, Ctrl+Backspace và bàn phím ảo.
   */
  updateInput(rawValue: string): void {
    const state = this._state();
    if (!this._content() || state === 'completed' || state === 'aborted') return;

    const target = this.targetText();
    // Bỏ ký tự điều khiển (xuống dòng, tab) và không cho nhập vượt quá độ dài mục tiêu.
    const value = rawValue.replace(/[\r\n\t]/g, '').slice(0, target.length);

    if (state === 'idle') {
      if (value.length === 0) return; // Backspace khi chưa có gì: không làm gì cả.
      this.startTypingSession();
    }

    // Chấm các ký tự vừa gõ NGAY lúc này, trước khi input bị Backspace sửa lại.
    const newKeystrokes = countNewKeystrokes(target, this._input(), value);
    this._correctKeystrokes.update((count) => count + newKeystrokes.correct);
    this._incorrectKeystrokes.update((count) => count + newKeystrokes.incorrect);
    this._input.set(value);

    if (value.length >= target.length) {
      this.completeTypingSession('content-completed');
    }
  }

  handleCharacterInput(character: string): void {
    this.updateInput(this._input() + character);
  }

  /** Xóa một ký tự cuối; ở đầu chuỗi là no-op vì slice trên chuỗi rỗng vẫn rỗng. */
  handleBackspace(): void {
    this.updateInput(this._input().slice(0, -1));
  }

  private resetInputAndKeystrokes(): void {
    this._input.set('');
    this._correctKeystrokes.set(0);
    this._incorrectKeystrokes.set(0);
  }

  private transitionTo(next: SessionState): boolean {
    const current = this._state();
    if (current === next) return true;
    if (!ALLOWED_TRANSITIONS[current].includes(next)) return false;
    this._state.set(next);
    return true;
  }
}
