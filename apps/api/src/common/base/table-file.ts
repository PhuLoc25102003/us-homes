import { StreamableFile } from '@nestjs/common';
import type { FileFormat } from '@homes/shared';
import { stringify } from 'csv-stringify/sync';

type Cell = string | number | null | undefined;

export interface Table {
  columns: string[];
  rows: Cell[][];
}

export const EXCEL_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const TYPE: Record<FileFormat, string> = {
  csv: 'text/csv; charset=utf-8',
  xlsx: EXCEL_TYPE,
};
/** Tính bằng số ký tự. Cột dài hơn thì chữ bị che, kéo rộng ra là thấy. */
const [MIN_WIDTH, MAX_WIDTH] = [10, 40];

/**
 * Khách tự gõ tên và lời nhắn, nên `escape_formulas` bắt buộc phải bật: ô bắt đầu bằng `=`, `+`, `-`
 * hay `@` sẽ chạy như công thức khi mở bằng Excel. `bom` để Excel đọc đúng chữ có dấu.
 */
const toCsv = ({ columns, rows }: Table) =>
  stringify(rows, {
    header: true,
    columns,
    bom: true,
    escape_formulas: true,
    record_delimiter: 'windows',
  });

/** Chữ trong file Excel luôn là chữ, không chạy như công thức. */
async function toExcel({ columns, rows }: Table): Promise<Buffer> {
  // Kiểu của gói chỉ có bản ESM.
  const { default: writeExcelFile } = await import('write-excel-file/node');
  const widths = columns.map((name, index) => {
    const longest = rows.reduce(
      (max, row) => Math.max(max, String(row[index] ?? '').length),
      name.length,
    );
    return { width: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, longest + 2)) };
  });
  const header = columns.map((value) => ({ value, fontWeight: 'bold' as const }));
  const body = rows.map((row) => row.map((cell) => (cell === '' ? null : (cell ?? null))));
  return writeExcelFile([header, ...body], { stickyRowsCount: 1, columns: widths }).toBuffer();
}

/**
 * CSV cho phần mềm khác đọc. Excel ở nước dùng dấu chấm phẩy (Việt Nam, phần lớn châu Âu) dồn cả dòng
 * CSV vào một cột, nên người dùng tải `xlsx`.
 */
export async function tableFile(
  name: string,
  format: FileFormat,
  table: Table,
): Promise<StreamableFile> {
  const content = format === 'xlsx' ? await toExcel(table) : Buffer.from(toCsv(table));
  return new StreamableFile(content, {
    type: TYPE[format],
    disposition: `attachment; filename="${name}.${format}"`,
  });
}
