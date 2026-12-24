/** File Excel thật chỉ vài trăm KB. Chặn sớm để trình duyệt không treo vì chọn nhầm file lớn. */
const MAX_BYTES = 5_000_000;

/**
 * Nội dung bảng tính dạng CSV, để API chỉ phải đọc một kiểu. File Excel lấy trang đầu tiên.
 * `null` khi file quá lớn hoặc không mở được.
 */
export async function readHomesFile(file: File): Promise<string | null> {
  if (file.size > MAX_BYTES) return null;
  if (!/\.xlsx$/i.test(file.name)) return file.text();
  try {
    // Chỉ tải khi có người chọn file Excel.
    const [{ readSheet }, { stringify }] = await Promise.all([
      import('read-excel-file/universal-single-thread'),
      import('csv-stringify/browser/esm/sync'),
    ]);
    return stringify(await readSheet(file));
  } catch {
    return null;
  }
}
