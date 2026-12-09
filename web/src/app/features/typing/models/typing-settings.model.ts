export type TypingMode = 'random' | 'topic';
export type ThemeName = 'dark' | 'light';

export interface DurationOption {
  readonly label: string;
  readonly seconds: number;
}

/** Các mức thời gian được hỗ trợ: từ 30 giây đến tối đa 5 phút. */
export const DURATION_OPTIONS: readonly DurationOption[] = [
  { label: '30s', seconds: 30 },
  { label: '1m', seconds: 60 },
  { label: '2m', seconds: 120 },
  { label: '3m', seconds: 180 },
  { label: '5m', seconds: 300 },
];

export interface TypingSettings {
  readonly theme: ThemeName;
  readonly durationSeconds: number;
  readonly mode: TypingMode;
  /** Topic được chọn lần cuối (chỉ dùng ở Topic Mode). */
  readonly topicId: string | null;
}

export const DEFAULT_SETTINGS: TypingSettings = {
  theme: 'dark',
  durationSeconds: 30,
  mode: 'random',
  topicId: null,
};
