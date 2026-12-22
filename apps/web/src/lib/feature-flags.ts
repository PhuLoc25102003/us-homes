import 'server-only';
import type { WebFeatureFlag } from '@homes/shared';
import { publicApi } from './api/server';

/** Cờ tính năng đọc ở server. Không đọc được thì coi như tắt. */
export async function isFeatureOn(flag: WebFeatureFlag): Promise<boolean> {
  try {
    const { data } = await publicApi({ revalidate: 60 }).GET('/api/v1/feature-flags');
    return data?.[flag] ?? false;
  } catch {
    return false;
  }
}
