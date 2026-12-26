import {
  estimateHomeCost,
  SEARCH_FEATURES,
  type HomeCostFacts,
  type HomeFeature,
  type ListingDetail,
} from '@homes/shared';
import { createParser, createSerializer, parseAsArrayOf, parseAsStringLiteral } from 'nuqs/server';

export const MIN_COMPARED = 2;
export const MAX_COMPARED = 4;

const ID = /^\w{1,40}$/;

/** Các nhà đang so sánh, chỉ là id: `?homes=a,b`. Id trùng, sai dạng hoặc quá số tối đa thì bỏ. */
export const compareParser = createParser<string[]>({
  parse: (value) =>
    [...new Set(value.split(','))].filter((id) => ID.test(id)).slice(0, MAX_COMPARED),
  serialize: (ids) => ids.join(','),
  eq: (a, b) => a.join() === b.join(),
}).withDefault([]);

/** `serializeCompared(routes.compareHomes, { homes })`. */
export const serializeCompared = createSerializer({ homes: compareParser });

/** Tiền trả mỗi tháng với khoản vay giả định, cùng số với trang nhà khi khách chưa nhập gì. */
export const monthlyPayment = (home: HomeCostFacts) => estimateHomeCost(home).monthlyUsd;

/** So bằng chữ khách nhìn thấy: hai số làm tròn ra giống nhau thì không in đậm. */
export const isDifferent = (values: (string | null)[]) => new Set(values).size > 1;

/**
 * Đặc điểm người mua hay tìm: `shared` là căn nào cũng có, `some` là chỉ một số căn có. Không căn nào ghi
 * thì không nêu.
 */
export function compareFeatures(homes: Pick<ListingDetail, 'features'>[]) {
  const shared: HomeFeature[] = [];
  const some: HomeFeature[] = [];
  for (const feature of SEARCH_FEATURES) {
    const count = homes.filter(({ features }) => features.includes(feature)).length;
    if (count === homes.length) shared.push(feature);
    else if (count > 0) some.push(feature);
  }
  return { shared, some };
}

type Better = 'low' | 'high';

/** Vị trí các giá trị tốt nhất. Rỗng khi chưa đủ hai số để so, hoặc mọi số bằng nhau. */
export function bestIndexes(values: (number | null)[], better: Better): number[] {
  const known = values.filter((value) => value !== null);
  if (new Set(known).size < 2) return [];
  const best = better === 'low' ? Math.min(...known) : Math.max(...known);
  return values.flatMap((value, index) => (value === best ? [index] : []));
}

/** Điều khách chọn là quan trọng. Chỉ là số liệu của căn nhà, không có gì về khu dân cư. */
export const PRIORITIES = ['cost', 'space', 'rooms', 'newer'] as const;
export type Priority = (typeof PRIORITIES)[number];
export const priorityParser = parseAsArrayOf(parseAsStringLiteral(PRIORITIES)).withDefault([]);

type RankedFacts = HomeCostFacts & Pick<ListingDetail, 'status' | 'sqft' | 'beds' | 'yearBuilt'>;

const MEASURES: Record<Priority, { of: (home: RankedFacts) => number | null; better: Better }> = {
  // Làm tròn như số khách thấy, để hai căn cùng số tiền là bằng nhau.
  cost: { of: (home) => Math.round(monthlyPayment(home)), better: 'low' },
  space: { of: ({ sqft }) => sqft, better: 'high' },
  rooms: { of: ({ beds }) => beds, better: 'high' },
  newer: { of: ({ yearBuilt }) => yearBuilt, better: 'high' },
};

/** Căn được chọn hơn hẳn (`best`), thua căn `other` (`behind`), hoặc không ghi số này (`unknown`). */
export type MatchFact<T> =
  | { kind: 'best' | 'unknown'; priority: Priority }
  | { kind: 'behind'; priority: Priority; other: T };

export type Verdict<T> =
  | { kind: 'ask' | 'noneForSale' }
  | { kind: 'onlyOne'; home: T }
  | { kind: 'tie'; homes: T[] }
  | { kind: 'match'; home: T; facts: MatchFact<T>[] };

/** 0 là kém nhất, 1 là tốt nhất trong nhóm; không ghi số thì 0. */
function scores(values: (number | null)[], better: Better): number[] {
  const known = values.filter((value) => value !== null);
  const [min, max] = [Math.min(...known), Math.max(...known)];
  if (known.length < 2 || min === max) return values.map(() => 0);
  return values.map((value) => {
    if (value === null) return 0;
    const high = (value - min) / (max - min);
    return better === 'high' ? high : 1 - high;
  });
}

const isForSale = ({ status }: RankedFacts) => status === 'active';

/** Những điều so được: ít nhất hai nhà còn bán có ghi số đó. Không đủ số mà vẫn so thì thành "hợp như nhau". */
export function comparablePriorities(homes: RankedFacts[]): Priority[] {
  const forSale = homes.filter(isForSale);
  return PRIORITIES.filter(
    (priority) => forSale.filter((home) => MEASURES[priority].of(home) !== null).length > 1,
  );
}

/**
 * Căn hợp nhất với điều khách chọn, mỗi điều nặng như nhau. Chỉ xét nhà còn bán; điều không đủ số liệu
 * thì bỏ qua.
 */
export function pickMatch<T extends RankedFacts>(homes: T[], wanted: Priority[]): Verdict<T> {
  const forSale = homes.filter(isForSale);
  const comparable = comparablePriorities(homes);
  const chosen = wanted.filter((priority) => comparable.includes(priority));
  const [first, second] = forSale;
  if (!first) return { kind: 'noneForSale' };
  if (!second) return { kind: 'onlyOne', home: first };
  if (chosen.length === 0) return { kind: 'ask' };

  const totals = forSale.map(() => 0);
  for (const priority of chosen) {
    const { of, better } = MEASURES[priority];
    scores(forSale.map(of), better).forEach((score, index) => {
      totals[index] = (totals[index] ?? 0) + score;
    });
  }
  const top = Math.max(...totals);
  // Cộng số thực: chênh cực nhỏ vẫn là bằng nhau.
  const winners = forSale.filter((_, index) => top - (totals[index] ?? 0) < 1e-9);
  const [home] = winners;
  if (!home || winners.length > 1) return { kind: 'tie', homes: winners };

  const inOrder = [...chosen, ...PRIORITIES.filter((priority) => !chosen.includes(priority))];
  const facts = inOrder.flatMap((priority): MatchFact<T>[] => {
    const { of, better } = MEASURES[priority];
    if (of(home) === null) return [{ kind: 'unknown', priority }];
    const best = bestIndexes(forSale.map(of), better).map((index) => forSale[index]);
    if (best.includes(home)) return best.length === 1 ? [{ kind: 'best', priority }] : [];
    const [other] = best;
    return other ? [{ kind: 'behind', priority, other }] : [];
  });
  return { kind: 'match', home, facts };
}
