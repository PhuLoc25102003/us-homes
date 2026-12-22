# Hợp đồng API sinh từ OpenAPI

Trạng thái: chấp nhận.

## Bối cảnh

Kiểu viết tay ở web dễ lệch với API.

## Quyết định

`@ApiZodResponse` đưa Zod schema vào OpenAPI; `openapi-typescript` sinh `schema.d.ts`; `openapi-fetch` cho client có kiểu. CI so sánh `schema.d.ts` để bắt quên cập nhật.
