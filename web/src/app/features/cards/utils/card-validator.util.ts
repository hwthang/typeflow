import { CardItem, CardTopic, CardTopicRef } from '../models/card.model';

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

export function validateCardIndex(raw: unknown): CardTopicRef[] {
  const topics = (Array.isArray(raw) ? raw : [])
    .map((entry) => ({ id: text(record(entry)['id']), name: text(record(entry)['name']) }))
    .filter((topic) => /^[a-z0-9-]{1,64}$/.test(topic.id) && topic.name);
  if (topics.length === 0) throw new Error('The card index is empty or invalid.');
  return topics;
}

/** Card thiếu id, thuật ngữ hoặc nghĩa bị bỏ qua; các trường phụ thiếu thì để trống. */
export function validateCardTopic(raw: unknown, topicId: string): CardTopic {
  const source = record(raw);
  const ids = new Set<string>();
  const items: CardItem[] = [];

  for (const entry of Array.isArray(source['items']) ? source['items'] : []) {
    const item = record(entry);
    const id = text(item['id']);
    const term = text(item['term']);
    const meaning = text(item['meaning']);
    if (!id || !term || !meaning || ids.has(id)) continue;
    ids.add(id);
    items.push({
      id,
      term,
      meaning,
      ipa: text(item['ipa']),
      partOfSpeech: text(item['partOfSpeech']),
      pattern: text(item['pattern']),
      examples: (Array.isArray(item['examples']) ? item['examples'] : []).map(text).filter(Boolean),
    });
  }

  if (items.length === 0) throw new Error(`Card topic "${topicId}" has no valid cards.`);
  return { topicId, topicName: text(source['topicName']) || topicId, items };
}
