import { shuffleArray } from './shuffle.util';

describe('shuffleArray', () => {
  const source = [1, 2, 3, 4, 5, 6, 7, 8];

  it('returns a valid permutation of the input', () => {
    const result = shuffleArray(source);
    expect(result).toHaveLength(source.length);
    expect([...result].sort((a, b) => a - b)).toEqual(source);
  });

  it('does not modify the original array', () => {
    const copy = [...source];
    shuffleArray(source);
    expect(source).toEqual(copy);
  });

  it('is deterministic for a given random function', () => {
    const makeRandom = () => {
      let seed = 0.3;
      return () => (seed = (seed * 9301 + 0.49297) % 1);
    };
    expect(shuffleArray(source, makeRandom())).toEqual(shuffleArray(source, makeRandom()));
  });

  it('handles empty and single-element arrays', () => {
    expect(shuffleArray([])).toEqual([]);
    expect(shuffleArray(['a'])).toEqual(['a']);
  });

  it('can produce every position for the first element (no obvious bias)', () => {
    const firsts = new Set<number>();
    for (let i = 0; i < 400; i++) firsts.add(shuffleArray([1, 2, 3])[0]);
    expect(firsts.size).toBe(3);
  });
});
