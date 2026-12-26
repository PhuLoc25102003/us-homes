// Chạy API thật cho E2E trên database riêng `homes_e2e`.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const apiDir = resolve(import.meta.dirname, '../../api');
// Cùng máy chủ Postgres với môi trường dev. Biến đã đặt sẵn (CI) được ưu tiên hơn file này.
const envFile = resolve(apiDir, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const port = process.env.E2E_API_PORT ?? '4100';
const base = process.env.DATABASE_URL ?? 'postgresql://homes:homes@localhost:5432/homes';
const url = new URL(base);
// Đặt tên khác để chạy trên database trống, như CI, mà không phải xoá dữ liệu của các lần chạy trước.
url.pathname = `/${process.env.E2E_DATABASE ?? 'homes_e2e'}`;
const env = {
  ...process.env,
  PORT: port,
  DATABASE_URL: url.toString(),
  DIRECT_URL: '',
  AUTH_SECRET: 'e2e-only-auth-secret-at-least-32-chars',
  // Test của API kiểm tra việc bắt buộc; ở đây tài khoản agent demo dùng chung cho nhiều ca.
  STAFF_MFA_REQUIRED: 'false',
  CORS_ORIGINS: process.env.E2E_WEB_ORIGIN ?? 'http://localhost:3100',
  WEB_REVALIDATE_URL: process.env.E2E_REVALIDATE_URL ?? '',
  REVALIDATE_SECRET: process.env.E2E_REVALIDATE_SECRET ?? '',
  // Test không ra mạng: địa chỉ mới luôn phải nhập toạ độ tay.
  GEOCODER_URL: '',
  BOUNDARY_URL: '',
  // Mail đi vào Mailpit, test đọc link ở đó.
  SMTP_URL: 'smtp://localhost:1025',
  MAIL_FROM: 'Homes <no-reply@localhost>',
  // Đủ để hiện nút nhận email báo nhà mới. Việc gửi do test của API kiểm tra.
  MAIL_POSTAL_ADDRESS: 'Demo Realty, 1 Demo Street, Austin, TX 78701',
  // Cả bộ test chung một IP và vài tài khoản. Giới hạn thật do test của API kiểm tra.
  RATE_LIMIT_REGISTER_PER_MINUTE: '1000',
  RATE_LIMIT_LOGIN_PER_MINUTE: '1000',
  RATE_LIMIT_USER_PER_MINUTE: '1000',
  RATE_LIMIT_GUEST_PER_MINUTE: '10000',
  // Đủ để hiện nút Google, Apple; test không bấm sang trang của họ.
  GOOGLE_CLIENT_ID: 'e2e',
  GOOGLE_CLIENT_SECRET: 'e2e',
  APPLE_CLIENT_ID: 'e2e',
  APPLE_TEAM_ID: 'e2e',
  APPLE_KEY_ID: 'e2e',
  APPLE_PRIVATE_KEY: 'e2e',
  // Ảnh tải lên trong test nằm riêng, đã gitignore.
  API_PUBLIC_URL: `http://localhost:${port}`,
  STORAGE_BUCKET: '',
  STORAGE_LOCAL_DIR: resolve(import.meta.dirname, '../test-uploads'),
  FEATURE_FLAGS: 'compareHomes',
  NODE_ENV: 'production',
};
const run = (cmd, args) =>
  new Promise((done, fail) =>
    spawn(cmd, args, { cwd: apiDir, env, stdio: 'inherit', shell: true }).on('exit', (code) =>
      code === 0 ? done() : fail(new Error(`${cmd} ${args.join(' ')} -> ${code}`)),
    ),
  );

const { Client } = createRequire(resolve(apiDir, 'package.json'))('pg');

async function ensureDatabase() {
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = 'homes_e2e'");
  if (!existing.rowCount) await client.query('CREATE DATABASE homes_e2e');
  await client.end();
}

/** Ca hỏng giữa chừng để lại nhà vừa tạo, làm sai số nhà mà các ca khác đếm. */
async function removeLeftovers() {
  const client = new Client({ connectionString: url.toString() });
  await client.connect();
  await client.query(
    `UPDATE "Listing" SET "deletedAt" = now() WHERE source = 'manual' AND "deletedAt" IS NULL`,
  );
  await client.end();
}

await ensureDatabase();
await run('npx', ['prisma', 'migrate', 'deploy']);
await removeLeftovers();
await run('npx', ['prisma', 'db', 'seed']);
spawn(process.execPath, ['dist/main.js'], { cwd: apiDir, env, stdio: 'inherit' });
