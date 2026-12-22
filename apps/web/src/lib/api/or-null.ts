/**
 * Cho trang công khai gộp nhiều nguồn: lỗi mạng hay lỗi API đều thành `null`, để phần khác của
 * trang vẫn hiện.
 */
export async function orNull<T>(request: Promise<{ data?: T }>): Promise<T | null> {
  try {
    return (await request).data ?? null;
  } catch {
    return null;
  }
}
