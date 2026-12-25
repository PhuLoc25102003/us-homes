import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCALES } from './config';
import en from './locales/en/common.json';

const PLURAL = /_(zero|one|two|few|many|other)$/;
const textsOf = (node: object, prefix = ''): [key: string, text: string][] =>
  Object.entries(node).flatMap(([key, value]: [string, unknown]) =>
    typeof value === 'object' && value !== null
      ? textsOf(value, `${prefix}${key}.`)
      : [[`${prefix}${key}`, String(value)]],
  );
const enTexts = new Map(textsOf(en));
const enKeys = [...enTexts.keys()];
const pluralBases = enKeys
  .filter((key) => key.endsWith('_other'))
  .map((key) => key.slice(0, -'_other'.length));
const variablesOf = (text = '') =>
  [...text.matchAll(/\{\{\s*([^},\s]+)/g)].map((match) => match[1]!).sort();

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

describe.each(LOCALES)('bản dịch %s', (locale) => {
  const texts = new Map(
    textsOf(
      JSON.parse(
        readFileSync(join(import.meta.dirname, `locales/${locale}/common.json`), 'utf8'),
      ) as object,
    ),
  );

  it('có đủ khoá và đủ dạng số nhiều', () => {
    // "many" của tiếng Tây Ban Nha và tiếng Pháp chỉ dùng cho số từ một triệu, web không có chỗ nào hiện.
    const forms = new Intl.PluralRules(locale)
      .resolvedOptions()
      .pluralCategories.filter((form) => !['es', 'fr'].includes(locale) || form !== 'many');
    const plurals = pluralBases.flatMap((base) => forms.map((form) => `${base}_${form}`));
    const others = enKeys.filter((key) => !pluralBases.includes(key.replace(PLURAL, '')));
    const zeros = enKeys.filter((key) => key.endsWith('_zero'));
    const expected = new Set([...plurals, ...others, ...zeros]);
    expect([...texts.keys()].sort()).toEqual([...expected].sort());
  });

  it('giữ nguyên các biến và không có câu trống', () => {
    const wrong = [...texts].filter(([key, text]) => {
      const base = key.replace(PLURAL, '');
      const source = enTexts.get(key) ?? enTexts.get(`${base}_other`);
      const wanted = variablesOf(source);
      const got = variablesOf(text);
      // "Một căn", "hai căn" viết bằng chữ thì không cần số.
      const written = /_(one|two)$/.test(key) && !got.includes('count');
      const needed = written ? wanted.filter((name) => name !== 'count') : wanted;
      return !text.trim() || got.join() !== needed.join();
    });
    expect(wrong).toEqual([]);
  });
});
