import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Dependency runtime phải khớp danh sách "Gói runtime được phép" trong docs/09-tech-stack.md.
 * Thêm thư viện mà chưa ghi vào tài liệu, hoặc gỡ mà quên xoá dòng, đều báo lỗi.
 */
const read = (path) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8');

const doc = read('docs/09-tech-stack.md');
const problems = [];

for (const workspace of ['apps/web', 'apps/api', 'packages/shared']) {
  const line = doc.split(/\r?\n/).find((text) => text.startsWith(`- **${workspace}:**`));
  if (!line) {
    problems.push(`${workspace}: thiếu dòng "- **${workspace}:**" trong tài liệu`);
    continue;
  }
  const allowed = new Set([...line.matchAll(/`([^`]+)`/g)].map(([, name]) => name));
  const installed = Object.keys(JSON.parse(read(`${workspace}/package.json`)).dependencies ?? {})
    // Gói nội bộ không phải thư viện ngoài.
    .filter((name) => !name.startsWith('@homes/'));

  for (const name of installed) {
    if (!allowed.has(name)) problems.push(`${workspace}: ${name} chưa có trong tài liệu`);
  }
  for (const name of allowed) {
    if (!installed.includes(name)) problems.push(`${workspace}: ${name} không còn được cài`);
  }
}

if (problems.length > 0) {
  console.error(`Dependency lệch với docs/09-tech-stack.md:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('check-tech-stack: ok');
