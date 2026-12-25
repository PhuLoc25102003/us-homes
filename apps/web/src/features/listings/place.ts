const STATES: Record<string, string> = {
  AL: 'Alabama',
  AK: 'Alaska',
  AZ: 'Arizona',
  AR: 'Arkansas',
  CA: 'California',
  CO: 'Colorado',
  CT: 'Connecticut',
  DE: 'Delaware',
  DC: 'District of Columbia',
  FL: 'Florida',
  GA: 'Georgia',
  HI: 'Hawaii',
  ID: 'Idaho',
  IL: 'Illinois',
  IN: 'Indiana',
  IA: 'Iowa',
  KS: 'Kansas',
  KY: 'Kentucky',
  LA: 'Louisiana',
  ME: 'Maine',
  MD: 'Maryland',
  MA: 'Massachusetts',
  MI: 'Michigan',
  MN: 'Minnesota',
  MS: 'Mississippi',
  MO: 'Missouri',
  MT: 'Montana',
  NE: 'Nebraska',
  NV: 'Nevada',
  NH: 'New Hampshire',
  NJ: 'New Jersey',
  NM: 'New Mexico',
  NY: 'New York',
  NC: 'North Carolina',
  ND: 'North Dakota',
  OH: 'Ohio',
  OK: 'Oklahoma',
  OR: 'Oregon',
  PA: 'Pennsylvania',
  RI: 'Rhode Island',
  SC: 'South Carolina',
  SD: 'South Dakota',
  TN: 'Tennessee',
  TX: 'Texas',
  UT: 'Utah',
  VT: 'Vermont',
  VA: 'Virginia',
  WA: 'Washington',
  WV: 'West Virginia',
  WI: 'Wisconsin',
  WY: 'Wyoming',
};

/** Nơi cần tìm: ZIP, hoặc thành phố và bang (có thể thiếu một). */
export interface Place {
  city: string | null;
  state: string | null;
  zip: string | null;
}

export const NOWHERE: Place = { city: null, state: null, zip: null };

function toStateCode(text: string): string | null {
  const code = text.toUpperCase();
  if (code in STATES) return code;
  const name = text.toLowerCase();
  return Object.keys(STATES).find((key) => STATES[key]?.toLowerCase() === name) ?? null;
}

/**
 * Hiểu chữ khách gõ: `95125`, `TX`, `Texas`, `Austin, TX`, `Austin TX`, `Austin`. "New York" và
 * "Washington" vừa là thành phố vừa là bang: hiểu là thành phố, muốn cả bang thì gõ mã.
 */
export function parsePlace(text: string): Place {
  const value = text.trim().replace(/\s+/g, ' ');
  if (!value) return NOWHERE;
  const zip = /(?:^|\s)(\d{5})(?:-\d{4})?$/.exec(value)?.[1];
  if (zip) return { ...NOWHERE, zip };
  const [, city, state] =
    /^(.+?)(?:\s*,\s*|\s+)([A-Za-z]{2}|(?<=,\s*)[A-Za-z ]+)$/.exec(value) ?? [];
  const code = state ? toStateCode(state) : null;
  if (city && code) return { ...NOWHERE, city, state: code };
  if (!['new york', 'washington'].includes(value.toLowerCase())) {
    const only = toStateCode(value);
    if (only) return { ...NOWHERE, state: only };
  }
  return { ...NOWHERE, city: value };
}

export const stateName = (code: string) => STATES[code] ?? code;

/** Chữ hiện lại cho khách. Rỗng khi tìm mọi nơi. */
export function formatPlace({ city, state, zip }: Place): string {
  if (zip) return zip;
  if (city) return state ? `${city}, ${state}` : city;
  return state ? stateName(state) : '';
}

/** Nơi đang có nhà bán mà tên chứa chữ khách gõ. Chưa gõ gì thì là mọi nơi. */
export function matchAreas<Area extends { city: string; state: string }>(
  areas: Area[],
  text: string,
): Area[] {
  const typed = text.trim().toLowerCase();
  return areas.filter((area) =>
    formatPlace({ ...area, zip: null })
      .toLowerCase()
      .includes(typed),
  );
}

/**
 * Thành phố xếp theo bang, cả hai theo ABC để dò mắt. Gõ tên bang hay mã bang thì ra cả bang, gõ
 * tên thành phố thì chỉ còn thành phố đó.
 */
export function groupByState<City extends { city: string; state: string }>(
  cities: City[],
  text = '',
): { state: string; name: string; cities: City[] }[] {
  const typed = text.trim().toLowerCase();
  return [...new Set(cities.map(({ state }) => state))]
    .map((state) => {
      const all = cities.filter((city) => city.state === state);
      const name = stateName(state);
      const isState = name.toLowerCase().includes(typed) || state.toLowerCase() === typed;
      return {
        state,
        name,
        cities: (isState ? all : matchAreas(all, text)).sort((a, b) =>
          a.city.localeCompare(b.city),
        ),
      };
    })
    .filter((group) => group.cities.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** `limit` nơi nhiều nhà nhất, bằng nhau thì theo thứ tự có sẵn. */
export const busiest = <Area extends { count: number }>(areas: Area[], limit: number): Area[] =>
  [...areas].sort((a, b) => b.count - a.count).slice(0, limit);
