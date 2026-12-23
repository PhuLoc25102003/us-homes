import { slugify, type AgentSummary } from '@homes/shared';

type Findable = Pick<AgentSummary, 'name' | 'areas'>;
type Area = AgentSummary['areas'][number];

export const areaKey = ({ city, state }: Area) => `${city}, ${state}`;

/** Các thành phố có agent đang bán nhà, xếp theo tên. */
export const agentAreas = (agents: Findable[]) =>
  [...new Set(agents.flatMap(({ areas }) => areas.map(areaKey)))].sort((a, b) =>
    a.localeCompare(b),
  );

/** Tìm theo tên, không phân biệt hoa thường và dấu; `area` rỗng là mọi thành phố. */
export function filterAgents<T extends Findable>(agents: T[], text: string, area: string): T[] {
  const wanted = slugify(text);
  return agents.filter(
    ({ name, areas }) =>
      slugify(name).includes(wanted) && (area === '' || areas.some((own) => areaKey(own) === area)),
  );
}
