import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { expect, it } from 'vitest';
import { textsFor } from './config';
import en from './locales/en/common.json';

const SRC = join(process.cwd(), 'src');
const APP = join(SRC, 'app');
const IMPORTS =
  /(?:^|\n)(?:import|export)\s+(?!type\b)(?:[^'";]*?\bfrom\s+)?'([^']+)'|\bimport\('([^']+)'\)/g;

/** File trong `src` mà một câu import trỏ tới, `undefined` khi là thư viện hay không phải code. */
function fileOf(from: string, path: string): string | undefined {
  const base = path.startsWith('@/')
    ? join(SRC, path.slice(2))
    : path.startsWith('.')
      ? resolve(dirname(from), path)
      : undefined;
  return base && [`${base}.tsx`, `${base}.ts`, join(base, 'index.ts')].find((f) => existsSync(f));
}

const files = new Map<string, { text: string; isClient: boolean; imports: string[] }>();
function read(path: string) {
  const known = files.get(path);
  if (known) return known;
  const text = readFileSync(path, 'utf8');
  const imports = [...text.matchAll(IMPORTS)].flatMap(
    ([, still, lazy]) => fileOf(path, (still ?? lazy)!) ?? [],
  );
  const file = { text, isClient: text.startsWith("'use client'"), imports };
  files.set(path, file);
  return file;
}

/** Mọi file chạy ở trình duyệt khi mở những trang này, kể cả phần tải sau. */
function clientFilesOf(entries: string[]): string[] {
  const seen = new Set<string>();
  const found = new Set<string>();
  const visit = (path: string, isInClient: boolean) => {
    const { isClient, imports } = read(path);
    const isHere = isInClient || isClient;
    if (seen.has(`${path}${isHere}`)) return;
    seen.add(`${path}${isHere}`);
    if (isHere) found.add(path);
    imports.forEach((next) => visit(next, isHere));
  };
  entries.forEach((entry) => visit(entry, false));
  return [...found];
}

const hasAllTexts = (path: string) => existsSync(path) && read(path).text.includes('<AllTexts ');
/** Trang tự bọc `AllTexts`, hoặc nằm trong layout đã bọc. */
function isWrapped(entry: string): boolean {
  if (hasAllTexts(entry)) return true;
  for (let folder = dirname(entry); folder !== APP; folder = dirname(folder)) {
    if (hasAllTexts(join(folder, 'layout.tsx'))) return true;
  }
  return false;
}

/** Thiếu nhóm thì khách thấy nguyên tên khoá, như "manage.save", mà TypeScript không báo. */
it('trang công khai chỉ dùng những nhóm chữ được gửi kèm', () => {
  const entries = readdirSync(APP, { recursive: true, encoding: 'utf8' })
    .filter((file) => /(^|[\\/])(page|layout|template|loading|error|not-found)\.tsx$/.test(file))
    .map((file) => join(APP, file));
  const open = entries.filter((entry) => !isWrapped(entry));
  expect(open.length).toBeGreaterThan(8);
  expect(open.length).toBeLessThan(entries.length);

  const withheld = new Set(Object.keys(textsFor(false, en)));
  const missing = clientFilesOf(open).flatMap((path) =>
    [...read(path).text.matchAll(/['`]([a-zA-Z]+)\.(?=[a-zA-Z$])/g)]
      .map((match) => match[1]!)
      .filter((group) => withheld.has(group))
      .map((group) => `${path.slice(SRC.length + 1).replaceAll('\\', '/')}: ${group}`),
  );
  expect([...new Set(missing)]).toEqual([]);
});

it('hai phần ghép lại đủ bản dịch, mỗi nhóm chỉ nằm ở một phần', () => {
  const [open, rest] = [textsFor(true, en), textsFor(false, en)];
  expect({ ...open, ...rest }).toEqual(en);
  expect(Object.keys(open).filter((group) => group in rest)).toEqual([]);
});
