import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output } from '@angular/core';
import { DURATION_OPTIONS, TypingMode } from '../../models/typing-settings.model';

export interface TopicOption {
  readonly id: string;
  readonly name: string;
  readonly wordCount: number;
}

@Component({
  selector: 'app-typing-config',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.is-dimmed]': 'dimmed()' },
  styles: [
    `
      :host {
        display: block;
        transition: opacity 0.2s;
      }
      :host(.is-dimmed:not(:hover):not(:focus-within)) {
        opacity: 0.35;
      }
    `,
  ],
  template: `
    <section aria-label="Test configuration" class="flex flex-col items-center gap-3">
      @if (mode() === 'topic') {
        <div role="group" aria-label="Topic" class="flex flex-wrap justify-center gap-1">
          @for (topic of topics(); track topic.id) {
            <button
              type="button"
              class="tf-btn"
              data-topic
              [attr.aria-pressed]="topic.id === topicId()"
              [title]="topic.wordCount + ' words'"
              (click)="topicChange.emit(topic.id)"
            >
              {{ topic.name }}
            </button>
          } @empty {
            <p class="text-sub">No topics available.</p>
          }
        </div>
      }

      <div class="flex flex-wrap items-center justify-center gap-4">
        <div role="group" aria-label="Test duration" class="flex gap-1">
          @for (option of durations; track option.seconds) {
            <button
              type="button"
              class="tf-btn"
              data-duration
              [attr.aria-pressed]="option.seconds === durationSeconds()"
              [attr.aria-label]="option.seconds + ' seconds'"
              (click)="durationChange.emit(option.seconds)"
            >
              {{ option.label }}
            </button>
          }
        </div>

        <button type="button" class="tf-btn" title="Ctrl + Enter" (click)="restart.emit()">
          <i class="fas fa-redo-alt" aria-hidden="true"></i> Restart
        </button>
      </div>
    </section>
  `,
})
export class TypingConfigComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly mode = input.required<TypingMode>();
  readonly topics = input.required<readonly TopicOption[]>();
  readonly topicId = input<string | null>(null);
  readonly durationSeconds = input.required<number>();
  /** Làm mờ khi đang gõ để giao diện không gây xao nhãng. */
  readonly dimmed = input(false);

  readonly topicChange = output<string>();
  readonly durationChange = output<number>();
  readonly restart = output<void>();

  protected readonly durations = DURATION_OPTIONS;

  /** Đưa focus vào lựa chọn thời lượng hiện tại (Alt + 3). */
  focusDurationSelector(): void {
    this.focusFirst('[data-duration][aria-pressed="true"], [data-duration]');
  }

  /** Đưa focus vào topic đang chọn (nếu có). */
  focusTopicSelector(): void {
    this.focusFirst('[data-topic][aria-pressed="true"], [data-topic]');
  }

  private focusFirst(selector: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus();
  }
}
