import { TestBed } from '@angular/core/testing';
import { DEFAULT_SETTINGS } from '../../features/typing/models/typing-settings.model';
import { SETTINGS_STORAGE_KEY, StorageService } from './storage.service';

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
    const settings = { theme: 'light', durationSeconds: 120, mode: 'topic', topicId: 'business' } as const;
    service.saveSettings(settings);
    expect(service.loadSettings()).toEqual(settings);
  });

  it('falls back to defaults for invalid JSON', () => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, '{not json');
    expect(service.loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('falls back per field when values are invalid', () => {
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ theme: 'light', durationSeconds: 999, mode: 'nonsense', topicId: '<script>' }),
    );
    expect(service.loadSettings()).toEqual({ ...DEFAULT_SETTINGS, theme: 'light' });
  });

  it('ignores non-object payloads', () => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, '42');
    expect(service.loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
