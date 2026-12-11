import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import {
  DEFAULT_SETTINGS,
  DURATION_OPTIONS,
  ThemeName,
  TypingMode,
  TypingSettings,
} from '../../features/typing/models/typing-settings.model';

export const SETTINGS_STORAGE_KEY = 'typeflow.settings.v1';

/** Đọc/ghi tùy chọn không nhạy cảm vào LocalStorage, luôn an toàn khi dữ liệu lỗi hoặc bị chặn. */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly document = inject(DOCUMENT);

  /**
   * Đọc cài đặt đã lưu. Từng trường được kiểm tra riêng và tự rơi về mặc định,
   * nên dữ liệu hỏng một phần vẫn giữ lại được phần còn tốt.
   */
  loadSettings(): TypingSettings {
    const stored = this.readJson();
    if (typeof stored !== 'object' || stored === null) return DEFAULT_SETTINGS;
    const raw = stored as Record<string, unknown>;

    const theme: ThemeName = raw['theme'] === 'light' || raw['theme'] === 'dark' ? raw['theme'] : DEFAULT_SETTINGS.theme;
    const mode: TypingMode = raw['mode'] === 'topic' || raw['mode'] === 'random' ? raw['mode'] : DEFAULT_SETTINGS.mode;
    const duration = DURATION_OPTIONS.find((option) => option.seconds === raw['durationSeconds']);
    const topicId =
      typeof raw['topicId'] === 'string' && /^[a-z0-9-]{1,64}$/i.test(raw['topicId'])
        ? raw['topicId']
        : null;

    return {
      theme,
      mode,
      durationSeconds: duration?.seconds ?? DEFAULT_SETTINGS.durationSeconds,
      topicId,
      showStats:
        typeof raw['showStats'] === 'boolean' ? raw['showStats'] : DEFAULT_SETTINGS.showStats,
    };
  }

  saveSettings(settings: TypingSettings): void {
    try {
      this.document.defaultView?.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage đầy hoặc bị chặn (chế độ riêng tư): bỏ qua, ứng dụng vẫn hoạt động bình thường.
    }
  }

  private readJson(): unknown {
    try {
      const text = this.document.defaultView?.localStorage.getItem(SETTINGS_STORAGE_KEY);
      return text ? JSON.parse(text) : null;
    } catch {
      return null;
    }
  }
}
