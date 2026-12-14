import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AppMode, ThemeName } from '../../models/typing-settings.model';

@Component({
  selector: 'app-typing-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="flex flex-wrap items-center justify-between gap-4">
      <p class="text-2xl font-bold tracking-tight" aria-label="Typeflow">
        <span class="text-accent">type</span>flow
      </p>

      <nav aria-label="Typing mode" class="flex gap-1">
        @for (option of modes; track option.value) {
          <button
            type="button"
            class="tf-btn"
            [attr.aria-pressed]="mode() === option.value"
            [title]="option.shortcut"
            (click)="modeChange.emit(option.value)"
          >
            <i [class]="'fas ' + option.icon" aria-hidden="true"></i>
            {{ option.label }}
          </button>
        }
      </nav>

      <div class="flex gap-1">
        <button type="button" class="tf-btn" (click)="settingsOpen.emit()">
          <i class="fas fa-cog" aria-hidden="true"></i> Settings
        </button>
        <button
          type="button"
          class="tf-btn"
          [attr.aria-label]="theme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
          (click)="themeToggle.emit()"
        >
          <i [class]="theme() === 'dark' ? 'fas fa-sun' : 'fas fa-moon'" aria-hidden="true"></i>
          {{ theme() === 'dark' ? 'Light' : 'Dark' }}
        </button>
      </div>
    </header>
  `,
})
export class TypingHeaderComponent {
  readonly mode = input.required<AppMode>();
  readonly theme = input.required<ThemeName>();

  readonly modeChange = output<AppMode>();
  readonly themeToggle = output<void>();
  readonly settingsOpen = output<void>();

  protected readonly modes: readonly {
    value: AppMode;
    label: string;
    shortcut: string;
    icon: string;
  }[] = [
    { value: 'random', label: 'Random', shortcut: 'Alt + 1', icon: 'fa-random' },
    { value: 'topic', label: 'Topic', shortcut: 'Alt + 2', icon: 'fa-tags' },
    { value: 'cards', label: 'Cards', shortcut: 'Alt + 5', icon: 'fa-clone' },
  ];
}
