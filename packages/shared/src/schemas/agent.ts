import { z } from 'zod';
import { cursorMetaSchema } from './pagination';

/** Hồ sơ công khai của agent. Không có email hay dữ liệu riêng. */
export const agentSchema = z.object({
  id: z.string(),
  name: z.string(),
  photoUrl: z.string().nullable(),
  bio: z.string(),
  licenseNumber: z.string().nullable(),
});
export type Agent = z.infer<typeof agentSchema>;

export const agentPageSchema = z.object({ data: z.array(agentSchema), meta: cursorMetaSchema });
