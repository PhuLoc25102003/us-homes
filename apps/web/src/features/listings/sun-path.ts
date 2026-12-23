/**
 * Độ cao của mặt trời (% từ mép trên) theo vị trí ngang (%): một cung thoải, cao nhất ở giữa.
 * Tính bằng tay thay vì đo DOM để server và trình duyệt vẽ giống nhau.
 */
export function sunHeight(x: number): number {
  const fromCenter = (x - 50) / 50;
  return 57 + 8 * fromCenter * fromCenter;
}
