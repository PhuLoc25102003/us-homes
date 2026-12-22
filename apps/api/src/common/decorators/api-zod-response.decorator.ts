import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { z, type ZodType } from 'zod';

type SchemaObject = NonNullable<
  Extract<Parameters<typeof ApiResponse>[0], { schema?: unknown }>['schema']
>;

/**
 * Mô tả response trong Swagger từ schema Zod của `@homes/shared`. Web sinh type từ đây
 * (`npm run api:contract`), nên đổi response mà quên cập nhật contract sẽ làm CI báo đỏ.
 */
export function ApiZodResponse(schema: ZodType, status = 200): MethodDecorator & ClassDecorator {
  const body = z.toJSONSchema(schema, { io: 'output', unrepresentable: 'any' });
  delete body.$schema;
  return applyDecorators(ApiResponse({ status, schema: body as SchemaObject }));
}
