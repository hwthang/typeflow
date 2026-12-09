import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SessionState } from '../../models/typing-session.model';

@Component({
  selector: 'app-typing-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-label="Live statistics" class="flex flex-col gap-1">
      <p class="text-sm text-sub">{{ contextLabel() }}</p>
      <div class="flex items-end gap-8">
        <p class="text-4xl font-bold text-accent tabular-nums" [attr.aria-label]="timeLabel()">
          {{ timeDisplay() }}
        </p>
        <p class="text-xl tabular-nums">
          <i class="fas fa-tachometer-alt text-sub" aria-hidden="true"></i> <span class="text-sub">wpm</span> {{ wpm() }}
        </p>
        <p class="text-xl tabular-nums">
          <i class="fas fa-bullseye text-sub" aria-hidden="true"></i> <span class="text-sub">acc</span> {{ accuracy() }}%
        </p>
      </div>
    </section>
  `,
})
export class TypingStatsComponent {
  readonly state = input.required<SessionState>();
  readonly durationSeconds = input.required<number>();
  readonly remainingSeconds = input.required<number>();
  readonly wpm = input.required<number>();
  readonly accuracy = input.required<number>();
  /** Chế độ đang dùng, ví dụ "Topic: Cybersecurity". */
  readonly contextLabel = input.required<string>();

  /** Trước khi gõ hiển thị thời lượng đã chọn; khi chạy hiển thị thời gian còn lại. */
  protected readonly timeDisplay = computed(() =>
    this.state() === 'running' ? this.remainingSeconds() : this.durationSeconds(),
  );
  protected readonly timeLabel = computed(
    () => `${this.timeDisplay()} seconds ${this.state() === 'running' ? 'remaining' : 'selected'}`,
  );
}
