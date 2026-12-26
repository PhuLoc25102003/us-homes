'use client';

import { listedFeatures, SEARCH_FEATURES, type HomeFeature } from '@homes/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldLabel } from '@/components/ui/field';
import { searchParsers, type SearchState } from '../search-params';
import { ChoicePills, PILL } from '@/components/common/choice-pills';
import { DebouncedInput } from '@/components/common/debounced-input';

type MoreFilterValues = Pick<
  SearchState,
  | 'minSqft'
  | 'minYear'
  | 'maxHoa'
  | 'minGarage'
  | 'maxStories'
  | 'features'
  | 'keyword'
  | 'openHouse'
>;

const NUMBERS = [
  { field: 'minSqft', maxLength: 9 },
  { field: 'minYear', maxLength: 4 },
  { field: 'maxHoa', maxLength: 6 },
] as const;

const GARAGES = [1, 2, 3];

/** Nhà phải có đủ mọi thứ đã chọn. Mục khác có sẵn trên URL thì vẫn hiện, để khách bỏ được. */
function FeaturePills({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const picked = listedFeatures(value);
  const choices: HomeFeature[] = [...new Set([...SEARCH_FEATURES, ...picked])];
  const toggle = (feature: HomeFeature, isOn: boolean) => {
    const next = isOn ? [...picked, feature] : picked.filter((other) => other !== feature);
    onChange(listedFeatures(next.join(',')).join(',') || null);
  };
  return (
    <fieldset aria-describedby={`${id}-hint`} className="sm:col-span-2">
      <legend className="mb-2 font-semibold">{t('filters.features')}</legend>
      <div className="flex flex-wrap gap-2">
        {choices.map((feature) => (
          <label key={feature} className={PILL}>
            <input
              type="checkbox"
              className="sr-only"
              checked={picked.includes(feature)}
              onChange={(event) => toggle(feature, event.target.checked)}
            />
            {t(`features.names.${feature}`)}
          </label>
        ))}
      </div>
      <p id={`${id}-hint`} className="mt-2 text-small text-text-muted">
        {t('filters.featuresHint')}
      </p>
    </fieldset>
  );
}

/** Các điều kiện ít dùng hơn: đặc điểm, garage, số tầng, mở cửa, diện tích, năm xây, HOA, từ khoá. */
export function MoreFilters({
  value,
  onChange,
}: {
  value: MoreFilterValues;
  onChange: (value: Partial<MoreFilterValues>) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <FeaturePills value={value.features} onChange={(features) => onChange({ features })} />
      <ChoicePills
        name={`${id}-garage`}
        legend={t('filters.minGarage')}
        value={value.minGarage}
        options={[
          { value: null, label: t('filters.any') },
          ...GARAGES.map((count) => ({ value: count, label: `${count}+` })),
        ]}
        isJoined
        onChange={(minGarage) => onChange({ minGarage })}
      />
      <ChoicePills
        name={`${id}-stories`}
        legend={t('facts.stories')}
        value={value.maxStories}
        options={[
          { value: null, label: t('filters.any') },
          { value: 1, label: t('filters.oneStory') },
        ]}
        onChange={(maxStories) => onChange({ maxStories })}
      />
      <ChoicePills
        name={`${id}-openHouse`}
        legend={t('openHouse.filter')}
        value={value.openHouse}
        options={[
          { value: null, label: t('filters.any') },
          { value: 'weekend', label: t('openHouse.thisWeekend') },
        ]}
        onChange={(openHouse) => onChange({ openHouse })}
      />
      {NUMBERS.map(({ field, maxLength }) => {
        const { parse } = searchParsers[field];
        return (
          <Field key={field}>
            <FieldLabel htmlFor={`${id}-${field}`}>{t(`filters.${field}`)}</FieldLabel>
            <DebouncedInput
              id={`${id}-${field}`}
              numeric
              maxLength={maxLength}
              aria-describedby={`${id}-${field}-hint`}
              value={value[field]?.toString() ?? ''}
              isValid={(text) => parse(text) !== null}
              onCommit={(text) => onChange({ [field]: parse(text) })}
            />
            <p id={`${id}-${field}-hint`} className="text-small text-text-muted">
              {t(`filters.${field}Hint`)}
            </p>
          </Field>
        );
      })}
      <Field>
        <FieldLabel htmlFor={`${id}-keyword`}>{t('filters.keyword')}</FieldLabel>
        <DebouncedInput
          id={`${id}-keyword`}
          maxLength={50}
          aria-describedby={`${id}-keyword-hint`}
          value={value.keyword ?? ''}
          isValid={(text) => searchParsers.keyword.parse(text) !== null}
          onCommit={(text) => onChange({ keyword: searchParsers.keyword.parse(text) })}
        />
        <p id={`${id}-keyword-hint`} className="text-small text-text-muted">
          {t('filters.keywordHint')}
        </p>
      </Field>
    </div>
  );
}
