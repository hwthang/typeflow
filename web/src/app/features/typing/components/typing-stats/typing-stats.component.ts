import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { SessionState } from '../../models/typing-session.model';
import { formatElapsed } from '../../utils/format-time.util';

@Component({
  selector: 'app-typing-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-label="Live statistics" class="flex flex-col gap-1">
      <p class="text-sm text-sub">{{ contextLabel() }}</p>
      <div class="flex flex-wrap items-end gap-x-8 gap-y-2">
        <p class="text-4xl font-bold text-accent tabular-nums" [attr.aria-label]="timeLabel()">
          {{ timeDisplay() }}
        </p>
        @if (showStats()) {
          <p class="text-xl tabular-nums">
            <i class="fas fa-tachometer-alt text-sub" aria-hidden="true"></i> <span class="text-sub">wpm</span> {{ wpm() }}
          </p>
          <p class="text-xl tabular-nums">
            <i class="fas fa-bullseye text-sub" aria-hidden="true"></i> <span class="text-sub">acc</span> {{ accuracy() }}%
          </p>
        }
        <button
          type="button"
          class="tf-btn"
          aria-label="Show live statistics"
          title="Alt + 4"
          [attr.aria-pressed]="showStats()"
          (click)="toggleStats.emit()"
        >
          <i class="fas" [class]="showStats() ? 'fas fa-eye' : 'fas fa-eye-slash'" aria-hidden="true"></i> stats
        </button>
        @if (unlimited() && state() === 'running') {
          <button type="button" class="tf-btn tf-btn-primary" title="Alt + Enter" (click)="finish.emit()">
            <i class="fas fa-flag-checkered" aria-hidden="true"></i> Finish
          </button>
        }
      </div>
    </section>
  `,
})
export class TypingStatsComponent {
  readonly state = input.required<SessionState>();
  readonly durationSeconds = input.required<number>();
  readonly remainingSeconds = input.required<number>();
  /** Không giới hạn thời gian: hiển thị thời gian đã trôi qua thay vì đếm ngược. */
  readonly unlimited = input(false);
  readonly elapsedSeconds = input(0);
  readonly wpm = input.required<number>();
  readonly accuracy = input.required<number>();
  /** Hiện hay ẩn WPM và accuracy trực tiếp (thời gian luôn hiển thị). */
  readonly showStats = input(true);
  /** Chế độ đang dùng, ví dụ "Topic: Cybersecurity". */
  readonly contextLabel = input.required<string>();

  /** Người dùng bấm "Finish" để kết thúc bài tập không giới hạn. */
  readonly finish = output<void>();

  /** Người dùng bật/tắt hiển thị thông số trực tiếp. */
  readonly toggleStats = output<void>();

  /**
   * Có giới hạn: trước khi gõ hiển thị thời lượng đã chọn, khi chạy hiển thị thời gian còn lại.
   * Không giới hạn: hiển thị ∞ trước khi gõ, sau đó là thời gian đã trôi qua (m:ss).
   */
  protected readonly timeDisplay = computed<string | number>(() => {
    if (this.unlimited()) {
      return this.state() === 'idle' ? '∞' : formatElapsed(this.elapsedSeconds());
    }
    return this.state() === 'running' ? this.remainingSeconds() : this.durationSeconds();
  });

  protected readonly timeLabel = computed(() => {
    if (this.unlimited()) {
      return this.state() === 'idle'
        ? 'No time limit'
        : `${formatElapsed(this.elapsedSeconds())} elapsed`;
    }
    return `${this.timeDisplay()} seconds ${this.state() === 'running' ? 'remaining' : 'selected'}`;
  });
}
