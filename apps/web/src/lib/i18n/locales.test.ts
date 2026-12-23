import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import en from './locales/en/common.json';
import es from './locales/es/common.json';

const PLURAL = /_(zero|one|two|few|many|other)$/;
const keysOf = (node: object, prefix = ''): string[] =>
  Object.entries(node).flatMap(([key, value]: [string, unknown]) =>
    typeof value === 'object' && value !== null
      ? keysOf(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
const enKeys = keysOf(en);

/** Thiếu khoá thì khách thấy nguyên tên khoá trên trang, mà TypeScript không báo. */
it('mọi khoá viết thẳng trong t(…) đều có chữ', () => {
  const known = new Set(enKeys.flatMap((key) => [key, key.replace(PLURAL, '')]));
  const src = join(process.cwd(), 'src');
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file),
  );
  const used = files.flatMap((file) =>
    [...readFileSync(join(src, file), 'utf8').matchAll(/\bt\(\s*'([\w.]+)'/g)].map((match) => ({
      file,
      key: match[1]!,
    })),
  );
  expect(used.length).toBeGreaterThan(100);
  expect(used.filter(({ key }) => !known.has(key))).toEqual([]);
});

it('tiếng Anh và tiếng Tây Ban Nha có cùng các khoá', () => {
  expect(keysOf(es).sort()).toEqual([...enKeys].sort());
});
