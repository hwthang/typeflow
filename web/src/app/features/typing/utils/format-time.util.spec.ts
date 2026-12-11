import { formatElapsed } from './format-time.util';

describe('formatElapsed', () => {
  it('formats seconds as m:ss', () => {
    expect(formatElapsed(0)).toBe('0:00');
    expect(formatElapsed(5)).toBe('0:05');
    expect(formatElapsed(65)).toBe('1:05');
    expect(formatElapsed(3_725)).toBe('62:05');
  });

  it('treats negative and invalid values as zero and ignores fractions', () => {
    expect(formatElapsed(-4)).toBe('0:00');
    expect(formatElapsed(Number.NaN)).toBe('0:00');
    expect(formatElapsed(59.9)).toBe('0:59');
  });
});
