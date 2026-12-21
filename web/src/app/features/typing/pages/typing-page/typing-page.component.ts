import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { KeyboardService } from '../../../../core/services/keyboard.service';
import { StorageService } from '../../../../core/services/storage.service';
import { CardMode } from '../../../cards/models/card.model';
import { CardPracticeComponent } from '../../../cards/pages/card-practice/card-practice.component';
import { CardDeckService } from '../../../cards/services/card-deck.service';
import { SettingsPanelComponent } from '../../components/settings-panel/settings-panel.component';
import {
  TopicOption,
  TypingConfigComponent,
} from '../../components/typing-config/typing-config.component';
import { TypingAreaComponent } from '../../components/typing-area/typing-area.component';
import { TypingHeaderComponent } from '../../components/typing-header/typing-header.component';
import { TypingResultsComponent } from '../../components/typing-results/typing-results.component';
import { TypingStatsComponent } from '../../components/typing-stats/typing-stats.component';
import { ContentError } from '../../models/learning-content.model';
import {
  AppMode,
  ThemeName,
  TypingMode,
  TypingSettings,
  UNLIMITED_DURATION,
} from '../../models/typing-settings.model';
import { ContentGeneratorService } from '../../services/content-generator.service';
import { VocabularyProgressService } from '../../services/vocabulary-progress.service';
import { getCompletedWordIds } from '../../utils/content-generation.util';
import { TypingEngineService } from '../../services/typing-engine.service';

/** Chế độ không giới hạn: nối thêm chữ khi số ký tự còn lại ít hơn ngưỡng này. */
const EXTEND_WHEN_REMAINING_BELOW = 500;

