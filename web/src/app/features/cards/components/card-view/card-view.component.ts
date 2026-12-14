import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CardDirection, CardItem } from '../../models/card.model';
import { compareAnswer, isCorrectAnswer, splitNote } from '../../utils/answer-matching.util';

/** Một card: thông tin phía đối ứng ở trên, chữ cần gõ ở dưới. */
@Component({
  selector: 'app-card-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-4 flex min-h-[11rem] flex-col justify-center gap-1 text-center">
      @if (direction() === 'term') {
        <p class="text-2xl text-fg md:text-3xl">{{ item().meaning }}</p>
        <p class="text-sub">{{ item().ipa }} · {{ item().partOfSpeech }}</p>
      } @else {
        <p class="text-2xl text-fg md:text-3xl">{{ item().term }}</p>
        <p class="text-sub">{{ item().ipa }} · {{ item().partOfSpeech }}</p>
      }
      <p class="text-sm text-sub">{{ item().pattern }}</p>
      @for (example of item().examples.slice(0, 2); track example) {
        <p class="text-lg text-fg">{{ example }}</p>
      }
    </div>

    <label class="block cursor-text rounded-lg bg-surface px-4 py-8 text-center">
      <span class="mb-3 block text-sm text-sub">
        {{ direction() === 'term' ? 'Type the English term' : 'Gõ nghĩa tiếng Việt' }}
      </span>
      <span class="sr-only">{{ target().answer }}</span>
      <span class="block font-mono text-2xl md:text-4xl" aria-hidden="true" data-answer>
        @for (word of characters(); track $index) {
          <span class="inline-block">
            @for (character of word; track $index) {
              <span
                [class.text-sub]="character.status === 'pending'"
                [class.text-correct]="character.status === 'correct'"
                [class.text-error]="character.status === 'incorrect'"
                [class.underline]="character.status === 'incorrect'"
                >{{ character.value }}</span
              >
            }
          </span>
          {{ ' ' }}
        }
      </span>
      @if (target().note) {
        <span class="mt-2 block text-sm text-sub">{{ target().note }}</span>
      }
      <input
        #field
        type="text"
        class="mt-4 w-full max-w-xl rounded border border-sub bg-bg px-3 py-2 text-center text-xl text-fg"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        [attr.aria-label]="'Type: ' + target().answer"
        [attr.lang]="direction() === 'term' ? 'en' : 'vi'"
        (input)="onInput()"
      />
    </label>
  `,
})
export class CardViewComponent {
  readonly item = input.required<CardItem>();
  readonly direction = input.required<CardDirection>();
  readonly completed = output<void>();

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly typed = signal('');

  protected readonly target = computed(() =>
    splitNote(this.direction() === 'term' ? this.item().term : this.item().meaning),
  );
  protected readonly characters = computed(() => compareAnswer(this.typed(), this.target().answer));

  focusInput(): void {
    this.field().nativeElement.focus();
  }

  /**
   * Xóa ô nhập trước khi sang card mới. Blur trước để bộ gõ (IME) chốt phần đang soạn, tránh chữ
   * của card cũ rơi sang card sau.
   */
  clear(): void {
    const element = this.field().nativeElement;
    const focused = element.ownerDocument.activeElement === element;
    if (focused) element.blur();
    element.value = '';
    this.typed.set('');
    if (focused) element.focus();
  }

  protected onInput(): void {
    const value = this.field().nativeElement.value;
    this.typed.set(value);
    if (isCorrectAnswer(value, this.target().answer)) {
      this.clear();
      this.completed.emit();
    }
  }
}
