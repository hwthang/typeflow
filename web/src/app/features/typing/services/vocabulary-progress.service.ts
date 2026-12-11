import { Injectable, inject, signal } from '@angular/core';
import { StorageService } from '../../../core/services/storage.service';
import { LearningItem } from '../models/learning-content.model';

/**
 * Ghi nhớ những từ người dùng đã gõ xong ở các lượt trước, theo từng phạm vi (một topic hoặc
 * chế độ Random).
 *
 * Mục đích: mỗi lượt chỉ gõ được một phần nhỏ của chủ đề, nếu mỗi lượt xáo trộn độc lập thì nhiều
 * từ rất lâu mới xuất hiện. Nhờ biết từ nào đã gặp, lượt sau ưu tiên các từ chưa gặp để đi hết
 * toàn bộ chủ đề rồi mới bắt đầu vòng mới.
 */
@Injectable({ providedIn: 'root' })
export class VocabularyProgressService {
  private readonly storage = inject(StorageService);
  private readonly progress = signal<Readonly<Record<string, readonly string[]>>>(
    this.storage.loadProgress(),
  );

  /** Các id từ đã gặp trong phạm vi này (vòng hiện tại). */
  seenIds(scope: string): ReadonlySet<string> {
    return new Set(this.progress()[scope] ?? []);
  }

  /** Xóa toàn bộ tiến độ (mọi topic và chế độ Random); lượt sau bắt đầu lại từ vòng mới. */
  resetAll(): void {
    this.progress.set({});
    this.storage.saveProgress({});
  }

  /** Số từ của bộ từ vựng đã gặp trong vòng hiện tại. */
  countSeen(scope: string, items: readonly LearningItem[]): number {
    const seen = this.seenIds(scope);
    return items.filter((item) => seen.has(item.id)).length;
  }

  /**
   * Đánh dấu các từ đã gõ xong.
   *
   * - Id không còn thuộc bộ từ vựng (dữ liệu đã đổi) bị bỏ qua, nên tiến độ cũ không làm sai số đếm.
   * - Khi đã gặp hết mọi từ, tiến độ được đặt lại để bắt đầu vòng mới.
   *
   * @param items toàn bộ từ của phạm vi, đã loại trùng từ.
   */
  markSeen(scope: string, ids: Iterable<string>, items: readonly LearningItem[]): void {
    const valid = new Set(items.map((item) => item.id));
    const seen = new Set((this.progress()[scope] ?? []).filter((id) => valid.has(id)));
    for (const id of ids) {
      if (valid.has(id)) seen.add(id);
    }

    const next = seen.size >= valid.size ? [] : [...seen];
    this.progress.update((current) => ({ ...current, [scope]: next }));
    this.storage.saveProgress(this.progress());
  }
}
