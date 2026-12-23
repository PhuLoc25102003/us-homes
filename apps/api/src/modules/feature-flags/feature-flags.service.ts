import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WEB_FEATURE_FLAGS, type FeatureFlag, type WebFeatureFlags } from '@homes/shared';
import type { Env } from '../../config/env';

@Injectable()
export class FeatureFlagsService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  isOn(flag: FeatureFlag): boolean {
    return this.config.get('FEATURE_FLAGS', { infer: true }).includes(flag);
  }

  forWeb(): WebFeatureFlags {
    return Object.fromEntries(
      WEB_FEATURE_FLAGS.map((flag) => [flag, this.isOn(flag)]),
    ) as WebFeatureFlags;
  }
}
