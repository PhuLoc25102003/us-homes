// Sinh type cho web từ OpenAPI của API đang chạy. CI chạy lại rồi `git diff --exit-code`:
// đổi endpoint mà quên cập nhật file sinh ra thì báo đỏ.
import { execFileSync } from 'node:child_process';

const source = process.env.OPENAPI_URL ?? 'http://localhost:4000/api/docs-json';
execFileSync('npx', ['openapi-typescript', source, '-o', 'src/lib/api/schema.d.ts'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
