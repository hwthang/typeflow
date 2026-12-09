import { CharacterCounts, CharStatus } from '../models/typing-session.model';

/** Quy ước chuẩn: 1 "từ" = 5 ký tự, nên WPM không phụ thuộc độ dài từ thực tế. */
export const CHARACTERS_PER_WORD = 5;

const MS_PER_MINUTE = 60_000;

/** So khớp một ký tự đã gõ với ký tự mục tiêu, không phân biệt hoa thường. */
export function isMatchingCharacter(typed: string, expected: string | undefined): boolean {
  return expected !== undefined && typed.toLowerCase() === expected.toLowerCase();
}

/**
 * So khớp từng ký tự đã gõ với ký tự mục tiêu cùng vị trí.
 *
 * Chạy lại toàn bộ sau mỗi lần input thay đổi (thay vì cập nhật tăng dần) để Backspace và
 * việc sửa lỗi luôn cho kết quả đúng: trạng thái chỉ phụ thuộc vào (target, input) hiện tại.
 *
 * Phiên bản đầu tiên so sánh không phân biệt hoa thường với nội dung tiếng Anh.
 * Ký tự thừa vượt quá độ dài target không tồn tại vì engine đã chặn trước đó.
 */
export function compareCharacters(target: string, input: string): CharStatus[] {
  const statuses: CharStatus[] = new Array<CharStatus>(target.length);
  for (let i = 0; i < target.length; i++) {
    if (i >= input.length) {
      statuses[i] = 'pending';
    } else {
      statuses[i] = isMatchingCharacter(input[i], target[i]) ? 'correct' : 'incorrect';
    }
  }
  return statuses;
}

/** Số lần gõ đúng/sai tích lũy trong cả phiên (không bị xóa khi Backspace). */
export interface KeystrokeCounts {
  readonly correct: number;
  readonly incorrect: number;
}

/**
 * Đếm các ký tự MỚI được gõ khi input đổi từ `previousInput` sang `nextInput`, và chấm đúng/sai
 * ngay tại thời điểm gõ.
 *
 * Mục đích: accuracy phải phản ánh lỗi người dùng đã mắc trong lúc gõ, kể cả khi sau đó
 * sửa lại bằng Backspace. Nếu chỉ nhìn input hiện tại thì xóa chữ sai là "xóa" luôn lỗi.
 *
 * Cách hoạt động: tìm phần đầu chung (common prefix) của hai chuỗi. Mọi ký tự của
 * `nextInput` từ vị trí đó trở đi là ký tự vừa được gõ.
 * - Gõ thêm: prefix chung là cả `previousInput`, ký tự mới là phần được nối thêm.
 * - Backspace: `nextInput` là prefix của `previousInput` nên không có ký tự mới, không tính gì.
 * - Gõ đè lên chữ cũ (ví dụ chọn rồi thay thế): phần bị thay được tính là gõ mới.
 */
export function countNewKeystrokes(
  target: string,
  previousInput: string,
  nextInput: string,
): KeystrokeCounts {
  const comparableLength = Math.min(previousInput.length, nextInput.length);
  let commonPrefix = 0;
  while (commonPrefix < comparableLength && previousInput[commonPrefix] === nextInput[commonPrefix]) {
    commonPrefix++;
  }

  let correct = 0;
  let incorrect = 0;
  for (let i = commonPrefix; i < nextInput.length; i++) {
    if (isMatchingCharacter(nextInput[i], target[i])) correct++;
    else incorrect++;
  }
  return { correct, incorrect };
}

/** Đếm số ký tự đúng/sai từ danh sách trạng thái. `pending` không được tính là đã gõ. */
export function countCharacterStatuses(statuses: readonly CharStatus[]): CharacterCounts {
  let correct = 0;
  let incorrect = 0;
  for (const status of statuses) {
    if (status === 'correct') correct++;
    else if (status === 'incorrect') incorrect++;
  }
  return { correct, incorrect, attempted: correct + incorrect };
}

/**
 * WPM = (ký tự đúng / 5) / số phút đã trôi qua.
 *
 * Dùng thời gian thực tế (elapsed) chứ không phải thời lượng đã chọn, để kết thúc sớm vẫn đúng.
 * Edge case: elapsed <= 0 hoặc không hữu hạn trả về 0, tránh Infinity/NaN lúc mới bắt đầu.
 */
export function calculateWordsPerMinute(correctCharacters: number, elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  const elapsedMinutes = elapsedMs / MS_PER_MINUTE;
  return correctCharacters / CHARACTERS_PER_WORD / elapsedMinutes;
}

/**
 * Accuracy = số lần gõ đúng / tổng số lần gõ × 100, tính trên toàn bộ quá trình gõ.
 * Edge case: chưa gõ ký tự nào (mẫu số 0) trả về 0 thay vì NaN.
 */
export function calculateAccuracy(correctCharacters: number, attemptedCharacters: number): number {
  if (attemptedCharacters <= 0) return 0;
  return (correctCharacters / attemptedCharacters) * 100;
}
