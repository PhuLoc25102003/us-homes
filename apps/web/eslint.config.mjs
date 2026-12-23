import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import { base } from '@homes/eslint-config';
import { webBoundaries } from '@homes/eslint-config/boundaries';

/** Áp dụng cho cả chuỗi thường lẫn template literal. */
const inStrings = (pattern, message) => [
  { selector: `Literal[value=/${pattern}/]`, message },
  { selector: `TemplateElement[value.raw=/${pattern}/]`, message },
];

const PALETTE =
  'white|black|(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3}';

const designTokens = [
  ...inStrings(
    '(^|[^&\\w])#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\\b',
    'Không viết mã hex. Dùng token trong docs/05-ui-tokens.md.',
  ),
  ...inStrings(
    `\\b(bg|text|border|ring|outline|fill|stroke|from|via|to|divide|decoration|accent)-(${PALETTE})\\b`,
    'Không dùng màu mặc định của Tailwind. Dùng token trong docs/05-ui-tokens.md.',
  ),
  ...inStrings(
    '\\btext-(xs|sm|base|lg|[2-9]?xl)\\b',
    'Không dùng cỡ chữ mặc định của Tailwind. Dùng token trong docs/05-ui-tokens.md.',
  ),
];

const PATH_HELPERS =
  'CallExpression[callee.name=/^(localePath|toPath|alternatesFor|absoluteUrl)$/]';
// `\u002F` là dấu `/`: cú pháp selector không cho viết dấu này trong biểu thức chính quy.
const routesOnly = [
  'Literal[value=/^\\u002F/]',
  'TemplateLiteral[quasis.0.value.raw=/^\\u002F/]',
].map((node) => ({
  selector: `${PATH_HELPERS} > ${node}`,
  message: 'Không viết đường dẫn trực tiếp. Khai báo và dùng `routes` trong lib/routes.ts.',
}));

const noQueryKey = {
  selector: 'Property[key.name="queryKey"]',
  message: 'Component không tự viết queryKey. Khai báo trong features/<tên>/queries.ts.',
};

// Một luật khai báo ở hai khối thì khối sau thay hẳn khối trước, nên phần chung để ở đây.
const reactCompiler = {
  name: 'react',
  importNames: ['useMemo', 'useCallback', 'memo'],
  message: 'React Compiler đã tự ghi nhớ kết quả, không cần viết tay.',
};

const nextLink = {
  name: 'next/link',
  message: 'Dùng AppLink trong components/common/app-link.tsx để có báo hiệu đang chuyển trang.',
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...base,
  webBoundaries,
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { paths: [reactCompiler, nextLink] }],
      'no-restricted-syntax': ['error', ...designTokens, ...routesOnly],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/api/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Gọi API qua client có kiểu trong lib/api.' },
      ],
    },
  },
  {
    // Component chỉ import hook, không gọi client API trực tiếp.
    files: ['src/**/components/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', ...designTokens, ...routesOnly, noQueryKey],
      'no-restricted-imports': [
        'error',
        {
          paths: [reactCompiler, nextLink],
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
  {
    files: ['src/components/common/app-link.tsx'],
    rules: { 'no-restricted-imports': ['error', { paths: [reactCompiler] }] },
  },
  {
    // Test được giả lập client API và viết đường dẫn, key trực tiếp.
    files: ['src/**/*.test.{ts,tsx}'],
    rules: { 'no-restricted-syntax': 'off', 'no-restricted-imports': 'off' },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'src/lib/api/schema.d.ts']),
]);
