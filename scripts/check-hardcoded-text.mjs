import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Chữ hiển thị phải đi qua i18n (`t('...')`), không viết cứng trong JSX. Kiểm tra phỏng chừng:
 * tìm text nằm giữa hai thẻ trên cùng một dòng (`>Hello<`).
 * `global-error.tsx` được bỏ qua vì chạy khi không có provider i18n.
 */
const SKIP_FILES = ['global-error.tsx'];
const INLINE_TEXT = />\s*([^<>{}\n]*[A-Za-z]{3,}[^<>{}\n]*)\s*<\//;

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (!['node_modules', '.next', 'locales'].includes(entry)) walk(full, files);
    } else if (
      full.endsWith('.tsx') &&
      !/\.(test|spec)\./.test(full) &&
      !SKIP_FILES.some((name) => full.endsWith(name))
    ) {
      files.push(full);
    }
  }
  return files;
}

const root = fileURLToPath(new URL('../apps/web/src', import.meta.url));
const violations = [];

for (const file of walk(root)) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
    const match = INLINE_TEXT.exec(trimmed);
    if (match) {
      violations.push(`${file.replace(root, 'src')}:${index + 1}  ${match[1].trim()}`);
    }
  });
}

if (violations.length > 0) {
  console.error('Hardcoded UI text (use t() from i18n):\n' + violations.join('\n'));
  process.exit(1);
}
console.log('check-hardcoded-text: ok');
