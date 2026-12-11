import { LearningItem } from '../models/learning-content.model';
import { GeneratedContent, WordSegment } from '../models/typing-session.model';
import { TypingMode } from '../models/typing-settings.model';
import { CHARACTERS_PER_WORD } from './typing-calculator.util';
import { shuffleArray } from './shuffle.util';

/**
 * Tốc độ gõ tối đa ta giả định khi ước lượng lượng nội dung cần sinh.
 * Sinh dư một chút còn hơn để người dùng gõ nhanh hết chữ trước khi hết giờ.
 */
export const ASSUMED_MAX_WPM = 150;

/**
 * Chế độ không giới hạn thời gian: số ký tự của mỗi lần sinh (lần đầu và mỗi lần nối thêm).
 * Văn bản được nối thêm khi người dùng sắp gõ hết nên không bao giờ cạn chữ.
 */
export const UNLIMITED_BATCH_CHARACTERS = 1000;

/** Ước lượng số ký tự cần thiết cho một bài thi kéo dài `durationSeconds` (0 = không giới hạn). */
export function estimateRequiredCharacters(durationSeconds: number): number {
  if (durationSeconds <= 0) return UNLIMITED_BATCH_CHARACTERS;
  return Math.ceil((durationSeconds / 60) * ASSUMED_MAX_WPM * CHARACTERS_PER_WORD);
}

/**
 * Loại các mục trùng từ (không phân biệt hoa thường), giữ mục xuất hiện đầu tiên.
 * Cần thiết ở Random Mode vì nhiều topic có thể chứa cùng một từ.
 */
export function dedupeItemsByWord(items: readonly LearningItem[]): LearningItem[] {
  const seen = new Set<string>();
  const unique: LearningItem[] = [];
  for (const item of items) {
    const key = item.word.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }
  return unique;
}

/**
 * Tạo dãy từ đủ dài cho bài thi.
 *
 * Cách hoạt động: xáo trộn toàn bộ tập từ (Fisher-Yates) rồi nối lần lượt cho đến khi đủ số ký tự.
 * Chỉ khi hết tập mà vẫn chưa đủ mới xáo lại và lặp, nên mỗi từ chỉ lặp khi tập quá ngắn.
 *
 * Edge case: ở ranh giới giữa hai lượt, từ cuối lượt trước có thể trùng từ đầu lượt sau.
 * Ta hoán đổi từ đầu với từ cuối của lượt mới để tránh hai từ giống nhau liền kề
 * (chỉ áp dụng khi tập có từ 2 từ khác nhau trở lên). Tập rỗng trả về dãy rỗng.
 *
 * "seenIds" là các từ đã luyện ở những lượt trước. Lượt đầu tiên của dãy xếp các từ CHƯA gặp lên
 * trước (đã xáo trộn), rồi mới đến các từ đã gặp. Nhờ vậy khi mỗi lượt chỉ gõ được một phần nhỏ
 * của chủ đề, các lượt sau vẫn đi tiếp qua những từ còn lại thay vì bốc ngẫu nhiên lặp lại.
 */
export function buildWordSequence(
  items: readonly LearningItem[],
  requiredCharacters: number,
  random: () => number = Math.random,
  seenIds: ReadonlySet<string> = new Set(),
): LearningItem[] {
  const pool = dedupeItemsByWord(items);
  if (pool.length === 0) return [];

  const sequence: LearningItem[] = [];
  let characterCount = 0;
  let isFirstPass = true;

  while (characterCount < requiredCharacters) {
    // Chỉ lượt đầu ưu tiên từ chưa gặp; các lượt lặp lại (khi tập quá ngắn) xáo trộn bình thường.
    const pass = isFirstPass ? orderUnseenFirst(pool, seenIds, random) : shuffleArray(pool, random);
    isFirstPass = false;
    const previous = sequence[sequence.length - 1];
    if (previous && pass.length > 1 && pass[0].word.toLowerCase() === previous.word.toLowerCase()) {
      const last = pass.length - 1;
      [pass[0], pass[last]] = [pass[last], pass[0]];
    }

    for (const item of pass) {
      sequence.push(item);
      characterCount += item.word.length + 1; // +1 cho khoảng trắng ngăn cách
      if (characterCount >= requiredCharacters) break;
    }
  }
  return sequence;
}

/** Xáo trộn riêng nhóm từ chưa gặp và nhóm đã gặp, rồi đặt nhóm chưa gặp lên trước. */
function orderUnseenFirst(
  pool: readonly LearningItem[],
  seenIds: ReadonlySet<string>,
  random: () => number,
): LearningItem[] {
  const unseen = pool.filter((item) => !seenIds.has(item.id));
  const seen = pool.filter((item) => seenIds.has(item.id));
  return [...shuffleArray(unseen, random), ...shuffleArray(seen, random)];
}

/**
 * Các từ người dùng đã gõ xong: từ có điểm kết thúc không vượt quá số ký tự đã gõ.
 * Từ đang gõ dở không được tính, vì người dùng chưa hoàn thành nó.
 */
export function getCompletedWordIds(content: GeneratedContent, typedLength: number): string[] {
  return content.segments.filter((segment) => segment.end <= typedLength).map((s) => s.item.id);
}

/** Nối dãy từ thành chuỗi mục tiêu và ghi lại vị trí từng từ (phục vụ hiển thị nghĩa từ hiện tại). */
export function composeContent(
  sequence: readonly LearningItem[],
  meta: { mode: TypingMode; topicId: string | null; topicName: string | null },
): GeneratedContent {
  const segments: WordSegment[] = [];
  let text = '';
  for (const item of sequence) {
    if (text.length > 0) text += ' ';
    const start = text.length;
    text += item.word;
    segments.push({ item, start, end: text.length });
  }
  return { ...meta, text, segments };
}
