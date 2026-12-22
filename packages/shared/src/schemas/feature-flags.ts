import { z } from 'zod';
import { WEB_FEATURE_FLAGS } from '../lib/feature-flags';

/** Trạng thái các cờ dành cho web. */
export const webFeatureFlagsSchema = z.record(z.enum(WEB_FEATURE_FLAGS), z.boolean());
export type WebFeatureFlags = z.infer<typeof webFeatureFlagsSchema>;
