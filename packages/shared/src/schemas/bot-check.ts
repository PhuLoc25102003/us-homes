import { z } from 'zod';

/** Chống bot: token Cloudflare Turnstile. Bắt buộc khi API có `TURNSTILE_SECRET`. */
export const turnstileTokenSchema = z.string().max(2048).optional();
