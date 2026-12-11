import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output } from '@angular/core';
import { TypingResult } from '../../models/typing-result.model';
import { CompletionReason } from '../../models/typing-session.model';
import { formatElapsed } from '../../utils/format-time.util';

@Component({
  selector: 'app-typing-results',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="result-heading" class="flex flex-col items-center gap-8">
      <h2 id="result-heading" tabindex="-1" class="sr-only">Test results</h2>

      <div class="flex flex-wrap items-end justify-center gap-12">
        <p class="text-center">
          <span class="block text-sm text-sub">wpm</span>
          <span class="block text-7xl font-bold text-accent tabular-nums">{{ result().wpm }}</span>
        </p>
        <p class="text-center">
          <span class="block text-sm text-sub">accuracy</span>
          <span class="block text-7xl font-bold text-accent tabular-nums">{{ result().accuracy }}%</span>
        </p>
      </div>

      <dl class="grid grid-cols-2 gap-x-10 gap-y-3 text-center sm:grid-cols-3 md:grid-cols-6">
        @for (stat of details(); track stat.label) {
          <div>
            <dt class="text-sm text-sub">{{ stat.label }}</dt>
            <dd class="text-lg tabular-nums">{{ stat.value }}</dd>
          </div>
        }
      </dl>

      <div class="flex flex-wrap justify-center gap-2">
        <button type="button" class="tf-btn tf-btn-primary" (click)="restartSame.emit()"><i class="fas fa-redo-alt" aria-hidden="true"></i> Restart</button>
        <button type="button" class="tf-btn tf-btn-primary" (click)="newRandomTest.emit()"><i class="fas fa-random" aria-hidden="true"></i> New random test</button>
        <button type="button" class="tf-btn tf-btn-primary" (click)="selectAnotherTopic.emit()"><i class="fas fa-tags" aria-hidden="true"></i> Choose topic</button>
        <button type="button" class="tf-btn tf-btn-primary" (click)="changeDuration.emit()"><i class="fas fa-clock" aria-hidden="true"></i> Change duration</button>
        <button type="button" class="tf-btn tf-btn-primary" (click)="backToConfiguration.emit()"><i class="fas fa-home" aria-hidden="true"></i> Back to start</button>
      </div>
    </section>
  `,
})
export class TypingResultsComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly result = input.required<TypingResult>();

  readonly restartSame = output<void>();
  readonly newRandomTest = output<void>();
  readonly selectAnotherTopic = output<void>();
  readonly changeDuration = output<void>();
  readonly backToConfiguration = output<void>();

  protected details(): readonly { label: string; value: string }[] {
    const r = this.result();
    return [
      { label: 'correct', value: String(r.correctChars) },
      { label: 'incorrect', value: String(r.incorrectChars) },
      { label: 'typed', value: String(r.totalTypedChars) },
      { label: 'mode', value: r.mode === 'topic' ? `topic: ${r.topicName ?? ''}` : 'random' },
      // Không giới hạn thời gian (durationSeconds = 0): hiển thị thời gian thực tế đã luyện tập.
      r.durationSeconds === 0
        ? { label: 'time', value: formatElapsed(r.elapsedSeconds) }
        : { label: 'duration', value: `${r.durationSeconds}s` },
      { label: 'status', value: this.completionLabel(r.completion) },
    ];
  }

  private completionLabel(reason: CompletionReason): string {
    switch (reason) {
      case 'time-up':
        return 'time is up';
      case 'content-completed':
        return 'text completed';
      case 'finished-by-user':
        return 'finished';
    }
  }

  /**
   * Chuyển focus đến vùng kết quả. Cố ý không focus vào nút để tránh việc phím Space/Enter người
   * dùng đang gõ dở kích hoạt nhầm một nút ngay khi bài thi kết thúc.
   */
  focusResults(): void {
    this.host.nativeElement.querySelector<HTMLElement>('#result-heading')?.focus();
  }
}
