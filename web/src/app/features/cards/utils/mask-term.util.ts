export const MASK = '____';

/** Số từ tối đa được chen giữa hai từ của thuật ngữ ("handed it in", "work the problem out"). */
const MAX_GAP = 3;

/** Từ giữ chỗ hoặc mạo từ trong thuật ngữ: không cần tìm và không cần che. */
const IGNORED = new Set(['a', 'an', 'the', 'something', 'someone', 'somebody', 'sth', 'sb']);

/** Dạng bất quy tắc của những từ có trong bộ card. */
const IRREGULAR: Readonly<Record<string, string>> = {
  become: 'became',
  begin: 'began begun',
  blow: 'blew blown',
  bread: 'breads',
  break: 'broke broken',
  breed: 'bred',
  bring: 'brought',
  build: 'built',
  burn: 'burnt',
  buy: 'bought',
  catch: 'caught',
  choose: 'chose chosen',
  come: 'came',
  curriculum: 'curricula',
  die: 'dying',
  draw: 'drew drawn',
  drive: 'drove driven',
  fall: 'fell fallen',
  feed: 'fed',
  feel: 'felt',
  fight: 'fought',
  find: 'found',
  forget: 'forgot forgotten',
  get: 'got gotten',
  give: 'gave given',
  go: 'went gone goes',
  graze: 'overgrazing overgrazed',
  grow: 'grew grown',
  hang: 'hung',
  have: 'had has',
  hide: 'hid hidden',
  hold: 'held',
  invasive: 'non-invasive',
  keep: 'kept',
  knee: 'knees',
  knife: 'knives',
  know: 'knew known',
  lay: 'laid',
  leaf: 'leaves',
  learn: 'learnt',
  leave: 'left',
  lend: 'lent',
  lose: 'lost',
  make: 'made',
  meet: 'met',
  midwife: 'midwives',
  mind: 'minds',
  ought: 'ought',
  override: 'overrode overridden',
  pay: 'paid',
  rise: 'rose risen',
  run: 'ran',
  see: 'saw seen',
  sell: 'sold',
  send: 'sent',
  shine: 'shone',
  shoot: 'shot',
  sink: 'sank sunk',
  sit: 'sat',
  speak: 'spoke spoken',
  spend: 'spent',
  stand: 'stood',
  steal: 'stole stolen',
  strike: 'struck',
  syllabus: 'syllabi',
  take: 'took taken',
  teach: 'taught',
  thesis: 'theses',
  thief: 'thieves',
  think: 'thought',
  throw: 'threw thrown',
  wear: 'wore worn',
  win: 'won',
  write: 'wrote written',
};

/** Các dạng chia thường gặp của một từ tiếng Anh. */
function wordForms(word: string): Set<string> {
  const bases = [word];
  // Thuật ngữ ở số nhiều ("tuition fees") cũng phải che được dạng số ít.
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) bases.push(word.slice(0, -1));
  // Anh – Mỹ: organise/organize.
  if (/is(e|ation)/.test(word)) bases.push(word.replace(/is(e|ation)/, 'iz$1'));
  if (/iz(e|ation)/.test(word)) bases.push(word.replace(/iz(e|ation)/, 'is$1'));

  const forms = new Set<string>(IRREGULAR[word]?.split(' ') ?? []);
  for (const base of bases) {
    const stems = [base];
    // Gấp đôi phụ âm cuối: skip → skipped, enrol → enrolled.
    if (/[aeiou][bdglmnprt]$/.test(base)) stems.push(base + base.at(-1));
    for (const stem of stems) {
      for (const suffix of ['', 's', 'es', 'd', 'ed', 'ing', 'ings', 'er', 'ers', 'or', 'ors']) {
        forms.add(stem + suffix);
      }
    }
    if (base.endsWith('e')) {
      for (const suffix of ['ing', 'or', 'ors']) forms.add(base.slice(0, -1) + suffix);
    }
    if (/(?:fe?)$/.test(base)) forms.add(base.replace(/fe?$/, 'ves'));
    if (/[^aeiou]y$/.test(base)) {
      for (const suffix of ['ies', 'ied', 'ier']) forms.add(base.slice(0, -1) + suffix);
    }
  }
  return forms;
}

interface Token {
  readonly value: string;
  readonly start: number;
  readonly end: number;
}

/** Tìm các từ của thuật ngữ theo đúng thứ tự, cho phép chen vài từ ở giữa. */
function findPhrases(tokens: readonly Token[], words: readonly Set<string>[]): Set<Token> {
  const found = new Set<Token>();
  for (let start = 0; start < tokens.length; start++) {
    if (!words[0].has(tokens[start].value)) continue;
    const match = [tokens[start]];
    let index = start;
    for (const forms of words.slice(1)) {
      const next = tokens
        .slice(index + 1, index + 2 + MAX_GAP)
        .findIndex((token) => forms.has(token.value));
      if (next < 0) break;
      index += next + 1;
      match.push(tokens[index]);
    }
    if (match.length === words.length) match.forEach((token) => found.add(token));
  }
  return found;
}

/**
 * Thay thuật ngữ trong câu bằng "____" để ví dụ không làm lộ đáp án.
 *
 * Trước hết tìm cả cụm (kể cả khi bị tách). Nếu câu không chứa trọn cụm (ví dụ "put theory into
 * practice" viết thành "puts the reading into practice") thì che riêng từng từ đủ dài của thuật ngữ.
 */
export function maskTerm(text: string, term: string): string {
  const words = term
    .toLowerCase()
    .split(/[\s-]+/)
    .filter((word) => word && !IGNORED.has(word))
    .map((word) => ({ word, forms: wordForms(word) }));
  if (words.length === 0) return text;

  const tokens: Token[] = Array.from(text.matchAll(/[\p{L}\p{N}]+/gu), (m) => ({
    value: m[0].toLowerCase(),
    start: m.index,
    end: m.index + m[0].length,
  }));
  let found = findPhrases(
    tokens,
    words.map((entry) => entry.forms),
  );
  if (found.size === 0) {
    const distinctive = words.filter((entry) => entry.word.length >= 4);
    found = new Set(
      tokens.filter((token) => distinctive.some((entry) => entry.forms.has(token.value))),
    );
  }

  let masked = text;
  for (const token of [...found].sort((a, b) => b.start - a.start)) {
    masked = masked.slice(0, token.start) + MASK + masked.slice(token.end);
  }
  // Nhiều từ liền nhau gộp thành một ô trống, không lộ số từ.
  return masked.replace(/____(?:[\s-]+____)+/g, MASK);
}