/** Trang chính: điều phối cấu hình, engine, phím tắt và các khu vực giao diện. */
@Component({
  selector: 'app-typing-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TypingHeaderComponent,
    TypingConfigComponent,
    TypingStatsComponent,
    TypingAreaComponent,
    TypingResultsComponent,
    SettingsPanelComponent,
    CardPracticeComponent,
  ],
  host: { '(document:keydown)': 'onDocumentKeydown($event)' },
  template: `
    <div class="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 py-6 sm:px-8">
      <app-typing-header
        [mode]="settings().mode"
        [theme]="settings().theme"
        (modeChange)="selectMode($event)"
        (themeToggle)="setTheme(settings().theme === 'dark' ? 'light' : 'dark')"
        (settingsOpen)="openSettings()"
      />

      <main class="flex flex-1 flex-col justify-center gap-8 py-8">
        <h1 class="sr-only">English Typing Practice</h1>

        @if (settings().mode === 'cards') {
          <app-card-practice
            [topicId]="settings().cardTopicId"
            (topicChange)="selectCardTopic($event)"
            [cardMode]="settings().cardMode"
            (cardModeChange)="selectCardMode($event)"
            (home)="selectMode('random')"
          />
        } @else if (loadStatus() === 'loading' || loadStatus() === 'idle') {
          <p class="text-center text-sub" role="status">Loading vocabulary…</p>
        } @else if (loadStatus() === 'error') {
          <div class="flex flex-col items-center gap-3 text-center" role="alert">
            <p class="text-error">Could not load the vocabulary files.</p>
            @for (issue of loadIssues(); track issue) {
              <p class="text-sm text-sub">{{ issue }}</p>
            }
            <button type="button" class="tf-btn tf-btn-primary" (click)="loadTopics()">
              Try again
            </button>
          </div>
        } @else {
          @if (engine.state() !== 'completed') {
            <app-typing-config
              [mode]="typingMode()"
              [topics]="topicOptions()"
              [topicId]="settings().topicId"
              [durationSeconds]="settings().durationSeconds"
              [dimmed]="engine.state() === 'running'"
              (topicChange)="selectTopic($event)"
              (durationChange)="selectDuration($event)"
              (restart)="restart()"
            />
          }

          @if (loadIssues().length > 0) {
            <p class="text-center text-sm text-error" role="status">
              Some topics could not be loaded: {{ loadIssues().join(' ') }}
            </p>
          }

          @if (errorMessage(); as message) {
            <div class="flex flex-col items-center gap-3 text-center" role="alert">
              <p class="text-error">{{ message }}</p>
              <button type="button" class="tf-btn tf-btn-primary" (click)="restart()">
                Try again
              </button>
            </div>
          } @else if (engine.content(); as content) {
            @if (engine.state() === 'completed' && engine.result(); as result) {
              <app-typing-results
                [result]="result"
                (restartSame)="restart()"
                (newRandomTest)="startNewRandomTest()"
                (selectAnotherTopic)="chooseAnotherTopic()"
                (changeDuration)="changeDuration()"
                (backToConfiguration)="restart(false)"
              />
            } @else {
              <!-- Thống kê và vùng gõ đặt trong một nhóm riêng để khoảng cách giữa chúng nhỏ hơn các khối khác. -->
              <div class="flex flex-col gap-1">
                <app-typing-stats
                  [state]="engine.state()"
                  [durationSeconds]="settings().durationSeconds"
                  [remainingSeconds]="engine.remainingSeconds()"
                  [unlimited]="engine.isUnlimited()"
                  [elapsedSeconds]="engine.elapsedSeconds()"
                  [wpm]="roundedWpm()"
                  [accuracy]="roundedAccuracy()"
                  [contextLabel]="contextLabel()"
                  [showStats]="settings().showStats"
                  (toggleStats)="toggleStats()"
                  (finish)="engine.finishTypingSession()"
                />
                <app-typing-area
                  [content]="content"
                  [characterStates]="engine.characterStates()"
                  [typed]="engine.input()"
                  [state]="engine.state()"
                  (inputChange)="engine.updateInput($event)"
                />
              </div>
            }
          }
        }
      </main>

      <footer class="flex flex-col items-center gap-1 text-center text-sm text-sub">
        <p>
          <kbd>Alt</kbd>+<kbd>5</kbd> cards · <kbd>Esc</kbd> focus (cards) · <kbd>Alt</kbd>+<kbd
            >1</kbd
          >
          random · <kbd>Alt</kbd>+<kbd>2</kbd> topic · <kbd>Alt</kbd>+<kbd>3</kbd> duration ·
          <kbd>Alt</kbd>+<kbd>4</kbd> stats · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> restart ·
          <kbd>Esc</kbd> cancel · <kbd>Alt</kbd>+<kbd>Enter</kbd> finish (no time limit) ·
          <kbd>Tab</kbd> move between controls
        </p>
        <p>The timer starts when you type the first character. Backspace fixes mistakes.</p>
      </footer>
    </div>

    <app-settings-panel
      [theme]="settings().theme"
      [durationSeconds]="settings().durationSeconds"
      (themeChange)="setTheme($event)"
      (durationChange)="selectDuration($event)"
      [showStats]="settings().showStats"
      (showStatsChange)="setShowStats($event)"
      (resetProgress)="resetVocabularyProgress()"
      (closed)="settingsOpen.set(false)"
    />

    <!-- Thông báo cho trình đọc màn hình: chỉ khi đổi trạng thái, không đọc số liệu liên tục. -->
    <p class="sr-only" role="status" aria-live="polite">{{ statusMessage() }}</p>
  `,
})
export class TypingPageComponent implements OnInit {
  private readonly storage = inject(StorageService);
  private readonly contentGenerator = inject(ContentGeneratorService);
  private readonly progress = inject(VocabularyProgressService);
  private readonly cardDecks = inject(CardDeckService);
  private readonly keyboard = inject(KeyboardService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  protected readonly engine = inject(TypingEngineService);

  protected readonly settings = signal<TypingSettings>(this.storage.loadSettings());
  /** Chế độ gõ tính giờ tương ứng; khi đang ở Cards thì phần gõ không hiển thị. */
  protected readonly typingMode = computed<TypingMode>(() =>
    this.settings().mode === 'topic' ? 'topic' : 'random',
  );
  protected readonly settingsOpen = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly statusMessage = signal('');

  protected readonly loadStatus = this.contentGenerator.status;
  protected readonly loadIssues = this.contentGenerator.issues;

  protected readonly topicOptions = computed<readonly TopicOption[]>(() =>
    this.contentGenerator.topics().map((topic) => ({
      id: topic.topicId,
      name: topic.topicName,
      wordCount: topic.items.length,
    })),
  );
  protected readonly roundedWpm = computed(() => Math.round(this.engine.statistics().wpm));
  protected readonly roundedAccuracy = computed(() =>
    Math.round(this.engine.statistics().accuracy),
  );
  private readonly scopeLabel = computed(() => {
    const content = this.engine.content();
    if (content?.mode === 'topic') return `Topic: ${content.topicName}`;
    return 'Random words from all topics';
  });

  /** Số từ đã luyện / tổng số từ của phạm vi (topic hoặc random) mà bài đang gõ thuộc về. */
  private readonly coverage = computed(() => {
    const content = this.engine.content();
    if (!content) return null;
    try {
      const scope = this.contentGenerator.getScope({
        mode: content.mode,
        topicId: content.topicId,
      });
      // Tiến độ đã lưu cộng với các từ vừa gõ xong trong bài đang chạy (chưa được lưu), để số đếm
      // tăng ngay khi gõ xong từng từ thay vì phải đợi hết bài.
      const seen = new Set(this.progress.seenIds(scope.key));
      if (this.engine.state() === 'running') {
        for (const id of getCompletedWordIds(content, this.engine.input().length)) seen.add(id);
      }
      return {
        seen: scope.items.filter((item) => seen.has(item.id)).length,
        total: scope.items.length,
      };
    } catch {
      return null;
    }
  });

  protected readonly contextLabel = computed(() => {
    const coverage = this.coverage();
    if (!coverage) return this.scopeLabel();
    return this.scopeLabel() + ' · ' + coverage.seen + '/' + coverage.total + ' words practiced';
  });

  private readonly area = viewChild(TypingAreaComponent);
  private readonly config = viewChild(TypingConfigComponent);
  private readonly results = viewChild(TypingResultsComponent);
  private readonly settingsPanel = viewChild.required(SettingsPanelComponent);

  constructor() {
    // Lưu cài đặt và áp dụng theme mỗi khi cài đặt thay đổi.
    effect(() => {
      const current = this.settings();
      this.storage.saveSettings(current);
      this.document.documentElement.dataset['theme'] = current.theme;
    });

    // Thông báo trạng thái cho trình đọc màn hình và chuyển focus tới kết quả khi hoàn thành.
    effect(() => {
      const state = this.engine.state();
      untracked(() => {
        if (state === 'running') {
          this.statusMessage.set('Test started.');
        } else if (state === 'aborted') {
          this.recordProgress();
          this.statusMessage.set('Test cancelled.');
        } else if (state === 'completed') {
          this.recordProgress();
          const result = this.engine.result();
          this.statusMessage.set(
            result
              ? `Test finished. ${result.wpm} words per minute, ${result.accuracy} percent accuracy.`
              : '',
          );
          this.afterRender(() => this.results()?.focusResults());
        } else {
          this.statusMessage.set('');
        }
      });
    });

    // Không giới hạn thời gian: nối thêm chữ khi sắp hết để người dùng có thể gõ mãi.
    effect(() => {
      if (this.engine.state() !== 'running' || !this.engine.isUnlimited()) return;
      const remaining = this.engine.targetText().length - this.engine.input().length;
      if (remaining < EXTEND_WHEN_REMAINING_BELOW) untracked(() => this.extendContent());
    });

    const unregister = this.keyboard.register([
      { code: 'Escape', action: () => this.handleEscape() },
      { code: 'Enter', ctrl: true, action: () => this.restartTypingTest() },
      { code: 'Digit1', alt: true, action: () => this.selectMode('random') },
      { code: 'Digit2', alt: true, action: () => this.selectMode('topic') },
      { code: 'Digit3', alt: true, action: () => this.config()?.focusDurationSelector() },
      { code: 'Digit4', alt: true, action: () => this.toggleStats() },
      { code: 'Digit5', alt: true, action: () => this.selectMode('cards') },
      { code: 'Enter', alt: true, action: () => this.finishUnlimitedTest() },
    ]);
    this.destroyRef.onDestroy(unregister);
  }

  ngOnInit(): void {
    this.loadTopics();
  }

  protected loadTopics(): void {
    this.contentGenerator
      .loadTopics()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.loadStatus() !== 'ready') return;
        // Topic đã lưu có thể không còn tồn tại: chọn lại topic hợp lệ.
        this.settings.update((s) => ({ ...s, topicId: this.resolveTopicId(s.topicId) }));
        this.prepareNewTest();
        this.afterRender(() => this.area()?.focusInput());
      });
  }

  protected selectCardMode(cardMode: CardMode): void {
    this.settings.update((s) => ({ ...s, cardMode }));
  }

  protected selectCardTopic(cardTopicId: string): void {
    this.settings.update((s) => ({ ...s, cardTopicId }));
  }

  protected selectMode(mode: AppMode): void {
    this.settings.update((s) => ({ ...s, mode, topicId: this.resolveTopicId(s.topicId) }));
    this.prepareNewTest();
  }

  protected selectTopic(topicId: string): void {
    this.settings.update((s) => ({ ...s, topicId }));
    this.prepareNewTest();
  }

  protected selectDuration(durationSeconds: number): void {
    this.settings.update((s) => ({ ...s, durationSeconds }));
    this.prepareNewTest();
  }

  protected setTheme(theme: ThemeName): void {
    this.settings.update((s) => ({ ...s, theme }));
  }

  protected setShowStats(showStats: boolean): void {
    this.settings.update((s) => ({ ...s, showStats }));
  }

  protected toggleStats(): void {
    this.settings.update((s) => ({ ...s, showStats: !s.showStats }));
  }

  /** Xóa toàn bộ tiến độ từ vựng; các lượt gõ sau bắt đầu lại từ vòng mới. */
  protected resetVocabularyProgress(): void {
    this.progress.resetAll();
    this.cardDecks.resetAll();
    this.statusMessage.set('Vocabulary progress has been reset.');
  }

  protected openSettings(): void {
    this.settingsOpen.set(true);
    this.settingsPanel().open();
  }

  /** Sinh nội dung mới với cài đặt hiện tại (topic và thời lượng được giữ nguyên). */
  protected restart(focusTyping = true): void {
    this.prepareNewTest();
    if (focusTyping) this.afterRender(() => this.area()?.focusInput());
  }

  /** Ctrl + Enter không áp dụng ở chế độ Cards. */
  private restartTypingTest(): boolean {
    if (this.settings().mode === 'cards') return false;
    this.restart();
    return true;
  }

  protected startNewRandomTest(): void {
    this.selectMode('random');
    this.afterRender(() => this.area()?.focusInput());
  }

  protected chooseAnotherTopic(): void {
    this.selectMode('topic');
    this.afterRender(() => this.config()?.focusTopicSelector());
  }

  protected changeDuration(): void {
    this.prepareNewTest();
    this.afterRender(() => this.config()?.focusDurationSelector());
  }

  /**
   * Khi người dùng nhấn phím in được mà focus đang ở <body> (ví dụ sau khi bấm vào vùng trống),
   * chuyển focus vào ô nhập trước khi ký tự được xử lý để không mất phím đầu tiên.
   */
  protected onDocumentKeydown(event: KeyboardEvent): void {
    const printable = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
    const state = this.engine.state();
    if (
      printable &&
      event.target === this.document.body &&
      (state === 'idle' || state === 'running') &&
      !this.settingsOpen()
    ) {
      this.area()?.focusInput();
    }
  }

  /** Esc: đóng cài đặt → hủy bài thi đang chạy → quay về màn hình bắt đầu nếu đã có kết quả. */
  private handleEscape(): boolean {
    if (this.settingsOpen()) {
      this.settingsPanel().close();
      return true;
    }
    const state = this.engine.state();
    if (state === 'running') {
      this.engine.abortTypingSession();
      return true;
    }
    if (state === 'completed') {
      this.restart(false);
      return true;
    }
    return false;
  }

  private prepareNewTest(): void {
    // Restart hoặc đổi cấu hình khi đang gõ dở: ghi nhận các từ đã gõ xong trước khi bỏ bài này.
    if (this.engine.state() === 'running') this.recordProgress();

    const { mode, topicId, durationSeconds } = this.settings();
    if (mode === 'cards') {
      this.engine.clearTypingSession();
      this.errorMessage.set(null);
      return;
    }
    try {
      const request = { mode, topicId };
      // Ưu tiên các từ chưa gặp ở những lượt trước để đi hết toàn bộ chủ đề.
      const seenIds = this.progress.seenIds(this.contentGenerator.getScope(request).key);
      const content = this.contentGenerator.generateContent(request, durationSeconds, { seenIds });
      this.engine.resetTypingSession(content, durationSeconds);
      this.errorMessage.set(null);
    } catch (error) {
      this.engine.clearTypingSession();
      this.errorMessage.set(
        error instanceof ContentError
          ? error.message
          : 'Something went wrong while preparing the test.',
      );
    }
  }

  private resolveTopicId(current: string | null): string | null {
    const topics = this.contentGenerator.topics();
    return topics.some((topic) => topic.topicId === current)
      ? current
      : (topics[0]?.topicId ?? null);
  }

  /** Alt + Enter: kết thúc bài tập không giới hạn thời gian và xem kết quả. */
  private finishUnlimitedTest(): boolean {
    if (!this.engine.isUnlimited() || this.engine.state() !== 'running') return false;
    this.engine.finishTypingSession();
    return true;
  }

  /** Sinh thêm một lượt từ và nối vào cuối văn bản đang gõ. */
  private extendContent(): void {
    const { topicId } = this.settings();
    const mode = this.typingMode();
    const current = this.engine.content();
    try {
      const request = { mode, topicId };
      // Tránh lặp lại những từ đã có trong văn bản đang gõ và những từ đã luyện ở lượt trước.
      const seenIds = new Set([
        ...this.progress.seenIds(this.contentGenerator.getScope(request).key),
        ...(current?.segments.map((segment) => segment.item.id) ?? []),
      ]);
      this.engine.extendContent(
        this.contentGenerator.generateContent(request, UNLIMITED_DURATION, { seenIds }),
      );
    } catch {
      // Dữ liệu đã sinh thành công ở lần đầu nên lỗi ở đây rất hiếm; bỏ qua để không ngắt bài đang gõ.
    }
  }

  /** Ghi nhận các từ đã gõ xong ở bài hiện tại vào tiến độ của phạm vi tương ứng. */
  private recordProgress(): void {
    const content = this.engine.content();
    const typedLength = this.engine.input().length;
    if (!content || typedLength === 0) return;
    try {
      const scope = this.contentGenerator.getScope({
        mode: content.mode,
        topicId: content.topicId,
      });
      this.progress.markSeen(scope.key, getCompletedWordIds(content, typedLength), scope.items);
    } catch {
      // Phạm vi không còn tồn tại (ví dụ topic bị lỗi tải): bỏ qua, không ảnh hưởng việc luyện tập.
    }
  }

  private afterRender(callback: () => void): void {
    afterNextRender(callback, { injector: this.injector });
  }
}
