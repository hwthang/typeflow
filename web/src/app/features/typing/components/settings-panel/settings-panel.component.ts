import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { DURATION_OPTIONS, ThemeName } from '../../models/typing-settings.model';

/** Hộp thoại cài đặt dùng <dialog> gốc: tự bẫy focus, đóng bằng Esc và trả focus khi đóng. */
@Component({
  selector: 'app-settings-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      aria-labelledby="settings-heading"
      class="m-auto w-[min(26rem,92vw)] rounded-lg bg-surface p-6 text-fg backdrop:bg-black/60"
      (close)="closed.emit()"
      (click)="onDialogClick($event)"
    >
      <h2 id="settings-heading" class="mb-4 text-xl font-bold">
        <i class="fas fa-cog text-accent" aria-hidden="true"></i> Settings
      </h2>

      <div class="flex flex-col gap-5">
        <div role="group" aria-labelledby="theme-label">
          <p id="theme-label" class="mb-2 text-sm text-sub">Theme</p>
          <div class="flex gap-1">
            @for (name of themes; track name) {
              <button
                type="button"
                class="tf-btn"
                [attr.aria-pressed]="theme() === name"
                (click)="themeChange.emit(name)"
              >
                {{ name }}
              </button>
            }
          </div>
        </div>

        <div role="group" aria-labelledby="duration-label">
          <p id="duration-label" class="mb-2 text-sm text-sub">Default test duration</p>
          <div class="flex flex-wrap gap-1">
            @for (option of durations; track option.seconds) {
              <button
                type="button"
                class="tf-btn"
                [attr.aria-pressed]="durationSeconds() === option.seconds"
                [attr.aria-label]="option.ariaLabel"
                (click)="durationChange.emit(option.seconds)"
              >
                {{ option.label }}
              </button>
            }
          </div>
        </div>

        <div role="group" aria-labelledby="stats-label">
          <p id="stats-label" class="mb-2 text-sm text-sub">Live statistics (WPM and accuracy)</p>
          <div class="flex gap-1">
            <button type="button" class="tf-btn" [attr.aria-pressed]="showStats()" (click)="showStatsChange.emit(true)">
              Show
            </button>
            <button type="button" class="tf-btn" [attr.aria-pressed]="!showStats()" (click)="showStatsChange.emit(false)">
              Hide
            </button>
          </div>
        </div>

        <p class="text-sm text-sub">Settings are saved in this browser only.</p>
        <button type="button" class="tf-btn tf-btn-primary self-end" (click)="close()"><i class="fas fa-times" aria-hidden="true"></i> Close</button>
      </div>
    </dialog>
  `,
})
export class SettingsPanelComponent {
  readonly theme = input.required<ThemeName>();
  readonly durationSeconds = input.required<number>();
  readonly showStats = input.required<boolean>();

  readonly themeChange = output<ThemeName>();
  readonly durationChange = output<number>();
  readonly showStatsChange = output<boolean>();
  readonly closed = output<void>();

  protected readonly themes: readonly ThemeName[] = ['dark', 'light'];
  protected readonly durations = DURATION_OPTIONS;

  private readonly dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    const dialog = this.dialogRef().nativeElement;
    if (!dialog.open) dialog.showModal();
  }

  close(): void {
    const dialog = this.dialogRef().nativeElement;
    if (dialog.open) dialog.close();
  }

  /** Bấm vào vùng nền (chính phần tử <dialog>) thì đóng hộp thoại. */
  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialogRef().nativeElement) this.close();
  }
}
