import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  CharStatus,
  GeneratedContent,
  SessionState,
} from '../../models/typing-session.model';

interface RenderedChar {
  readonly char: string;
  readonly index: number;
}

interface RenderedWord {
  readonly start: number;
  readonly chars: readonly RenderedChar[];
}

/** Phím di chuyển con trỏ bị chặn để người dùng không thể sửa giữa chừng ngoài Backspace. */
const BLOCKED_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Enter',
]);

@Component({
  selector: 'app-typing-area',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .viewport {
        --lh: 2.25rem;
        height: calc(var(--lh) * 3);
        overflow: hidden;
        position: relative;
        font-size: 1.25rem;
        line-height: var(--lh);
      }
      @media (min-width: 768px) {
        .viewport {
          --lh: 2.75rem;
          font-size: 1.75rem;
        }
      }
      .text {
        position: relative;
        color: var(--tf-sub);
        transition:
          opacity 0.2s,
          filter 0.2s;
      }
      .viewport.is-unfocused .text {
        opacity: 0.3;
        filter: blur(2px);
      }
      .word {
        display: inline-block;
        white-space: nowrap;
      }
      .ch {
        position: relative;
        white-space: pre;
      }
      .ch[data-state='correct'] {
        color: var(--tf-correct);
      }
      /* Lỗi không chỉ dùng màu: có thêm gạch chân và nền để người mù màu vẫn nhận ra. */
      .ch[data-state='incorrect'] {
        color: var(--tf-error);
        background: color-mix(in srgb, var(--tf-error) 22%, transparent);
        text-decoration: underline;
        text-decoration-thickness: 2px;
        text-underline-offset: 5px;
      }
      .ch.caret::before {
        content: '';
        position: absolute;
        left: -1px;
        top: 12%;
        bottom: 12%;
        width: 2px;
        background: var(--tf-accent);
        animation: caret-blink 1s steps(1) infinite;
      }
      @keyframes caret-blink {
        50% {
          opacity: 0;
        }
      }
    `,
  ],
  template: `
    <!-- Phần học: nghĩa của từ đang gõ, đặt giữa phía trên vùng gõ, nhỏ và mờ để không làm xao nhãng. -->
    <div class="mb-2 flex min-h-[7rem] flex-col justify-center text-center text-lg text-sub md:text-xl" aria-live="off">
      @if (currentItem(); as item) {
        <p>
          <span class="text-2xl font-semibold text-fg md:text-3xl">{{ item.word }}</span>
          @if (item.ipa) {
            <span> {{ item.ipa }}</span>
          }
          — {{ item.meaning }}
          @if (item.partOfSpeech) {
            <span>({{ item.partOfSpeech }})</span>
          }
        </p>
        @if (item.usage) {
          <p>Usage: {{ item.usage }}</p>
        }
        @if (item.examples.length > 0) {
          <p class="italic">
            {{ item.examples[0].en }}
            @if (item.examples[0].vi) {
              <span class="not-italic"> — {{ item.examples[0].vi }}</span>
            }
          </p>
        }
      }
    </div>

    <div class="relative" (click)="focusInput()">
      <!-- Ô nhập ẩn: nhận bàn phím nhưng giữ giao diện sạch. Hiển thị chữ nằm ở bên dưới. -->
      <textarea
        #typingInput
        class="sr-only"
        aria-label="Typing input. Type the text shown on screen. Press Escape to cancel the test."
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        rows="1"
        [readOnly]="state() === 'completed' || state() === 'aborted'"
        (input)="onInput($event)"
        (beforeinput)="onBeforeInput($event)"
        (keydown)="onKeydown($event)"
        (focus)="focused.set(true)"
        (blur)="focused.set(false)"
      ></textarea>

      <div
        #viewport
        class="viewport"
        [class.is-unfocused]="!focused() || state() === 'aborted'"
        role="group"
        aria-label="Text to type"
      >
        <div class="text">
          @for (word of words(); track word.start) {
            <span class="word">
              @for (c of word.chars; track c.index) {
                <span
                  class="ch"
                  [attr.data-state]="characterStates()[c.index]"
                  [class.caret]="c.index === caretIndex()"
                  >{{ c.char }}</span
                >
              }
            </span>
          }
        </div>
      </div>

      @if (state() === 'aborted') {
        <p class="pointer-events-none absolute inset-0 flex items-center justify-center text-center text-lg">
          Test cancelled. Press Ctrl + Enter to restart.
        </p>
      } @else if (!focused()) {
        <p class="pointer-events-none absolute inset-0 flex items-center justify-center text-center text-lg">
          Click here or press any key to start typing
        </p>
      }
    </div>
  `,
})
export class TypingAreaComponent {
  readonly content = input.required<GeneratedContent>();
  readonly characterStates = input.required<readonly CharStatus[]>();
  /** Chuỗi người dùng đã nhập (nguồn sự thật nằm ở engine). */
  readonly typed = input.required<string>();
  readonly state = input.required<SessionState>();

  /** Phát ra toàn bộ giá trị của ô nhập mỗi khi người dùng thay đổi. */
  readonly inputChange = output<string>();

  protected readonly focused = signal(false);

  private readonly inputRef = viewChild.required<ElementRef<HTMLTextAreaElement>>('typingInput');
  private readonly viewportRef = viewChild.required<ElementRef<HTMLElement>>('viewport');

  protected readonly caretIndex = computed(() => this.typed().length);

  /** Tách nội dung thành các từ (kèm khoảng trắng đi sau) để xuống dòng không cắt giữa từ. */
  protected readonly words = computed<readonly RenderedWord[]>(() => {
    const { text, segments } = this.content();
    return segments.map((segment, i) => {
      const nextStart = segments[i + 1]?.start ?? text.length;
      const chars: RenderedChar[] = [];
      for (let index = segment.start; index < nextStart; index++) {
        chars.push({ char: text[index], index });
      }
      return { start: segment.start, chars };
    });
  });

  /** Từ đang gõ: từ đầu tiên có điểm kết thúc không nhỏ hơn vị trí con trỏ. */
  protected readonly currentItem = computed(() => {
    const caret = this.caretIndex();
    const segments = this.content().segments;
    return (segments.find((segment) => segment.end >= caret) ?? segments[segments.length - 1])?.item;
  });

  constructor() {
    // Giữ ô nhập đồng bộ với engine (ví dụ khi restart thì xóa sạch).
    afterRenderEffect(() => {
      const value = this.typed();
      const textarea = this.inputRef().nativeElement;
      if (textarea.value !== value) textarea.value = value;
    });

    // Cuộn để dòng chứa con trỏ luôn là dòng thứ hai trong khung 3 dòng.
    afterRenderEffect(() => {
      this.caretIndex();
      this.content();
      this.scrollCaretIntoView();
    });
  }

  focusInput(): void {
    this.inputRef().nativeElement.focus({ preventScroll: true });
  }

  protected onInput(event: Event): void {
    const textarea = event.target as HTMLTextAreaElement;
    // Luôn đặt con trỏ ở cuối để người dùng không thể sửa ở giữa chuỗi.
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    this.inputChange.emit(textarea.value);
  }

  /** Chặn dán/kéo thả: bài tập yêu cầu gõ từng ký tự. */
  protected onBeforeInput(event: Event): void {
    const type = (event as InputEvent).inputType;
    if (type === 'insertFromPaste' || type === 'insertFromDrop' || type === 'insertLineBreak') {
      event.preventDefault();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (BLOCKED_KEYS.has(event.key)) event.preventDefault();
  }

  /**
   * Tính dòng chứa con trỏ rồi cuộn khung nhìn.
   * Dòng = floor(offsetTop / lineHeight); giữ con trỏ ở dòng thứ hai để người gõ thấy trước một dòng.
   */
  private scrollCaretIntoView(): void {
    const viewport = this.viewportRef().nativeElement;
    const caret = viewport.querySelector<HTMLElement>('.caret');
    const text = viewport.querySelector<HTMLElement>('.text');
    if (!caret || !text) return;

    const lineHeight = parseFloat(getComputedStyle(text).lineHeight || getComputedStyle(viewport).lineHeight);
    if (!Number.isFinite(lineHeight) || lineHeight <= 0) return;

    const row = Math.floor(caret.offsetTop / lineHeight);
    viewport.scrollTop = Math.max(0, (row - 1) * lineHeight);
  }
}
