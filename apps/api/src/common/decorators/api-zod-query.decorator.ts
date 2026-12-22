import { applyDecorators } from '@nestjs/common';
import { ApiQuery } from '@nestjs/swagger';
import { z, type ZodObject } from 'zod';

type QuerySchema = Extract<Parameters<typeof ApiQuery>[0], { schema: unknown }>['schema'];

/**
 * Mô tả query string trong Swagger từ chính schema dùng để validate. Thiếu decorator này thì
 * client của web coi endpoint không nhận tham số nào.
 */
export function ApiZodQuery(schema: ZodObject): MethodDecorator {
  const { properties = {}, required = [] } = z.toJSONSchema(schema, {
    io: 'input',
    unrepresentable: 'any',
    // `z.coerce` nhận `unknown` nên mất kiểu ở phía input. Client gửi đúng kiểu sau khi ép.
    override: ({ zodSchema, jsonSchema }) => {
      const { def } = zodSchema._zod;
      if (def.type === 'number' && 'coerce' in def && def.coerce) jsonSchema.type ??= 'number';
    },
  });
  return applyDecorators(
    ...Object.entries(properties).map(([name, property]) =>
      ApiQuery({ name, required: required.includes(name), schema: property as QuerySchema }),
    ),
  );
}
