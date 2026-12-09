import {
  ContentError,
  ExampleSentence,
  LearningItem,
  TopicDataset,
} from '../models/learning-content.model';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

/**
 * Đọc danh sách ví dụ. Mục ví dụ sai (thiếu câu tiếng Anh) bị bỏ qua.
 * Vẫn chấp nhận định dạng cũ `example` (một chuỗi) để dữ liệu cũ không bị hỏng.
 */
function readExamples(candidate: Record<string, unknown>): ExampleSentence[] {
  const raw = candidate['examples'];
  if (!Array.isArray(raw)) {
    const legacy = readNonEmptyString(candidate['example']);
    return legacy ? [{ en: legacy }] : [];
  }

  const examples: ExampleSentence[] = [];
  for (const entry of raw as unknown[]) {
    if (!isRecord(entry)) continue;
    const en = readNonEmptyString(entry['en']);
    if (!en) continue;
    const vi = readNonEmptyString(entry['vi']);
    const ipa = readNonEmptyString(entry['ipa']);
    examples.push({ en, ...(vi ? { vi } : {}), ...(ipa ? { ipa } : {}) });
  }
  return examples;
}

/** Kiểm tra file manifest `index.json` và trả về danh sách topic id (đã loại trùng). */
export function validateManifest(raw: unknown): string[] {
  if (!isRecord(raw) || !Array.isArray(raw['topics'])) {
    throw new ContentError('The topic list is missing or has an invalid format.');
  }
  const ids = raw['topics']
    .map((id) => readNonEmptyString(id))
    .filter((id): id is string => id !== null && /^[a-z0-9-]+$/i.test(id));
  const unique = [...new Set(ids)];
  if (unique.length === 0) {
    throw new ContentError('No topics are configured.');
  }
  return unique;
}

/**
 * Validate dữ liệu JSON bên ngoài trước khi dùng (không tin dữ liệu từ file).
 *
 * - Cấu trúc sai, thiếu topicId hoặc không có mục hợp lệ nào: ném ContentError.
 * - Từng mục lỗi (thiếu id/word/meaning) hoặc trùng id bị bỏ qua thay vì làm hỏng cả topic.
 * - Khoảng trắng thừa trong `word` được gộp lại để người dùng không phải gõ nhiều dấu cách.
 *
 * @param label tên dùng trong thông báo lỗi (thường là id đoán từ tên file).
 */
export function validateTopicDataset(raw: unknown, label: string): TopicDataset {
  if (!isRecord(raw)) {
    throw new ContentError(`Topic "${label}" has an invalid format.`);
  }

  const topicId = readNonEmptyString(raw['topicId']);
  if (!topicId) {
    throw new ContentError(`Topic "${label}" is missing its identifier.`);
  }
  if (!Array.isArray(raw['items'])) {
    throw new ContentError(`Topic "${label}" has no vocabulary list.`);
  }

  const items: LearningItem[] = [];
  const seenIds = new Set<string>();

  for (const candidate of raw['items'] as unknown[]) {
    if (!isRecord(candidate)) continue;
    const id = readNonEmptyString(candidate['id']);
    const word = readNonEmptyString(candidate['word']);
    const meaning = readNonEmptyString(candidate['meaning']);
    if (!id || !word || !meaning || seenIds.has(id)) continue;

    seenIds.add(id);
    const partOfSpeech = readNonEmptyString(candidate['partOfSpeech']);
    const ipa = readNonEmptyString(candidate['ipa']);
    const usage = readNonEmptyString(candidate['usage']);
    items.push({
      id,
      word: word.replace(/\s+/g, ' '),
      meaning,
      examples: readExamples(candidate),
      ...(partOfSpeech ? { partOfSpeech } : {}),
      ...(ipa ? { ipa } : {}),
      ...(usage ? { usage } : {}),
    });
  }

  if (items.length === 0) {
    throw new ContentError(`Topic "${label}" has no usable vocabulary.`);
  }

  return {
    topicId,
    topicName: readNonEmptyString(raw['topicName']) ?? topicId,
    description: readNonEmptyString(raw['description']) ?? '',
    items,
  };
}
