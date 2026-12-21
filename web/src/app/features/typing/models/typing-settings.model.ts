import { CardMode } from '../../cards/models/card.model';

export type TypingMode = 'random' | 'topic';
/** Chế độ của ứng dụng: hai chế độ gõ tính giờ và chế độ card. */
export type AppMode = TypingMode | 'cards';
export type ThemeName = 'dark' | 'light';

export interface DurationOption {
  readonly label: string;
  /** Số giây; `UNLIMITED_DURATION` (0) nghĩa là không giới hạn thời gian. */
  readonly seconds: number;
  /** Nhãn cho trình đọc màn hình (nhãn hiển thị "∞" không tự đọc được). */
  readonly ariaLabel: string;
}

/** Giá trị đặc biệt: luyện tập không đếm ngược, người dùng tự kết thúc. */
export const UNLIMITED_DURATION = 0;

/** Các mức thời gian được hỗ trợ: từ 30 giây đến 5 phút, hoặc không giới hạn. */
export const DURATION_OPTIONS: readonly DurationOption[] = [
  { label: '30s', seconds: 30, ariaLabel: '30 seconds' },
  { label: '1m', seconds: 60, ariaLabel: '60 seconds' },
  { label: '2m', seconds: 120, ariaLabel: '120 seconds' },
  { label: '3m', seconds: 180, ariaLabel: '180 seconds' },
  { label: '5m', seconds: 300, ariaLabel: '300 seconds' },
  { label: '∞', seconds: UNLIMITED_DURATION, ariaLabel: 'Unlimited time' },
];

export interface TypingSettings {
  readonly theme: ThemeName;
  readonly durationSeconds: number;
  readonly mode: AppMode;
  /** Chủ đề card được chọn lần cuối. */
  readonly cardTopicId: string | null;
  /** Cách chơi card được chọn lần cuối. */
  readonly cardMode: CardMode;
  /** Topic được chọn lần cuối (chỉ dùng ở Topic Mode). */
  readonly topicId: string | null;
  /** Hiện WPM và accuracy trong lúc gõ (thời gian luôn hiển thị). */
  readonly showStats: boolean;
}

export const DEFAULT_SETTINGS: TypingSettings = {
  theme: 'dark',
  durationSeconds: 30,
  mode: 'random',
  topicId: null,
  cardTopicId: null,
  cardMode: 'mixed',
  showStats: true,
};
