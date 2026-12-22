// Sinh type cho web từ OpenAPI của API. CI chạy lại rồi `git diff --exit-code`: đổi endpoint mà
// quên cập nhật file sinh ra thì báo đỏ.
// Tự bật bản API đã build trên cổng riêng rồi tắt, nên không cần `npm run dev`. Cần Postgres đang
// chạy. Đặt OPENAPI_URL để dùng một API đang chạy sẵn.
import { execFileSync, spawn } from 'node:child_process';
import { resolve } from 'node:path';

const PORT = '4200';
const START_TIMEOUT_MS = 30_000;

function generate(source) {
  execFileSync('npx', ['openapi-typescript', source, '-o', 'src/lib/api/schema.d.ts'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}

async function waitFor(url, api) {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (api.exitCode !== null) throw new Error(`API dừng với mã ${api.exitCode}`);
    const ready = await fetch(url).then(
      (response) => response.ok,
      () => false,
    );
    if (ready) return;
    await new Promise((done) => setTimeout(done, 300));
  }
  throw new Error(`API không sẵn sàng sau ${START_TIMEOUT_MS / 1000} giây`);
}

if (process.env.OPENAPI_URL) {
  generate(process.env.OPENAPI_URL);
} else {
  const api = spawn(process.execPath, ['dist/main.js'], {
    cwd: resolve(import.meta.dirname, '../../api'),
    env: {
      ...process.env,
      PORT,
      NODE_ENV: 'development',
      LOG_LEVEL: 'error',
      JWT_ACCESS_SECRET: 'contract-only-access-secret-at-least-32-chars',
      JWT_REFRESH_SECRET: 'contract-only-refresh-secret-at-least-32-chars',
    },
    stdio: 'inherit',
  });
  try {
    const source = `http://localhost:${PORT}/api/docs-json`;
    await waitFor(source, api);
    generate(source);
  } finally {
    api.kill();
  }
}
