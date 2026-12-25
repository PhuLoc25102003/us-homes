import { expect, it } from 'vitest';
import { fillIn, toReusable } from './starting-text';

const maria = { name: 'Maria Lopez', address: '88 Almaden Ct, San Jose' };
const ann = { name: 'Ann', address: '5 Bay St, Austin' };

it('lưu câu viết cho khách này, dùng lại cho khách khác', () => {
  const saved = toReusable(
    'Hi Maria,\n\n88 Almaden Ct, San Jose is open. - for Maria Lopez ',
    maria,
  );
  expect(saved).toBe('Hi {firstName},\n\n{address} is open. - for {name}');
  expect(fillIn(saved, ann)).toBe('Hi Ann,\n\n5 Bay St, Austin is open. - for Ann');
});

it('không thay một phần của từ khác, và nhận địa chỉ viết tắt', () => {
  expect(toReusable('Annual taxes for 5 Bay St. Thanks Ann!', ann)).toBe(
    'Annual taxes for {address}. Thanks {name}!',
  );
});

it('tên có ký tự đặc biệt hay chữ không phải Latin', () => {
  expect(toReusable('Chào Lộc (VIP), hẹn gặp', { name: 'Lộc (VIP)', address: '' })).toBe(
    'Chào {name}, hẹn gặp',
  );
  expect(fillIn('{name} $& {other}', { name: '$1', address: '' })).toBe('$1 $& {other}');
});
