import { TestBed } from '@angular/core/testing';
import { DEFAULT_SETTINGS } from '../../features/typing/models/typing-settings.model';
import { PROGRESS_STORAGE_KEY, SETTINGS_STORAGE_KEY, StorageService } from './storage.service';

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(StorageService);
  });

  it('returns defaults when nothing is stored', () => {
    expect(service.loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips valid settings', () => {
    const settings = {
      theme: 'light',
      durationSeconds: 120,
      mode: 'topic',
      topicId: 'business',
      cardTopicId: null,
      cardMode: 'mixed',
      showStats: false,
    } as const;
    service.saveSettings(settings);
    expect(service.loadSettings()).toEqual(settings);
  });

  it('keeps the unlimited duration (0) instead of treating it as invalid', () => {
    const settings = {
      theme: 'dark',
      durationSeconds: 0,
      mode: 'random',
      topicId: null,
      cardTopicId: null,
      cardMode: 'mixed',
      showStats: true,
    } as const;
    service.saveSettings(settings);
    expect(service.loadSettings().durationSeconds).toBe(0);
  });

  it('shows the statistics by default and rejects non-boolean values', () => {
    expect(service.loadSettings().showStats).toBe(true);
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ showStats: 'no' }));
    expect(service.loadSettings().showStats).toBe(true);
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ showStats: false }));
    expect(service.loadSettings().showStats).toBe(false);
  });

  it('returns empty progress when nothing valid is stored', () => {
    expect(service.loadProgress()).toEqual({});
    localStorage.setItem(PROGRESS_STORAGE_KEY, '{oops');
    expect(service.loadProgress()).toEqual({});
    localStorage.setItem(PROGRESS_STORAGE_KEY, '[1,2]');
    expect(service.loadProgress()).toEqual({});
  });

  it('round-trips progress and drops malformed entries', () => {
    localStorage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({ 'topic-a': ['a-1', 2, '', 'a-2'], 'bad scope!': ['x'], other: 'nope' }),
    );
    expect(service.loadProgress()).toEqual({ 'topic-a': ['a-1', 'a-2'] });
    service.saveProgress({ random: ['r-1'] });
    expect(service.loadProgress()).toEqual({ random: ['r-1'] });
  });

  it('falls back to defaults for invalid JSON', () => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, '{not json');
    expect(service.loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('falls back per field when values are invalid', () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        theme: 'light',
        durationSeconds: 999,
        mode: 'nonsense',
        topicId: '<script>',
      }),
    );
    expect(service.loadSettings()).toEqual({ ...DEFAULT_SETTINGS, theme: 'light' });
  });

  it('ignores non-object payloads', () => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, '42');
    expect(service.loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
