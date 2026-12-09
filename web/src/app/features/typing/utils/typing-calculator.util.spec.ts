import {
  countNewKeystrokes,
  calculateAccuracy,
  calculateWordsPerMinute,
  compareCharacters,
  countCharacterStatuses,
} from './typing-calculator.util';

describe('compareCharacters', () => {
  it('classifies pending, correct and incorrect characters', () => {
    expect(compareCharacters('cat', 'cx')).toEqual(['correct', 'incorrect', 'pending']);
  });

  it('is case-insensitive', () => {
    expect(compareCharacters('Hello', 'hELLO')).toEqual(Array(5).fill('correct'));
  });

  it('supports spaces and punctuation', () => {
    expect(compareCharacters('a, b', 'a, b')).toEqual(Array(4).fill('correct'));
    expect(compareCharacters('a b', 'axb')).toEqual(['correct', 'incorrect', 'correct']);
  });
});

describe('countCharacterStatuses', () => {
  it('counts only typed characters as attempted', () => {
    expect(countCharacterStatuses(['correct', 'incorrect', 'pending'])).toEqual({
      correct: 1,
      incorrect: 1,
      attempted: 2,
    });
  });
});

describe('countNewKeystrokes', () => {
  it('counts appended characters as correct or incorrect', () => {
    expect(countNewKeystrokes('hello', 'he', 'hexl')).toEqual({ correct: 1, incorrect: 1 });
  });

  it('does not count anything when characters are deleted', () => {
    expect(countNewKeystrokes('hello', 'hex', 'he')).toEqual({ correct: 0, incorrect: 0 });
    expect(countNewKeystrokes('hello', 'hex', '')).toEqual({ correct: 0, incorrect: 0 });
  });

  it('counts replaced characters as new keystrokes', () => {
    expect(countNewKeystrokes('hello', 'hxy', 'hel')).toEqual({ correct: 2, incorrect: 0 });
  });

  it('is case-insensitive', () => {
    expect(countNewKeystrokes('Hello', '', 'hELLO')).toEqual({ correct: 5, incorrect: 0 });
  });
});

describe('calculateWordsPerMinute', () => {
  it('uses five characters per word', () => {
    expect(calculateWordsPerMinute(150, 60_000)).toBe(30);
    expect(calculateWordsPerMinute(75, 30_000)).toBe(30);
  });

  it('returns 0 instead of Infinity/NaN when no time has elapsed', () => {
    expect(calculateWordsPerMinute(10, 0)).toBe(0);
    expect(calculateWordsPerMinute(0, 0)).toBe(0);
    expect(calculateWordsPerMinute(10, Number.NaN)).toBe(0);
  });
});

describe('calculateAccuracy', () => {
  it('returns the percentage of correct characters', () => {
    expect(calculateAccuracy(90, 100)).toBe(90);
  });

  it('returns 0 when nothing has been typed', () => {
    expect(calculateAccuracy(0, 0)).toBe(0);
  });
});
