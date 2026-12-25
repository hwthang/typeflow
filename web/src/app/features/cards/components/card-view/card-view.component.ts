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
import { maskTerm } from '../../utils/mask-term.util';

/** Một card: thông tin phía đối ứng ở trên, chữ cần gõ ở dưới. */
@Component({
  selector: 'app-card-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-4 flex min-h-[11rem] flex-col justify-center gap-1 text-center">
      <p>
        <mark
          class="inline-block rounded-lg bg-accent px-5 py-2 font-bold text-bg"
          [class]="long() ? 'text-2xl md:text-4xl' : 'text-4xl md:text-5xl'"
          data-prompt
          >{{ direction() === 'term' ? item().meaning : item().term }}</mark
        >
      </p>
      <p class="text-sub">{{ subtitle() }}</p>
      <p class="text-sm text-sub">{{ hints().pattern }}</p>
      @for (example of hints().examples; track $index) {
        <p class="text-lg text-fg" data-example>{{ example }}</p>
      }
    </div>

    <label class="block cursor-text rounded-lg bg-surface px-4 py-8 text-center">
      <span class="mb-3 block text-sm text-sub">
        {{ direction() === 'term' ? 'Type the English term' : 'Gõ nghĩa tiếng Việt' }}
      </span>
      @if (!recall()) {
        <span class="sr-only">{{ target().answer }}</span>
      }
      <span
        class="block font-mono"
        [class]="long() ? 'text-xl md:text-2xl' : 'text-2xl md:text-4xl'"
        aria-hidden="true"
        data-answer
      >
        @for (word of characters(); track $index) {
          <span class="inline-block">
            @for (character of word; track $index) {
              <span
                [class.text-sub]="character.status === 'pending'"
                [class.text-correct]="character.status === 'correct'"
                [class.text-error]="character.status === 'incorrect'"
                [class.underline]="character.status === 'incorrect'"
                [class.invisible]="recall() && character.status === 'pending'"
                >{{ recall() && character.status === 'incorrect' ? '_' : character.value }}</span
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
        [attr.aria-label]="recall() ? 'Type the English term' : 'Type: ' + target().answer"
        [attr.lang]="direction() === 'term' ? 'en' : 'vi'"
        (input)="onInput()"
        (compositionend)="onInput()"
        (keydown.enter)="onEnter($event)"
      />
      <span class="mt-2 block min-h-6 text-sm text-correct" role="status">
        @if (solved()) {
          Correct. Press Space or Enter for the next card.
        }
      </span>
    </label>
  `,
})
export class CardViewComponent {
  readonly item = input.required<CardItem>();
  readonly direction = input.required<CardDirection>();
  /** Luôn hiện chữ mẫu mờ, kể cả khi gõ tiếng Anh (dùng cho câu lệnh prompt dài, cần nhìn theo để gõ). */
  readonly guided = input(false);
  readonly completed = output<void>();

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly typed = signal('');

  /**
   * Gõ tiếng Anh là bài nhớ lại từ (trừ khi `guided`): không hiện chữ mẫu mờ, chỉ hiện dần các ký tự đã gõ đúng. Ký tự
   * sai hiện thành "_" để không lộ đáp án.
   */
  protected readonly recall = computed(() => this.direction() === 'term' && !this.guided());
  protected readonly target = computed(() =>
    splitNote(this.direction() === 'term' ? this.item().term : this.item().meaning),
  );
  protected readonly characters = computed(() => compareAnswer(this.typed(), this.target().answer));

  protected readonly solved = computed(() => isCorrectAnswer(this.typed(), this.target().answer));

  /** Phiên âm và từ loại; bỏ phần nào để trống (ví dụ câu không có phiên âm). */
  protected readonly subtitle = computed(() =>
    [this.item().ipa, this.item().partOfSpeech].filter(Boolean).join(' · '),
  );

  /** Câu dài (nhiều từ) dùng cỡ chữ nhỏ hơn để vừa khung và không phải cuộn. */
  protected readonly long = computed(
    () => Math.max(this.item().term.length, this.item().meaning.length) > 40,
  );

  /** Cách dùng và ví dụ; khi đang nhớ lại từ thì che đáp án, gõ đúng mới hiện đầy đủ. */
  protected readonly hints = computed(() => {
    const { term, pattern, examples } = this.item();
    const hide = this.recall() && !this.solved();
    const show = (text: string) => (hide ? maskTerm(text, term) : text);
    return { pattern: show(pattern), examples: examples.slice(0, 2).map(show) };
  });

  focusInput(): void {
    this.field().nativeElement.focus();
  }

  /** Xóa ô nhập trước khi sang card mới. */
  clear(): void {
    const element = this.field().nativeElement;
    element.value = '';
    this.typed.set('');
  }

  /**
   * Chỉ sang card mới khi đáp án đúng và được kết thúc bằng Space hoặc Enter.
   *
   * Lý do: bộ gõ tiếng Việt (Unikey, IME của hệ điều hành) tự nhớ từ đang gõ, trang web không xóa
   * được bộ nhớ đó. Nếu tự chuyển card ngay ở chữ cuối, chữ của card mới bị ghép vào từ cũ và
   * không bỏ dấu được. Space và Enter làm bộ gõ bắt đầu một từ mới.
   */
  protected onInput(): void {
    const value = this.field().nativeElement.value;
    this.typed.set(value);
    if (/\s$/.test(value)) this.advance();
  }

  protected onEnter(event: Event): void {
    // Enter đang dùng để chốt chữ của IME thì chưa phải là lệnh sang card.
    if ((event as KeyboardEvent).isComposing) return;
    event.preventDefault();
    this.advance();
  }

  private advance(): void {
    if (!this.solved()) return;
    this.clear();
    this.completed.emit();
  }
}
