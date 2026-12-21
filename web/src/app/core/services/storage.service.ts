import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Deck, DeckCard } from '../../features/cards/models/card.model';
import {
  AppMode,
  DEFAULT_SETTINGS,
  DURATION_OPTIONS,
  ThemeName,
  TypingSettings,
} from '../../features/typing/models/typing-settings.model';

export const SETTINGS_STORAGE_KEY = 'typeflow.settings.v1';
export const PROGRESS_STORAGE_KEY = 'typeflow.progress.v1';
export const DECKS_STORAGE_KEY = 'typeflow.cards.v1';

const ID_PATTERN = /^[a-z0-9-]{1,64}$/i;

/** Đọc/ghi tùy chọn không nhạy cảm vào LocalStorage, luôn an toàn khi dữ liệu lỗi hoặc bị chặn. */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly document = inject(DOCUMENT);

  /**
   * Đọc cài đặt đã lưu. Từng trường được kiểm tra riêng và tự rơi về mặc định,
   * nên dữ liệu hỏng một phần vẫn giữ lại được phần còn tốt.
   */
  loadSettings(): TypingSettings {
    const stored = this.readJson(SETTINGS_STORAGE_KEY);
    if (typeof stored !== 'object' || stored === null) return DEFAULT_SETTINGS;
    const raw = stored as Record<string, unknown>;

    const theme: ThemeName =
      raw['theme'] === 'light' || raw['theme'] === 'dark' ? raw['theme'] : DEFAULT_SETTINGS.theme;
    const mode: AppMode =
      raw['mode'] === 'topic' || raw['mode'] === 'random' || raw['mode'] === 'cards'
        ? raw['mode']
        : DEFAULT_SETTINGS.mode;
    const duration = DURATION_OPTIONS.find((option) => option.seconds === raw['durationSeconds']);
    const id = (value: unknown): string | null =>
      typeof value === 'string' && ID_PATTERN.test(value) ? value : null;

    return {
      theme,
      mode,
      durationSeconds: duration?.seconds ?? DEFAULT_SETTINGS.durationSeconds,
      topicId: id(raw['topicId']),
      cardTopicId: id(raw['cardTopicId']),
      cardMode:
        raw['cardMode'] === 'term' || raw['cardMode'] === 'meaning' || raw['cardMode'] === 'mixed'
          ? raw['cardMode']
          : DEFAULT_SETTINGS.cardMode,
      showStats:
        typeof raw['showStats'] === 'boolean' ? raw['showStats'] : DEFAULT_SETTINGS.showStats,
    };
  }

  saveSettings(settings: TypingSettings): void {
    try {
      this.document.defaultView?.localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(settings),
      );
    } catch {
      // Storage đầy hoặc bị chặn (chế độ riêng tư): bỏ qua, ứng dụng vẫn hoạt động bình thường.
    }
  }

  /**
   * Đọc tiến độ từ vựng: với mỗi phạm vi (topic hoặc "random") là danh sách id từ đã luyện.
   * Phạm vi hoặc id sai định dạng bị bỏ qua, dữ liệu hỏng hoàn toàn trả về rỗng.
   */
  loadProgress(): Record<string, readonly string[]> {
    const stored = this.readJson(PROGRESS_STORAGE_KEY);
    if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return {};

    const progress: Record<string, readonly string[]> = {};
    for (const [scope, ids] of Object.entries(stored)) {
      if (!/^[a-z0-9-]{1,64}$/i.test(scope) || !Array.isArray(ids)) continue;
      progress[scope] = ids
        .filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 64)
        .slice(0, 5000);
    }
    return progress;
  }

  saveProgress(progress: Readonly<Record<string, readonly string[]>>): void {
    try {
      this.document.defaultView?.localStorage.setItem(
        PROGRESS_STORAGE_KEY,
        JSON.stringify(progress),
      );
    } catch {
      // Storage đầy hoặc bị chặn: bỏ qua, chỉ mất việc ghi nhớ tiến độ.
    }
  }

  /**
   * Đọc các lượt chơi card đang dở. Lưu gọn: danh sách id, chuỗi hướng ('t' gõ thuật ngữ, 'm' gõ
   * nghĩa) và số card đã xong. Chủ đề sai định dạng bị bỏ qua.
   */
  loadDecks(): Record<string, Deck> {
    const stored = this.readJson(DECKS_STORAGE_KEY);
    if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return {};

    const decks: Record<string, Deck> = {};
    for (const [topic, value] of Object.entries(stored)) {
      const { ids, directions, done } = (value ?? {}) as Record<string, unknown>;
      if (!ID_PATTERN.test(topic) || !Array.isArray(ids) || typeof directions !== 'string')
        continue;
      if (ids.length !== directions.length || !Number.isInteger(done)) continue;
      if (!ids.every((id) => typeof id === 'string' && ID_PATTERN.test(id))) continue;
      decks[topic] = {
        cards: (ids as string[]).map((id, i): DeckCard => ({
          id,
          direction: directions[i] === 'm' ? 'meaning' : 'term',
        })),
        done: done as number,
      };
    }
    return decks;
  }

  saveDecks(decks: Readonly<Record<string, Deck>>): void {
    const compact = Object.fromEntries(
      Object.entries(decks).map(([topic, deck]) => [
        topic,
        {
          ids: deck.cards.map((card) => card.id),
          directions: deck.cards.map((card) => (card.direction === 'meaning' ? 'm' : 't')).join(''),
          done: deck.done,
        },
      ]),
    );
    try {
      this.document.defaultView?.localStorage.setItem(DECKS_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Storage đầy hoặc bị chặn: bỏ qua, chỉ mất việc chơi tiếp.
    }
  }

  private readJson(key: string): unknown {
    try {
      const text = this.document.defaultView?.localStorage.getItem(key);
      return text ? JSON.parse(text) : null;
    } catch {
      return null;
    }
  }
}
