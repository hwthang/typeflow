/** Dấu thanh tiếng Việt ở dạng tổ hợp: huyền, sắc, ngã, hỏi, nặng. */
const TONE_MARKS = /[̣̀́̃̉]/g;

/**
 * Đưa một từ về dạng chuẩn để so sánh.
 *
 * Bộ gõ tiếng Việt có hai kiểu đặt dấu ("khoá" và "khóa") và có thể trả về Unicode dựng sẵn hoặc
 * tổ hợp. Ta tách ký tự (NFD), gỡ dấu thanh khỏi vị trí của nó rồi ghi lại ở cuối từ, nên mọi cách
 * viết trên đều cho cùng một kết quả. Dấu phụ tạo chữ (â, ơ, ư...) vẫn giữ nguyên vị trí.
 */
export function canonicalWord(word: string): string {
  const decomposed = word.toLowerCase().normalize('NFD');
  const tones = decomposed.match(TONE_MARKS)?.join('') ?? '';
  return decomposed.replace(TONE_MARKS, '') + tones;
}

function words(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/** Đúng khi mọi từ khớp, không phân biệt hoa thường, khoảng trắng thừa hay kiểu đặt dấu. */
export function isCorrectAnswer(input: string, target: string): boolean {
  const typed = words(input).map(canonicalWord);
  const expected = words(target).map(canonicalWord);
  return typed.length === expected.length && typed.every((word, i) => word === expected[i]);
}

/** Tách phần chú thích trong ngoặc đơn: phần này chỉ để đọc, không bắt người dùng gõ. */
export function splitNote(text: string): { answer: string; note: string } {
  const note = (text.match(/\([^()]*\)/g) ?? []).join(' ');
  const answer = text
    .replace(/\([^()]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/ ([,;])/g, '$1')
    .trim();
  return answer ? { answer, note } : { answer: text, note: '' };
}

export type AnswerStatus = 'pending' | 'correct' | 'incorrect';

export interface AnswerCharacter {
  readonly value: string;
  readonly status: AnswerStatus;
}

/**
 * Trạng thái từng ký tự của đáp án, so theo từng từ để một lỗi ở từ trước không làm đỏ cả phần sau.
 * Từ đã khớp theo dạng chuẩn thì đúng toàn bộ; ngược lại so từng ký tự tại cùng vị trí.
 */
export function compareAnswer(input: string, target: string): AnswerCharacter[][] {
  const typed = words(input.normalize('NFC'));
  return words(target.normalize('NFC')).map((word, wordIndex) => {
    const attempt = typed[wordIndex] ?? '';
    const whole = canonicalWord(attempt) === canonicalWord(word);
    return Array.from(word, (value, i): AnswerCharacter => {
      if (whole) return { value, status: 'correct' };
      const actual = attempt[i];
      if (actual === undefined) return { value, status: 'pending' };
      return {
        value,
        status: actual.toLowerCase() === value.toLowerCase() ? 'correct' : 'incorrect',
      };
    });
  });
}
