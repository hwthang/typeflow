/** Định dạng số giây thành "m:ss", ví dụ 65 → "1:05". Giá trị âm hoặc không hợp lệ coi là 0. */
export function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
