import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './auth';
import { createLeadSchema } from './lead';
import { bboxSchema, listingSearchSchema } from './listing';

describe('registerSchema', () => {
  it('mật khẩu tối thiểu 12 ký tự, không ép ký tự đặc biệt', () => {
    const base = { email: ' A@Example.com ', displayName: 'Ann' };
    expect(registerSchema.safeParse({ ...base, password: 'short' }).success).toBe(false);
    const ok = registerSchema.safeParse({ ...base, password: 'correct horse battery' });
    expect(ok.success && ok.data.email).toBe('a@example.com');
  });
});

describe('loginSchema', () => {
  it('không áp độ dài tối thiểu cho mật khẩu đã có', () => {
    expect(loginSchema.safeParse({ email: 'a@example.com', password: 'x' }).success).toBe(true);
  });
});

describe('listingSearchSchema', () => {
  it('đặt mặc định, ép số và đổi bang thành chữ hoa', () => {
    const parsed = listingSearchSchema.parse({ state: 'ca', beds: '3', minPrice: '500000' });
    expect(parsed).toMatchObject({
      state: 'CA',
      beds: 3,
      minPrice: 500000,
      status: 'active',
      sort: 'newest',
      limit: 24,
    });
  });

  it('giới hạn limit tối đa 50', () => {
    expect(listingSearchSchema.safeParse({ limit: '500' }).success).toBe(false);
  });
});

describe('bboxSchema', () => {
  it('nhận west,south,east,north hợp lệ và từ chối khung ngược', () => {
    expect(bboxSchema.parse('-122.1,37.2,-121.7,37.5')).toEqual([-122.1, 37.2, -121.7, 37.5]);
    expect(bboxSchema.safeParse('-121.7,37.2,-122.1,37.5').success).toBe(false);
    expect(bboxSchema.safeParse('a,b,c,d').success).toBe(false);
  });
});

describe('createLeadSchema', () => {
  const lead = { listingId: 'l1', name: 'Bo', email: 'bo@example.com' };

  it('chỉ email thì không cần đồng ý gọi', () => {
    expect(createLeadSchema.safeParse(lead).success).toBe(true);
  });

  it('có số điện thoại thì phải kèm đồng ý và nguyên văn câu đồng ý (TCPA)', () => {
    expect(createLeadSchema.safeParse({ ...lead, phone: '(408) 555-0100' }).success).toBe(false);
    const ok = createLeadSchema.safeParse({
      ...lead,
      phone: '(408) 555-0100',
      contactConsent: true,
      consentText: 'I agree to be contacted by call or text.',
    });
    expect(ok.success && ok.data.phone).toBe('+14085550100');
  });
});
