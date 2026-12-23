import { roleSchema } from '@homes/shared';
import {
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  type inferParserType,
} from 'nuqs/server';

/** Bộ lọc tài khoản trên URL. Từ khoá không nằm ở đây vì thường là email của một người. */
export const userParsers = {
  role: parseAsStringLiteral(roleSchema.options),
  company: parseAsString,
  access: parseAsStringLiteral(['open', 'locked', 'no-mfa']),
  page: parseAsInteger.withDefault(1),
};

export const toUserFilter = (
  { role, company, access, page }: inferParserType<typeof userParsers>,
  text: string,
) => ({
  text,
  role: role ?? undefined,
  brokerageId: company ?? undefined,
  isLocked: access === 'locked' ? true : access === 'open' ? false : undefined,
  needsMfa: access === 'no-mfa' || undefined,
  page: Math.max(1, page),
});

export const brokerageParsers = {
  text: parseAsString.withDefault(''),
  page: parseAsInteger.withDefault(1),
};

export const toBrokerageFilter = ({ text, page }: inferParserType<typeof brokerageParsers>) => ({
  text,
  page: Math.max(1, page),
});
