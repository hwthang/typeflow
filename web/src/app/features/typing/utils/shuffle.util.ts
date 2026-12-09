/**
 * Xáo trộn mảng bằng thuật toán Fisher-Yates.
 *
 * Mục đích: tạo thứ tự ngẫu nhiên, không thiên lệch. Cách làm "sort(() => Math.random() - 0.5)"
 * cho phân phối lệch vì comparator không nhất quán; Fisher-Yates cho mỗi hoán vị xác suất như nhau.
 *
 * Cách hoạt động: duyệt từ phần tử cuối về đầu. Ở mỗi vị trí i, chọn ngẫu nhiên j trong
 * đoạn [0, i] (phần chưa được xáo) rồi hoán đổi i với j. Sau bước này phần tử ở i đã "chốt".
 *
 * Edge case: mảng rỗng hoặc 1 phần tử trả về bản sao như cũ. Mảng gốc không bao giờ bị sửa
 * vì ta làm việc trên bản sao (độ phức tạp thời gian O(n), bộ nhớ O(n)).
 *
 * @param random hàm trả số trong [0, 1); truyền vào để test có thể xác định kết quả.
 */
export function shuffleArray<T>(source: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...source];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
