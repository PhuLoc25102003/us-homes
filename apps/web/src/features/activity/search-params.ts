import { ACTIVITY_DAYS, ACTIVITY_FILTERS } from '@homes/shared';
import {
  parseAsInteger,
  parseAsNumberLiteral,
  parseAsString,
  parseAsStringLiteral,
  type inferParserType,
} from 'nuqs/server';

/** Bộ lọc lịch sử trên URL. */
export const activityParsers = {
  type: parseAsStringLiteral(ACTIVITY_FILTERS),
  days: parseAsNumberLiteral(ACTIVITY_DAYS),
  person: parseAsString,
  company: parseAsString,
  page: parseAsInteger.withDefault(1),
};

export const toActivityFilter = ({
  type,
  days,
  person,
  company,
  page,
}: inferParserType<typeof activityParsers>) => ({
  type: type ?? undefined,
  days: days ?? undefined,
  personId: person ?? undefined,
  brokerageId: company ?? undefined,
  page: Math.max(1, page),
});
