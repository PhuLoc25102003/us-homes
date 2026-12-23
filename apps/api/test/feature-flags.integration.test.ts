import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { expect, it } from 'vitest';
import { validateEnv, type Env } from '../src/config/env';
import { FeatureFlagsService } from '../src/modules/feature-flags/feature-flags.service';
import { createTestApp } from './support/app';

it('GET /feature-flags: khách xem được, mặc định tắt hết', async () => {
  const app = await createTestApp();
  const response = await request(app.getHttpServer()).get('/api/v1/feature-flags').expect(200);
  expect(response.body).toEqual({ compareHomes: false });
  await app.close();
});

it('chỉ trả cờ dành cho web, không lộ cờ của API', () => {
  const config = new ConfigService<Env, true>({ FEATURE_FLAGS: ['compareHomes', 'mlsImport'] });
  const flags = new FeatureFlagsService(config);
  expect(flags.isOn('mlsImport')).toBe(true);
  expect(flags.forWeb()).toEqual({ compareHomes: true });
});

it('tên cờ lạ thì API không khởi động', () => {
  expect(() =>
    validateEnv({
      DATABASE_URL: 'postgresql://localhost/x',
      AUTH_SECRET: 'x'.repeat(32),
      FEATURE_FLAGS: 'compareHome',
    }),
  ).toThrow(/FEATURE_FLAGS/);
});
