'use client';

import {
  MAX_ROOMS,
  ROOM_KINDS,
  type CreateListingFields,
  type CreateListingInput,
  type HomeRoom,
} from '@homes/shared';
import { Plus, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { Controller, useFieldArray, useFormState, type UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { parseNumber } from '../listing-form-values';

const LEVELS = Array.from({ length: 11 }, (_, level) => String(level));

/** Từng phòng với tầng và hai cạnh. Phòng mới lấy luôn tầng của phòng vừa ghi. */
export function RoomFields({
  form,
}: {
  form: UseFormReturn<CreateListingFields, unknown, CreateListingInput>;
}) {
  const { t } = useTranslation();
  const id = useId();
  const { control, register, getValues } = form;
  // Nghe riêng lỗi của phần này: `form` không đổi nên không tự làm vẽ lại.
  const { errors: formErrors } = useFormState({ control, name: 'rooms' });
  const { fields, append, remove } = useFieldArray({ control, name: 'rooms' });

  const add = () =>
    append({
      kind: fields.length === 0 ? 'living_room' : 'bedroom',
      level: getValues('rooms')?.at(-1)?.level ?? 1,
      // Hai cạnh để trống cho người nhập tự điền; bỏ trống thì schema báo lỗi.
    } as HomeRoom);

  return (
    <div className="col-span-full min-w-0">
      <p className="max-w-[65ch] text-text-muted">{t('manage.roomsHint')}</p>
      {fields.length > 0 ? (
        <ol className="mt-4 border-b border-border">
          {fields.map((field, index) => {
            const at = `${id}-${index}`;
            const errors = formErrors.rooms?.[index];
            const side = (name: 'lengthFt' | 'widthFt', label: string) => (
              <Field className="@max-xl:col-span-3">
                <FieldLabel htmlFor={`${at}-${name}`}>{label}</FieldLabel>
                <Input
                  id={`${at}-${name}`}
                  inputMode="decimal"
                  autoComplete="off"
                  required
                  invalid={Boolean(errors?.[name])}
                  aria-describedby={errors ? `${at}-error` : undefined}
                  {...register(`rooms.${index}.${name}`, { setValueAs: parseNumber })}
                />
              </Field>
            );
            return (
              <li
                key={field.id}
                className="grid grid-cols-8 items-end gap-3 border-t border-border py-4 @xl:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
              >
                <Field className="@max-xl:col-span-5">
                  <FieldLabel htmlFor={`${at}-kind`}>{t('manage.room')}</FieldLabel>
                  <Controller
                    control={control}
                    name={`rooms.${index}.kind`}
                    render={({ field: { ref, value, onChange, onBlur } }) => (
                      <Select
                        id={`${at}-kind`}
                        ref={ref}
                        value={value}
                        onValueChange={onChange}
                        onBlur={onBlur}
                        options={ROOM_KINDS.map((kind) => ({
                          value: kind,
                          label: t(`rooms.kinds.${kind}`),
                        }))}
                      />
                    )}
                  />
                </Field>
                <Field className="@max-xl:col-span-3">
                  <FieldLabel htmlFor={`${at}-level`}>{t('manage.roomLevel')}</FieldLabel>
                  <Controller
                    control={control}
                    name={`rooms.${index}.level`}
                    render={({ field: { ref, value, onChange, onBlur } }) => (
                      <Select
                        id={`${at}-level`}
                        ref={ref}
                        value={String(value)}
                        onValueChange={(level) => onChange(Number(level))}
                        onBlur={onBlur}
                        options={LEVELS.map((level) => ({
                          value: level,
                          label:
                            level === '0'
                              ? t('rooms.basement')
                              : t('rooms.level', { number: level }),
                        }))}
                      />
                    )}
                  />
                </Field>
                {side('lengthFt', t('manage.roomLength'))}
                {side('widthFt', t('manage.roomWidth'))}
                <Controller
                  control={control}
                  name={`rooms.${index}.kind`}
                  render={({ field: { value } }) => (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="@max-xl:col-span-2 @max-xl:justify-self-end"
                      aria-label={t('manage.removeRoom', { room: t(`rooms.kinds.${value}`) })}
                      onClick={() => remove(index)}
                    >
                      <Trash2 aria-hidden className="size-5" />
                    </Button>
                  )}
                />
                <FieldError id={`${at}-error`} className="col-span-full">
                  {errors ? t('manage.errors.roomSize') : null}
                </FieldError>
              </li>
            );
          })}
        </ol>
      ) : null}
      <Button
        variant="secondary"
        className="mt-4"
        disabled={fields.length >= MAX_ROOMS}
        onClick={add}
      >
        <Plus aria-hidden className="size-5" />
        {t('manage.addRoom')}
      </Button>
    </div>
  );
}
