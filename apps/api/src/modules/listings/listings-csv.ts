import {
  createListingSchema,
  LISTING_CSV_COLUMNS,
  LISTING_CSV_FIELDS,
  type CreateListingInput,
  type CsvProblem,
  type ListingCsvField,
} from '@homes/shared';
import { parse } from 'csv-parse/sync';
import type { Table } from '../../common/base/table-file';
import type { ListingsRepository } from './listings.repository';

type ExportRow = Awaited<ReturnType<ListingsRepository['forExport']>>[number];

/** `single_family` thành `Single family`. Khi đọc lại thì `toCode` đổi ngược. */
const toWords = (code: string) => {
  const words = code.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const toCode = (words: string) => words.toLowerCase().replace(/[\s-]+/g, '_');

/** Ba cột cuối chỉ để xem, đưa file lên lại thì được bỏ qua. */
export function listingsTable(
  rows: ExportRow[],
  showsInterest: (row: ExportRow) => boolean,
): Table {
  return {
    columns: [...Object.values(LISTING_CSV_COLUMNS), 'Agent', 'Messages', 'Saves'],
    rows: rows.map((row) => [
      ...LISTING_CSV_FIELDS.map((field) =>
        field === 'type' || field === 'status' ? toWords(row[field]) : row[field],
      ),
      row.agent?.displayName,
      ...(showsInterest(row) ? [row._count.leads, row._count.saved] : [null, null]),
    ]),
  };
}

export interface CsvHome {
  /** Số dòng khi mở bằng Excel. */
  row: number;
  address: string;
  /** `null` khi có ô sai. */
  input: Omit<CreateListingInput, 'agentId'> | null;
  problems: CsvProblem[];
}

const NUMBERS: ReadonlySet<ListingCsvField> = new Set([
  'priceUsd',
  'beds',
  'baths',
  'sqft',
  'lotSqft',
  'yearBuilt',
  'hoaMonthlyUsd',
  'propertyTaxYearlyUsd',
  'latitude',
  'longitude',
]);
const REQUIRED: ListingCsvField[] = [
  'addressLine',
  'city',
  'state',
  'postalCode',
  'priceUsd',
  'type',
  'beds',
  'baths',
];

/** Bỏ hoa thường và dấu câu, để `Zip` hay `year built` vẫn khớp. */
const columnKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
const FIELD_OF = new Map(
  LISTING_CSV_FIELDS.map((field) => [columnKey(LISTING_CSV_COLUMNS[field]), field]),
);

function toValue(field: ListingCsvField, raw: string): string | number | undefined {
  // File tải từ web có dấu nháy đứng trước ô bắt đầu bằng `=`, `+`, `-`, `@` (`escape_formulas`).
  const text = raw.trim().replace(/^'(?=[=+\-@])/, '');
  if (text === '') return undefined;
  if (NUMBERS.has(field)) return Number(text.replace(/[$,\s]/g, ''));
  if (field === 'type' || field === 'status') return toCode(text);
  // Excel bỏ số 0 ở đầu ZIP của vùng đông bắc.
  if (field === 'postalCode') {
    return text.replace(/-\d{4}$/, '').replace(/^\d{3,4}$/, (zip) => zip.padStart(5, '0'));
  }
  return text;
}

/**
 * Excel ở một số nước ngăn cột bằng dấu chấm phẩy. Đoán theo dòng tên cột, không nhận mọi dấu cùng lúc:
 * khi đó dấu phẩy trong mô tả sẽ làm lệch cột.
 */
function delimiterOf(csv: string): string {
  const [header = ''] = csv.split(/[\r\n]/, 1);
  const count = (mark: string) => header.split(mark).length;
  return [';', '\t'].find((mark) => count(mark) > count(',')) ?? ',';
}

/** Đọc file thành nhà, dòng sai kèm tên ô sai. `null` khi không đọc được hoặc thiếu cột bắt buộc. */
export function readListingsCsv(csv: string): CsvHome[] | null {
  let records: string[][];
  try {
    // PostgreSQL không nhận ký tự NUL.
    records = parse(csv.replaceAll('\0', ''), {
      bom: true,
      delimiter: delimiterOf(csv),
      relax_column_count: true,
    });
  } catch {
    return null;
  }
  const [header = [], ...body] = records;
  const fields = header.map((name) => FIELD_OF.get(columnKey(name)));
  if (REQUIRED.some((field) => !fields.includes(field))) return null;

  return body.flatMap((cells, index) => {
    if (cells.every((cell) => cell.trim() === '')) return [];
    const values = Object.fromEntries(
      fields.flatMap((field, column) =>
        field ? [[field, toValue(field, cells[column] ?? '')]] : [],
      ),
    );
    const parsed = createListingSchema.safeParse(values);
    const problems = parsed.success ? [] : parsed.error.issues.map(({ path }) => path[0]);
    return [
      {
        row: index + 2,
        address: [values.addressLine, values.city].filter(Boolean).join(', ').slice(0, 200),
        input: parsed.success ? parsed.data : null,
        problems: LISTING_CSV_FIELDS.filter((field) => problems.includes(field)),
      },
    ];
  });
}
