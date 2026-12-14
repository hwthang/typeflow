import { maskTerm } from './mask-term.util';

describe('maskTerm', () => {
  it('hides the whole term, whatever its case or ending', () => {
    expect(maskTerm('State schools receive funding.', 'state school')).toBe(
      '____ receive funding.',
    );
    expect(maskTerm('He skipped two lessons.', 'skip')).toBe('He ____ two lessons.');
    expect(maskTerm('The team carried out a survey.', 'carry out')).toBe('The team ____ a survey.');
  });

  it('hides separated and partly replaced terms', () => {
    expect(maskTerm('He handed it in on Monday.', 'hand in')).toBe('He ____ it ____ on Monday.');
    expect(maskTerm('She knows the syllabus inside out.', 'know something inside out')).toBe(
      'She ____ the syllabus ____.',
    );
    expect(maskTerm('It puts the reading into practice.', 'put theory into practice')).toBe(
      'It puts the reading ____.',
    );
  });

  it('leaves unrelated words alone', () => {
    expect(maskTerm('The city cited the study.', 'cite')).toBe('The city ____ the study.');
  });
});
