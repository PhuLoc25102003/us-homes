import { resolve } from 'node:path';
import { config as loadEnvFile } from 'dotenv';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';
import { toTestDatabaseUrl } from './test/support/database-url.mjs';

// Đường dẫn tuyệt đối để công cụ chạy từ gốc repo (knip) cũng đọc được.
loadEnvFile({ path: resolve(import.meta.dirname, '.env'), quiet: true });

export default defineConfig({
  // SWC sinh metadata của decorator mà NestJS cần để inject dependency.
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: ['test/support/global-setup.ts'],
    // Các file integration dùng chung một database.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: toTestDatabaseUrl(process.env.DATABASE_URL),
      AUTH_SECRET: 'test-only-auth-secret-at-least-32-chars',
      STAFF_MFA_REQUIRED: 'true',
      MAIL_POSTAL_ADDRESS: 'Test Realty, 1 Test Street, Austin, TX 78701',
      GOOGLE_CLIENT_ID: 'test-google-client-id',
      JOBS_SECRET: 'test-only-jobs-secret-at-least-32-characters',
    },
  },
});
