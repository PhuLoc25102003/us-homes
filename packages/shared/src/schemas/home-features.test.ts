import { describe, expect, it } from 'vitest';
import {
  featureListSchema,
  featuresIn,
  HOME_FEATURES,
  homeFeaturesSchema,
  homeRoomSchema,
  knownFeatures,
  listedFeatures,
} from './home-features';

describe('đặc điểm nhà', () => {
  it('tên không trùng giữa các nhóm', () => {
    const all = Object.values(HOME_FEATURES).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it('bỏ mục trùng và xếp theo danh sách gốc', () => {
    expect(homeFeaturesSchema.parse(['pool', 'fireplace', 'pool'])).toEqual(['fireplace', 'pool']);
  });

  it('không nhận mục lạ từ người dùng, nhưng bỏ qua khi đọc từ database', () => {
    expect(homeFeaturesSchema.safeParse(['near_church']).success).toBe(false);
    expect(knownFeatures(['near_church', 'pool'])).toEqual(['pool']);
  });

  it('lấy đúng mục của một nhóm', () => {
    expect(featuresIn(['fireplace', 'pool', 'deck'], 'outdoors')).toEqual(['pool', 'deck']);
  });
});

describe('lọc theo đặc điểm', () => {
  it('cùng lựa chọn thì ra cùng một chuỗi, mục lạ thì từ chối', () => {
    expect(featureListSchema.parse('pool,fireplace,pool')).toBe('fireplace,pool');
    for (const text of ['', 'near_church', 'pool,', 'pool;deck'])
      expect(featureListSchema.safeParse(text).success).toBe(false);
  });

  it('không lọc thì rỗng', () => {
    expect(listedFeatures(undefined)).toEqual([]);
    expect(listedFeatures('ev_charger,pool')).toEqual(['ev_charger', 'pool']);
  });
});

describe('phòng', () => {
  const room = { kind: 'kitchen', level: 1, widthFt: 10.04, lengthFt: 12.36 };

  it('làm tròn cạnh tới một phần mười foot', () => {
    expect(homeRoomSchema.parse(room)).toMatchObject({ widthFt: 10, lengthFt: 12.4 });
  });

  it.each([{ widthFt: 0 }, { lengthFt: 201 }, { level: -1 }, { kind: 'nursery' }])(
    'không nhận %o',
    (wrong) => expect(homeRoomSchema.safeParse({ ...room, ...wrong }).success).toBe(false),
  );
});
