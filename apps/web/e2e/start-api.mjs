// Chạy API thật cho E2E trên database riêng `homes_e2e`.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const port = process.env.E2E_API_PORT ?? '4100';
const base = process.env.DATABASE_URL ?? 'postgresql://homes:homes@localhost:5432/homes';
const url = new URL(base);
url.pathname = '/homes_e2e';
const apiDir = resolve(import.meta.dirname, '../../api');
const env = {
  ...process.env,
  PORT: port,
  DATABASE_URL: url.toString(),
  JWT_ACCESS_SECRET: 'e2e-only-access-secret-at-least-32-chars',
  JWT_REFRESH_SECRET: 'e2e-only-refresh-secret-at-least-32-chars',
  CORS_ORIGINS: process.env.E2E_WEB_ORIGIN ?? 'http://localhost:3100',
  NODE_ENV: 'production',
};
const run = (cmd, args) =>
  new Promise((done, fail) =>
    spawn(cmd, args, { cwd: apiDir, env, stdio: 'inherit', shell: true }).on('exit', (code) =>
      code === 0 ? done() : fail(new Error(`${cmd} ${args.join(' ')} -> ${code}`)),
    ),
  );

await run('node', [
  '-e',
  `
  const { Client } = require('pg');
  (async () => {
    const admin = new URL(process.env.DATABASE_URL); admin.pathname = '/postgres';
    const c = new Client({ connectionString: admin.toString() }); await c.connect();
    const r = await c.query("SELECT 1 FROM pg_database WHERE datname='homes_e2e'");
    if (!r.rowCount) await c.query('CREATE DATABASE homes_e2e');
    await c.end();
  })();
`,
]);
await run('npx', ['prisma', 'migrate', 'deploy']);
await run('npx', ['prisma', 'db', 'seed']);
spawn('node', ['dist/main.js'], { cwd: apiDir, env, stdio: 'inherit' });
