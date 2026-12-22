import { setupServer } from 'msw/node';
import { env } from '@/env';

/** API giả cho test. Mỗi ca tự khai báo response bằng `server.use(...)`; gọi ngoài khai báo là lỗi. */
export const server = setupServer();

export const apiUrl = (path: string) => `${env.NEXT_PUBLIC_API_URL}/api/v1${path}`;
