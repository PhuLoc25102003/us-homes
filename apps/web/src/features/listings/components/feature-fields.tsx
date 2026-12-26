'use client';

import {
  FEATURE_GROUPS,
  featuresIn,
  HOME_FEATURES,
  type CreateListingFields,
  type CreateListingInput,
  type FeatureGroup,
} from '@homes/shared';
import { ChevronDown } from 'lucide-react';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { PILL } from '@/components/common/choice-pills';

interface Props {
  form: UseFormReturn<CreateListingFields, unknown, CreateListingInput>;
}

/** Tên các mục đã chọn, đọc được cả khi nhóm đang gập. */
function Chosen({ form, group }: Props & { group: FeatureGroup }) {
  const { t } = useTranslation();
  const picked = featuresIn(useWatch({ control: form.control, name: 'features' }) ?? [], group);
  return (
    <span className="min-w-0 flex-1 truncate text-small text-text-muted">
      {picked.map((feature) => t(`features.names.${feature}`)).join(', ')}
    </span>
  );
}

/** Gần trăm đặc điểm, nên mỗi nhóm gập lại một dòng và ghi luôn những gì đã chọn. */
export function FeatureFields({ form }: Props) {
  const { t } = useTranslation();
  return (
    <div className="col-span-full min-w-0">
      <p className="max-w-[65ch] text-text-muted">{t('manage.featuresHint')}</p>
      <div className="mt-4 border-b border-border">
        {FEATURE_GROUPS.map((group) => (
          <details key={group} className="fold group/fold border-t border-border">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-4 [&::-webkit-details-marker]:hidden">
              <span className="font-medium">{t(`features.groups.${group}`)}</span>
              <Chosen form={form} group={group} />
              <ChevronDown
                aria-hidden
                className="size-5 shrink-0 text-text-muted transition-transform group-open/fold:rotate-180"
              />
            </summary>
            <fieldset className="flex flex-wrap gap-2 pt-1 pb-5">
              <legend className="sr-only">{t(`features.groups.${group}`)}</legend>
              {HOME_FEATURES[group].map((feature) => (
                <label key={feature} className={PILL}>
                  <input
                    type="checkbox"
                    value={feature}
                    className="sr-only"
                    {...form.register('features')}
                  />
                  {t(`features.names.${feature}`)}
                </label>
              ))}
            </fieldset>
          </details>
        ))}
      </div>
    </div>
  );
}
