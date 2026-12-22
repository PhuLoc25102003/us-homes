/** Lưu dữ liệu thành file JSON trên máy khách. Chỉ gọi ở trình duyệt. */
export function downloadJson(fileName: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Safari đọc file sau khi bấm, thu hồi ngay thì tải hỏng.
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
