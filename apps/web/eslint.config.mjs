import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import { base } from '@homes/eslint-config';
import { webBoundaries } from '@homes/eslint-config/boundaries';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...base,
  webBoundaries,
  {
    // Component chỉ import hook, không gọi `api.ts` trực tiếp.
    files: ['src/**/components/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/api', '**/api/*', '@/features/*/api', '@/lib/api/*'],
              message:
                'Component không gọi API trực tiếp. Dùng hook hoặc queryOptions của feature.',
            },
          ],
        },
      ],
    },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'src/lib/api/schema.d.ts']),
]);
