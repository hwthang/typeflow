import { TestBed } from '@angular/core/testing';
import { PROGRESS_STORAGE_KEY } from '../../../core/services/storage.service';
import { LearningItem } from '../models/learning-content.model';
import { VocabularyProgressService } from './vocabulary-progress.service';

const items = (...ids: string[]): LearningItem[] =>
  ids.map((id) => ({ id, word: id, meaning: 'm', examples: [] }));

describe('VocabularyProgressService', () => {
  let service: VocabularyProgressService;

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(VocabularyProgressService);
  });

  it('accumulates the words practiced in a scope', () => {
    const all = items('a', 'b', 'c', 'd');
    service.markSeen('topic-x', ['a'], all);
    service.markSeen('topic-x', ['b'], all);
    expect([...service.seenIds('topic-x')].sort()).toEqual(['a', 'b']);
    expect(service.countSeen('topic-x', all)).toBe(2);
    expect(service.seenIds('other').size).toBe(0);
  });

  it('starts a new round once every word has been practiced', () => {
    const all = items('a', 'b', 'c');
    service.markSeen('topic-x', ['a', 'b'], all);
    expect(service.countSeen('topic-x', all)).toBe(2);
    service.markSeen('topic-x', ['c'], all);
    expect(service.countSeen('topic-x', all)).toBe(0);
  });

  it('ignores ids that no longer exist in the vocabulary', () => {
    const all = items('a', 'b');
    service.markSeen('topic-x', ['zzz', 'a'], all);
    expect([...service.seenIds('topic-x')]).toEqual(['a']);
  });

  it('resetAll forgets the progress of every scope, also after a reload', () => {
    const all = items('a', 'b', 'c');
    service.markSeen('one', ['a'], all);
    service.markSeen('random', ['b'], all);
    service.resetAll();
    expect(service.seenIds('one').size).toBe(0);
    expect(service.seenIds('random').size).toBe(0);

    TestBed.resetTestingModule();
    expect(TestBed.inject(VocabularyProgressService).seenIds('one').size).toBe(0);
  });

  it('keeps scopes independent', () => {
    service.markSeen('one', ['a'], items('a', 'b'));
    expect(service.seenIds('two').size).toBe(0);
  });

  it('keeps the progress after the app is reloaded', () => {
    service.markSeen('topic-x', ['a'], items('a', 'b'));
    TestBed.resetTestingModule();
    const reloaded = TestBed.inject(VocabularyProgressService);
    expect([...reloaded.seenIds('topic-x')]).toEqual(['a']);
  });

  it('survives corrupted storage', () => {
    localStorage.setItem(PROGRESS_STORAGE_KEY, '{not json');
    TestBed.resetTestingModule();
    const fresh = TestBed.inject(VocabularyProgressService);
    expect(fresh.seenIds('topic-x').size).toBe(0);
  });
});
