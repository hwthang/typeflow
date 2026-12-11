import { DOCUMENT } from '@angular/common';
import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';

/** Đồng hồ đơn điệu (ms). Tách thành token để test có thể giả lập thời gian. */
export const CLOCK = new InjectionToken<() => number>('CLOCK', {
  providedIn: 'root',
  factory: () => () => performance.now(),
});

const TICK_INTERVAL_MS = 100;

/**
 * Bộ đếm ngược dựa trên mốc thời gian (timestamp), không đếm số lần callback chạy.
 *
 * Lý do: `setInterval` không đảm bảo chạy đúng hạn (trình duyệt giãn nhịp khi tab ở nền,
 * main thread bận...). Nếu cộng dồn 100ms mỗi tick, đồng hồ sẽ chạy chậm. Thay vào đó ta lưu
 * thời điểm bắt đầu và mỗi tick tính elapsed = now - startedAt, nên tick trễ vẫn cho kết quả đúng.
 */
@Injectable({ providedIn: 'root' })
export class TypingTimerService {
  private readonly clock = inject(CLOCK);
  private readonly document = inject(DOCUMENT);

  private readonly durationMs = signal(0);
  private readonly _elapsedMs = signal(0);

  readonly elapsedMs = this._elapsedMs.asReadonly();
  readonly remainingMs = computed(() => Math.max(0, this.durationMs() - this._elapsedMs()));
  /** Thời lượng 0 nghĩa là không giới hạn: đồng hồ đếm lên và không bao giờ hết giờ. */
  readonly isUnlimited = computed(() => this.durationMs() === 0);

  private startedAt: number | null = null;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private onExpired: (() => void) | null = null;

  private readonly handleVisibilityChange = (): void => {
    // Khi quay lại tab, tick ngay để đồng hồ nhảy đúng giá trị thay vì chờ nhịp kế tiếp.
    if (!this.document.hidden) this.tick();
  };

  /** Đặt lại về trạng thái chưa chạy với thời lượng mới. Không gọi callback. */
  reset(durationMs: number): void {
    this.stop();
    this.durationMs.set(durationMs);
    this._elapsedMs.set(0);
    this.startedAt = null;
  }

  /**
   * Bắt đầu đếm; `onExpired` được gọi đúng một lần khi hết giờ.
   * Với `durationMs` = 0 (không giới hạn) đồng hồ chỉ đếm lên và `onExpired` không bao giờ được gọi.
   */
  start(durationMs: number, onExpired: () => void): void {
    this.reset(durationMs);
    this.onExpired = onExpired;
    this.startedAt = this.clock();
    this.intervalId = setInterval(() => this.tick(), TICK_INTERVAL_MS);
    this.document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  /** Cập nhật elapsed từ đồng hồ và kết thúc nếu đã hết giờ. Public để test điều khiển trực tiếp. */
  tick(): void {
    if (this.startedAt === null) return;
    const limit = this.durationMs();
    const rawElapsed = this.clock() - this.startedAt;
    const elapsed = limit > 0 ? Math.min(rawElapsed, limit) : rawElapsed;
    this._elapsedMs.set(Math.max(0, elapsed));

    if (limit > 0 && elapsed >= limit) {
      const callback = this.onExpired;
      this.stop();
      callback?.();
    }
  }

  /** Dừng đếm nhưng giữ nguyên elapsed hiện tại. An toàn khi gọi nhiều lần. */
  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.startedAt = null;
    this.onExpired = null;
  }
}
