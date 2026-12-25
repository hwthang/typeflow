import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DOCUMENT } from '@angular/common';
import { KeyboardService } from '../../../../core/services/keyboard.service';
import { CardViewComponent } from '../../components/card-view/card-view.component';
import { CARD_MODES, CardMode, CardTopic, CardTopicRef } from '../../models/card.model';
import { CardContentService } from '../../services/card-content.service';
import { CardDeckService } from '../../services/card-deck.service';
import { deckKey } from '../../utils/card-deck.util';

/** Thời gian hiện card hoàn thành trước khi tự về trang chính. */
export const RETURN_HOME_AFTER_SECONDS = 5;

/** Chế độ Cards: chọn chủ đề và gõ lần lượt cho tới khi hết toàn bộ card. */
@Component({
  selector: 'app-card-practice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardViewComponent],
  host: { '(document:fullscreenchange)': 'onFullscreenChange()' },
  template: `
    <section
      aria-label="Card practice"
      class="flex flex-col gap-4"
      [class]="focused() ? 'fixed inset-0 z-50 overflow-y-auto bg-bg px-4 py-6 sm:px-8' : ''"
    >
      @if (focused()) {
        <button type="button" class="tf-btn self-end" (click)="exitFocus()">
          <i class="fas fa-compress" aria-hidden="true"></i> Exit <kbd>Esc</kbd>
        </button>
      }

      <div
        role="group"
        aria-label="Card topic"
        class="flex flex-wrap justify-center gap-1"
        [class.hidden]="focused()"
      >
        @for (option of topics(); track option.id) {
          <button
            type="button"
            class="tf-btn"
            [attr.aria-pressed]="option.id === selectedId()"
            (click)="select(option.id)"
          >
            {{ option.name }}
          </button>
        }
      </div>

      <div
        role="group"
        aria-label="Card mode"
        class="flex flex-wrap justify-center gap-1"
        [class.hidden]="focused()"
      >
        @for (option of modes; track option.value) {
          <button
            type="button"
            class="tf-btn"
            data-card-mode
            [attr.aria-pressed]="option.value === mode()"
            [title]="option.hint"
            (click)="setMode(option.value)"
          >
            {{ option.label }}
          </button>
        }
      </div>

      @if (failed()) {
        <div class="flex flex-col items-center gap-3 text-center" role="alert">
          <p class="text-error">Could not load the cards.</p>
          <button type="button" class="tf-btn tf-btn-primary" (click)="load()">Try again</button>
        </div>
      } @else if (!topic()) {
        <p class="text-center text-sub" role="status">Loading cards…</p>
      } @else {
        <div class="flex flex-wrap items-center justify-center gap-4" [class.hidden]="focused()">
          <p class="text-sub" data-progress>
            <span class="text-2xl text-accent">{{ done() }}</span> / {{ total() }} cards
          </p>
          @if (current()) {
            <button type="button" class="tf-btn" (click)="skip()">
              <i class="fas fa-forward" aria-hidden="true"></i> Skip
            </button>
          }
          <button type="button" class="tf-btn" (click)="restart()">
            <i class="fas fa-redo-alt" aria-hidden="true"></i> Restart topic
          </button>
          <button type="button" class="tf-btn" title="Esc" (click)="enterFocus(true)">
            <i class="fas fa-expand" aria-hidden="true"></i> Focus
          </button>
        </div>

        <!-- Khi tập trung, card và ô gõ được canh giữa theo chiều dọc. -->
        @if (current(); as card) {
          <app-card-view
            class="w-full"
            [class.m-auto]="focused()"
            [class.max-w-5xl]="focused()"
            [item]="card.item"
            [direction]="card.direction"
            [guided]="topic()!.topicId === guidedTopicId"
            (completed)="complete()"
          />
        } @else {
          <div
            class="mx-auto flex w-full max-w-xl flex-col items-center gap-3 rounded-lg bg-surface px-6 py-10 text-center"
            [class.my-auto]="focused()"
            data-complete
          >
            <i class="fas fa-check-circle text-5xl text-correct" aria-hidden="true"></i>
            <p class="text-3xl font-bold" role="status">Topic completed!</p>
            <p class="text-sub">{{ topic()!.topicName }}: all {{ total() }} cards typed.</p>
            <div class="flex flex-wrap justify-center gap-2">
              <button type="button" class="tf-btn tf-btn-primary" (click)="goHome()">
                <i class="fas fa-home" aria-hidden="true"></i> Back to home
              </button>
              <button type="button" class="tf-btn" (click)="restart()">Play again</button>
            </div>
            <p class="text-sm text-sub">Returning to home in {{ secondsLeft() }}s.</p>
          </div>
        }
      }
    </section>
  `,
})
export class CardPracticeComponent implements OnInit {
  private readonly content = inject(CardContentService);
  private readonly decks = inject(CardDeckService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly keyboard = inject(KeyboardService);

  readonly topicId = input<string | null>(null);
  readonly topicChange = output<string>();
  readonly cardMode = input<CardMode>('mixed');
  readonly cardModeChange = output<CardMode>();
  /** Người dùng đã xong chủ đề và cần quay về trang chính. */
  readonly home = output<void>();

  /** Chủ đề câu prompt: luôn hiện hướng dẫn gõ theo. */
  protected readonly guidedTopicId = 'coding-prompts';
  protected readonly modes = CARD_MODES;
  protected readonly mode = signal<CardMode>('mixed');
  protected readonly secondsLeft = signal(RETURN_HOME_AFTER_SECONDS);
  private countdown: ReturnType<typeof setInterval> | undefined;

  private readonly view = viewChild(CardViewComponent);

  protected readonly topics = signal<readonly CardTopicRef[]>([]);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly topic = signal<CardTopic | null>(null);
  protected readonly failed = signal(false);
  /** Chế độ tập trung: chỉ còn card và ô gõ, phủ toàn bộ cửa sổ. */
  protected readonly focused = signal(false);

  constructor() {
    const unregister = this.keyboard.register([
      { code: 'Escape', action: () => (this.focused() ? this.exitFocus() : this.enterFocus()) },
    ]);
    this.destroyRef.onDestroy(() => {
      unregister();
      this.stopCountdown();
      this.leaveFullscreen();
    });
  }

  /** Khóa lượt chơi của chủ đề và cách chơi đang chọn. */
  private readonly key = computed(() => {
    const topic = this.topic();
    return topic ? deckKey(topic.topicId, this.mode()) : null;
  });
  private readonly deck = computed(() => {
    const key = this.key();
    return key ? this.decks.deck(key) : null;
  });
  protected readonly done = computed(() => this.deck()?.done ?? 0);
  protected readonly total = computed(() => this.deck()?.cards.length ?? 0);
  protected readonly current = computed(() => {
    const deck = this.deck();
    const card = deck?.cards[deck.done];
    const item = this.topic()?.items.find((entry) => entry.id === card?.id);
    return card && item ? { item, direction: card.direction } : null;
  });

  ngOnInit(): void {
    this.mode.set(this.cardMode());
    this.load();
  }

  protected load(): void {
    this.failed.set(false);
    this.content
      .loadIndex()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (topics) => {
          this.topics.set(topics);
          const saved = topics.find((option) => option.id === this.topicId());
          this.select((saved ?? topics[0]).id);
        },
        error: () => this.failed.set(true),
      });
  }

  protected setMode(mode: CardMode): void {
    const topic = this.topic();
    if (!topic || mode === this.mode()) return;
    this.stopCountdown();
    this.view()?.clear();
    this.mode.set(mode);
    this.cardModeChange.emit(mode);
    this.decks.ensureDeck(deckKey(topic.topicId, mode), topic.items, mode);
    this.focusCard();
  }

  protected select(id: string): void {
    this.stopCountdown();
    this.selectedId.set(id);
    this.failed.set(false);
    this.topic.set(null);
    this.topicChange.emit(id);
    this.content
      .loadTopic(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (topic) => {
          // Bỏ qua phản hồi đến muộn nếu người dùng đã chọn chủ đề khác.
          if (this.selectedId() !== id) return;
          this.decks.ensureDeck(deckKey(id, this.mode()), topic.items, this.mode());
          this.topic.set(topic);
          this.focusCard();
        },
        error: () => {
          if (this.selectedId() === id) this.failed.set(true);
        },
      });
  }

  protected complete(): void {
    const key = this.key();
    if (!key) return;
    this.decks.complete(key);
    if (!this.current()) this.startCountdown();
  }

  protected goHome(): void {
    this.stopCountdown();
    this.home.emit();
  }

  private startCountdown(): void {
    this.stopCountdown();
    this.secondsLeft.set(RETURN_HOME_AFTER_SECONDS);
    this.countdown = setInterval(() => {
      this.secondsLeft.update((seconds) => seconds - 1);
      if (this.secondsLeft() <= 0) this.goHome();
    }, 1000);
  }

  private stopCountdown(): void {
    clearInterval(this.countdown);
  }

  protected skip(): void {
    const key = this.key();
    if (!key) return;
    this.view()?.clear();
    this.decks.skip(key);
    this.focusCard();
  }

  protected restart(): void {
    const topic = this.topic();
    if (!topic) return;
    this.stopCountdown();
    this.view()?.clear();
    this.decks.restart(deckKey(topic.topicId, this.mode()), topic.items, this.mode());
    this.focusCard();
  }

  /**
   * @param fullscreen xin thêm toàn màn hình thật. Trình duyệt chỉ chấp nhận sau một cú bấm, không
   * chấp nhận từ phím Esc, nên Esc chỉ bật giao diện tập trung trong cửa sổ.
   */
  protected enterFocus(fullscreen = false): void {
    this.focused.set(true);
    // Bị từ chối (hoặc trình duyệt không hỗ trợ) thì vẫn giữ giao diện tập trung.
    if (fullscreen) this.document.documentElement.requestFullscreen?.()?.catch(() => undefined);
    this.focusCard();
  }

  protected exitFocus(): void {
    this.focused.set(false);
    this.leaveFullscreen();
    this.focusCard();
  }

  /** Đang toàn màn hình thì Esc do trình duyệt xử lý; ta rời chế độ tập trung theo. */
  protected onFullscreenChange(): void {
    if (!this.document.fullscreenElement && this.focused()) this.exitFocus();
  }

  private leaveFullscreen(): void {
    if (this.document.fullscreenElement) {
      this.document.exitFullscreen().catch(() => undefined);
    }
  }

  private focusCard(): void {
    afterNextRender(() => this.view()?.focusInput(), { injector: this.injector });
  }
}
