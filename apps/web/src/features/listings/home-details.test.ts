import type { HomeRoom, ListingDetail } from '@homes/shared';
import { describe, expect, it } from 'vitest';
import { highlightsOf, missingFacts, roomLevels } from './home-details';

const plain = { features: [], renovatedYear: null, roofYear: null, yearBuilt: 1998 };

describe('highlightsOf', () => {
  it('nhà chưa ghi gì thì không bịa ra điểm nổi bật', () => {
    expect(highlightsOf(plain, 2026)).toEqual([]);
    expect(highlightsOf({ ...plain, features: ['refrigerator', 'carpet'] }, 2026)).toEqual([]);
  });

  it('việc sửa gần đây đứng đầu, rồi tới thứ khách hay tìm, tối đa sáu', () => {
    const found = highlightsOf(
      {
        ...plain,
        renovatedYear: 2022,
        roofYear: 2023,
        features: ['fireplace', 'elevator', 'pool', 'garden', 'deck', 'balcony', 'water_view'],
      },
      2026,
    );
    expect(found).toHaveLength(6);
    expect(found.slice(0, 4)).toEqual([
      { kind: 'renovated', year: 2022 },
      { kind: 'roof', year: 2023 },
      { kind: 'feature', feature: 'water_view' },
      { kind: 'feature', feature: 'pool' },
    ]);
  });

  it('sửa đã lâu, hoặc mái có từ lúc xây, thì không tính', () => {
    expect(highlightsOf({ ...plain, renovatedYear: 2010, roofYear: 2015 }, 2026)).toEqual([]);
    expect(highlightsOf({ ...plain, yearBuilt: 2024, roofYear: 2024 }, 2026)).toEqual([]);
  });
});

describe('missingFacts', () => {
  const home = {
    ...plain,
    type: 'single_family',
    garageSpaces: null,
    hoaMonthlyUsd: null,
  } as unknown as ListingDetail;

  it('kể ra thông tin tin đăng chưa ghi', () => {
    expect(missingFacts(home)).toEqual(['roofYear', 'heating', 'cooling', 'parking']);
  });

  it('căn hộ thì hỏi phí HOA, không hỏi mái', () => {
    expect(missingFacts({ ...home, type: 'condo', features: ['forced_air', 'carport'] })).toEqual([
      'cooling',
      'hoa',
    ]);
    expect(missingFacts({ ...home, type: 'condo', hoaMonthlyUsd: 0 })).not.toContain('hoa');
  });

  it('đất trống thì không hỏi gì về nhà', () => {
    expect(missingFacts({ ...home, type: 'land' })).toEqual([]);
  });
});

it('xếp phòng từ tầng trệt lên, tầng hầm sau cùng', () => {
  const at = (level: number): HomeRoom => ({ kind: 'bedroom', level, widthFt: 10, lengthFt: 12 });
  expect(
    roomLevels([at(0), at(2), at(1), at(2)]).map(({ level, rooms }) => [level, rooms.length]),
  ).toEqual([
    [1, 1],
    [2, 2],
    [0, 1],
  ]);
  expect(roomLevels([])).toEqual([]);
});
