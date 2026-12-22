import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PlopTypes } from '@turbo/gen';

const KEBAB_CASE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const isKebabCase = (value: string) =>
  KEBAB_CASE.test(value) || 'Dùng kebab-case, ví dụ saved-searches';

const prompts = [
  { type: 'input', name: 'name', message: 'Tên số nhiều (saved-searches):', validate: isKebabCase },
  { type: 'input', name: 'item', message: 'Tên số ít (saved-search):', validate: isKebabCase },
];

const EMPTY_TEXT = {
  en: { emptyTitle: 'Nothing here yet', emptyHint: 'Items you add will show up here.' },
  es: { emptyTitle: 'Aún no hay nada', emptyHint: 'Lo que agregues aparecerá aquí.' },
};

/**
 * Sinh khung theo đúng cấu trúc của dự án: `npx turbo gen module` cho API, `npx turbo gen feature`
 * cho web. Mẫu nằm ở `templates/`; đổi quy ước thì sửa mẫu cùng lúc.
 */
export default function generator(plop: PlopTypes.NodePlopAPI): void {
  const root = (path: string) => resolve(plop.getDestBasePath(), path);

  const format: PlopTypes.CustomActionFunction = (_answers, config) => {
    const paths = (config as unknown as { paths: string[] }).paths.map((path) =>
      root(plop.renderString(path, _answers)),
    );
    execFileSync(process.execPath, [
      root('node_modules/prettier/bin/prettier.cjs'),
      '--write',
      ...paths,
    ]);
    return 'đã format';
  };

  const addTranslations: PlopTypes.CustomActionFunction = (answers) => {
    const key = plop.renderString('{{camelCase name}}', answers);
    for (const [locale, text] of Object.entries(EMPTY_TEXT)) {
      const path = root(`apps/web/src/lib/i18n/locales/${locale}/common.json`);
      const messages = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
      if (key in messages) throw new Error(`Key "${key}" đã có trong bản dịch ${locale}`);
      writeFileSync(path, `${JSON.stringify({ ...messages, [key]: text }, null, 2)}\n`);
    }
    return `đã thêm key ${key} vào en và es`;
  };

  const API = 'apps/api/src/modules/{{name}}';
  const SCHEMA = 'packages/shared/src/schemas/{{item}}.ts';
  const TEST = 'apps/api/test/{{name}}.integration.test.ts';
  const APP_MODULE = 'apps/api/src/app.module.ts';
  const add = (path: string, templateFile: string) => ({
    type: 'add',
    path: `{{turbo.paths.root}}/${path}`,
    templateFile: `templates/${templateFile}`,
  });
  const insert = (path: string, pattern: RegExp, template: string) => ({
    type: 'modify',
    path: `{{turbo.paths.root}}/${path}`,
    pattern,
    template,
  });

  plop.setGenerator('module', {
    description: 'Module API: schema, controller, service, repository, integration test',
    prompts,
    actions: [
      add(SCHEMA, 'module/schema.ts.hbs'),
      ...['module', 'controller', 'service', 'repository'].map((layer) =>
        add(`${API}/{{name}}.${layer}.ts`, `module/${layer}.ts.hbs`),
      ),
      add(TEST, 'module/integration-test.ts.hbs'),
      insert(
        'packages/shared/src/index.ts',
        /(export \* from '\.\/lib\/jsonld';)/,
        "export * from './schemas/{{item}}';\n$1",
      ),
      insert(
        APP_MODULE,
        /(import \{ UsersModule \})/,
        "import { {{pascalCase name}}Module } from './modules/{{name}}/{{name}}.module';\n$1",
      ),
      insert(APP_MODULE, /( {4}HealthModule,)/, '    {{pascalCase name}}Module,\n$1'),
      { type: 'format', paths: [SCHEMA, API, TEST, APP_MODULE] },
      () =>
        'Tiếp theo: bảng Prisma (skill db-migration), sửa các chỗ TODO, rồi npm run api:contract',
    ] as PlopTypes.ActionType[],
  });

  const FEATURE = 'apps/web/src/features/{{name}}';
  plop.setGenerator('feature', {
    description: 'Tính năng web: queries, hooks, danh sách đủ 4 trạng thái, key i18n',
    prompts,
    actions: [
      add(`${FEATURE}/queries.ts`, 'feature/queries.ts.hbs'),
      add(`${FEATURE}/hooks.ts`, 'feature/hooks.ts.hbs'),
      add(`${FEATURE}/components/{{item}}-list.tsx`, 'feature/list.tsx.hbs'),
      { type: 'translations' },
      { type: 'format', paths: [FEATURE] },
      () => 'Endpoint /api/v1/<tên> phải có trước: turbo gen module, rồi npm run api:contract',
    ] as PlopTypes.ActionType[],
  });

  plop.setActionType('format', format);
  plop.setActionType('translations', addTranslations);
}
