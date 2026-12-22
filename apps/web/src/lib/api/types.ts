import type { Client } from 'openapi-fetch';
import type { paths } from './schema';

/** Client đã gắn kiểu theo OpenAPI của API, dùng được ở cả server và trình duyệt. */
export type Api = Client<paths>;
