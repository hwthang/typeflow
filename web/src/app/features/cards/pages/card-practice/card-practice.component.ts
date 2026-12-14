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
import { CardViewComponent } from '../../components/card-view/card-view.component';
import { CardTopic, CardTopicRef } from '../../models/card.model';
import { CardContentService } from '../../services/card-content.service';
import { CardDeckService } from '../../services/card-deck.service';

/** Chế độ Cards: chọn chủ đề và gõ lần lượt cho tới khi hết toàn bộ card. */
@Component({
  selector: 'app-card-practice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardViewComponent],
  template: `
    <section aria-label="Card practice" class="flex flex-col gap-4">
      <div role="group" aria-label="Card topic" class="flex flex-wrap justify-center gap-1">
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

      @if (failed()) {
        <div class="flex flex-col items-center gap-3 text-center" role="alert">
          <p class="text-error">Could not load the cards.</p>
          <button type="button" class="tf-btn tf-btn-primary" (click)="load()">Try again</button>
        </div>
      } @else if (!topic()) {
        <p class="text-center text-sub" role="status">Loading cards…</p>
      } @else {
        <div class="flex flex-wrap items-center justify-center gap-4">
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
        </div>

        @if (current(); as card) {
          <app-card-view [item]="card.item" [direction]="card.direction" (completed)="complete()" />
        } @else {
          <div class="flex flex-col items-center gap-3 py-8 text-center" role="status">
            <p class="text-2xl text-correct">Topic completed: all {{ total() }} cards typed.</p>
            <button type="button" class="tf-btn tf-btn-primary" (click)="restart()">
              Play again
            </button>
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

  readonly topicId = input<string | null>(null);
  readonly topicChange = output<string>();

  private readonly view = viewChild(CardViewComponent);

  protected readonly topics = signal<readonly CardTopicRef[]>([]);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly topic = signal<CardTopic | null>(null);
  protected readonly failed = signal(false);

  private readonly deck = computed(() => {
    const topic = this.topic();
    return topic ? this.decks.deck(topic.topicId) : null;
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

  protected select(id: string): void {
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
          this.decks.ensureDeck(id, topic.items);
          this.topic.set(topic);
          this.focusCard();
        },
        error: () => {
          if (this.selectedId() === id) this.failed.set(true);
        },
      });
  }

  protected complete(): void {
    const topic = this.topic();
    if (topic) this.decks.complete(topic.topicId);
  }

  protected skip(): void {
    const topic = this.topic();
    if (!topic) return;
    this.view()?.clear();
    this.decks.skip(topic.topicId);
    this.focusCard();
  }

  protected restart(): void {
    const topic = this.topic();
    if (!topic) return;
    this.view()?.clear();
    this.decks.restart(topic.topicId, topic.items);
    this.focusCard();
  }

  private focusCard(): void {
    afterNextRender(() => this.view()?.focusInput(), { injector: this.injector });
  }
}
