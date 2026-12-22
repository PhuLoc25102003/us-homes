import { init } from '@sentry/nestjs';
import { config as loadEnvFile } from 'dotenv';
import { validateEnv } from './config/env';
import { buildSentryOptions } from './config/sentry';

// `main.ts` import file này đầu tiên: SDK phải chạy trước khi Fastify, Pino và Prisma được nạp.
loadEnvFile({ quiet: true });
const env = validateEnv(process.env);
if (env.SENTRY_DSN) init(buildSentryOptions(env));
