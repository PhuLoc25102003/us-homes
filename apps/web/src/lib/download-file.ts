/** Lưu dữ liệu thành file trên máy khách. Chỉ gọi ở trình duyệt. */
export function downloadFile(fileName: string, content: Blob) {
  const url = URL.createObjectURL(content);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Safari đọc file sau khi bấm, thu hồi ngay thì tải hỏng.
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
