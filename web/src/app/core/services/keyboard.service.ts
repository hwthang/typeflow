import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';

export interface ShortcutDefinition {
  /** Dùng `KeyboardEvent.code` (vị trí phím vật lý) để không phụ thuộc bố cục bàn phím. */
  readonly code: string;
  /** Ctrl hoặc Cmd (macOS). */
  readonly ctrl?: boolean;
  readonly alt?: boolean;
  readonly shift?: boolean;
  /** Trả về `false` nếu hành động không áp dụng, khi đó phím không bị chặn. */
  readonly action: () => boolean | void;
}

/** Quản lý phím tắt toàn cục tại một nơi duy nhất để tránh xung đột. */
@Injectable({ providedIn: 'root' })
export class KeyboardService {
  private readonly shortcuts = new Set<ShortcutDefinition>();

  constructor() {
    const document = inject(DOCUMENT);
    const listener = (event: KeyboardEvent): void => this.handleKeydown(event);
    document.addEventListener('keydown', listener);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('keydown', listener));
  }

  /** Đăng ký phím tắt; trả về hàm hủy đăng ký. */
  register(definitions: readonly ShortcutDefinition[]): () => void {
    for (const definition of definitions) this.shortcuts.add(definition);
    return () => definitions.forEach((definition) => this.shortcuts.delete(definition));
  }

  /**
   * Xử lý keydown. Phím tắt chỉ khớp khi các phím bổ trợ (Ctrl/Alt/Shift) trùng chính xác.
   *
   * Cách này giữ cho việc gõ bình thường (không có phím bổ trợ) không bao giờ bị chặn và tránh
   * xung đột với AltGr (Windows báo Ctrl+Alt cùng lúc) và phím tắt của trình duyệt.
   * `preventDefault` chỉ được gọi khi thật sự có phím tắt xử lý.
   */
  private handleKeydown(event: KeyboardEvent): void {
    if (event.isComposing || event.defaultPrevented || event.repeat) return;

    for (const shortcut of this.shortcuts) {
      const matches =
        event.code === shortcut.code &&
        (event.ctrlKey || event.metaKey) === !!shortcut.ctrl &&
        event.altKey === !!shortcut.alt &&
        event.shiftKey === !!shortcut.shift;
      if (!matches) continue;

      if (shortcut.action() !== false) {
        event.preventDefault();
        return;
      }
    }
  }
}
