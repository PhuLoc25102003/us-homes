import { readFile } from 'node:fs/promises';
import { LISTING_CSV_COLUMNS } from '@homes/shared';
import { describe, expect, it } from 'vitest';
import { readHomesFile } from './read-homes-file';

describe('readHomesFile', () => {
  it('trang đầu của file mẫu có đúng tên cột, không lẫn nhà ví dụ', async () => {
    // Đổi tên cột thì sửa cả `public/files/homes-template.xlsx`.
    const template = await readFile('public/files/homes-template.xlsx');
    const csv = await readHomesFile(new File([new Uint8Array(template)], 'My homes.XLSX'));
    expect(csv).toBe(`${Object.values(LISTING_CSV_COLUMNS).join(',')}\n`);
  });

  it('file CSV giữ nguyên, file Excel hỏng hoặc file quá lớn thì null', async () => {
    expect(await readHomesFile(new File(['a;b'], 'homes.csv'))).toBe('a;b');
    expect(await readHomesFile(new File(['not a zip'], 'homes.xlsx'))).toBeNull();
    expect(await readHomesFile(new File([new Uint8Array(5_000_001)], 'homes.csv'))).toBeNull();
  });
});
