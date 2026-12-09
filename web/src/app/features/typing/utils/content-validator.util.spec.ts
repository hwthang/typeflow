import { ContentError } from '../models/learning-content.model';
import { validateManifest, validateTopicDataset } from './content-validator.util';

const validItem = { id: 'x-1', word: 'alpha', meaning: 'Một', example: 'Alpha.' };

describe('validateTopicDataset', () => {
  it('accepts a valid dataset', () => {
    const dataset = validateTopicDataset(
      { topicId: 't', topicName: 'Topic', description: 'd', items: [validItem] },
      't',
    );
    expect(dataset.items).toHaveLength(1);
    expect(dataset.topicName).toBe('Topic');
  });

  it('rejects invalid structures with a ContentError', () => {
    for (const raw of [null, 42, 'text', [], {}, { topicId: 't' }, { topicId: 't', items: [] }]) {
      expect(() => validateTopicDataset(raw, 't')).toThrow(ContentError);
    }
  });

  it('rejects a dataset without a topic identifier', () => {
    expect(() => validateTopicDataset({ items: [validItem] }, 't')).toThrow(ContentError);
  });

  it('skips duplicate ids and malformed items instead of failing', () => {
    const dataset = validateTopicDataset(
      {
        topicId: 't',
        items: [validItem, validItem, { id: 'x-2' }, null, { ...validItem, id: 'x-3', word: ' two   words ' }],
      },
      't',
    );
    expect(dataset.items.map((i) => i.id)).toEqual(['x-1', 'x-3']);
    expect(dataset.items[1].word).toBe('two words');
  });

  it('falls back to the topic id when the name is missing', () => {
    expect(validateTopicDataset({ topicId: 't', items: [validItem] }, 't').topicName).toBe('t');
  });
});

describe('validateTopicDataset examples and extra fields', () => {
  const base = { id: 'x-1', word: 'distance learning', meaning: 'Học từ xa' };

  it('reads ipa, usage and examples with translation and phonetics', () => {
    const [item] = validateTopicDataset(
      {
        topicId: 't',
        items: [
          {
            ...base,
            ipa: '/ˈdɪstəns ˈlɜːnɪŋ/',
            usage: 'danh từ không đếm được',
            examples: [{ en: 'She studied through distance learning.', vi: 'Cô học từ xa.', ipa: '/ʃi/' }],
          },
        ],
      },
      't',
    ).items;
    expect(item.ipa).toBe('/ˈdɪstəns ˈlɜːnɪŋ/');
    expect(item.usage).toBe('danh từ không đếm được');
    expect(item.examples).toEqual([
      { en: 'She studied through distance learning.', vi: 'Cô học từ xa.', ipa: '/ʃi/' },
    ]);
  });

  it('drops examples without an English sentence and defaults to an empty list', () => {
    const [item] = validateTopicDataset(
      { topicId: 't', items: [{ ...base, examples: [{ vi: 'thiếu câu tiếng Anh' }, null, { en: 'Valid.' }] }] },
      't',
    ).items;
    expect(item.examples).toEqual([{ en: 'Valid.' }]);
    expect(validateTopicDataset({ topicId: 't', items: [base] }, 't').items[0].examples).toEqual([]);
  });

  it('still accepts the legacy single "example" string', () => {
    const [item] = validateTopicDataset({ topicId: 't', items: [{ ...base, example: 'Old format.' }] }, 't').items;
    expect(item.examples).toEqual([{ en: 'Old format.' }]);
  });
});

describe('validateManifest', () => {
  it('returns unique, well-formed topic ids', () => {
    expect(validateManifest({ topics: ['a', 'b', 'a', '../evil', 5] })).toEqual(['a', 'b']);
  });

  it('rejects missing or empty manifests', () => {
    expect(() => validateManifest(null)).toThrow(ContentError);
    expect(() => validateManifest({ topics: [] })).toThrow(ContentError);
  });
});
