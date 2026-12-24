import { expect, it } from 'vitest';
import { createI18n } from './config';

const resources = { from: '{{count}} · {{price}}' };

it('tiếng Ả Rập giữ chiều chữ của địa chỉ và số tiền chèn vào câu', () => {
  const { t } = createI18n('ar', resources);
  expect(t('from', { count: 3, price: '$540,000' })).toBe('3 · \u2068$540,000\u2069');
});

it('ngôn ngữ viết từ trái sang phải giữ nguyên giá trị', () => {
  const { t } = createI18n('vi', resources);
  expect(t('from', { count: 3, price: '$540,000 & <b>' })).toBe('3 · $540,000 & <b>');
});
