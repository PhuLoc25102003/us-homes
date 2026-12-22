import { z } from 'zod';
import { envelope } from './api';
import { appLocaleSchema } from './auth';

/** Dạng JSON của WebAuthn (https://www.w3.org/TR/webauthn-3/). Mọi giá trị nhị phân là base64url. */
const base64url = z
  .string()
  .max(20_000)
  .regex(/^[\w-]*$/);
const transportSchema = z.enum(['ble', 'cable', 'hybrid', 'internal', 'nfc', 'smart-card', 'usb']);
const credentialDescriptorSchema = z.object({
  id: z.string(),
  type: z.literal('public-key'),
  transports: z.array(transportSchema).optional(),
});
const userVerificationSchema = z.enum(['discouraged', 'preferred', 'required']);

const credentialSchema = z.object({
  id: base64url.min(1),
  rawId: base64url.min(1),
  type: z.literal('public-key'),
  authenticatorAttachment: z.enum(['cross-platform', 'platform']).optional(),
});

export const passkeyCreationOptionsSchema = z.object({
  rp: z.object({ name: z.string(), id: z.string().optional() }),
  user: z.object({ id: z.string(), name: z.string(), displayName: z.string() }),
  challenge: z.string(),
  pubKeyCredParams: z.array(z.object({ alg: z.number(), type: z.literal('public-key') })),
  timeout: z.number().optional(),
  excludeCredentials: z.array(credentialDescriptorSchema).optional(),
  authenticatorSelection: z
    .object({
      residentKey: userVerificationSchema.optional(),
      requireResidentKey: z.boolean().optional(),
      userVerification: userVerificationSchema.optional(),
    })
    .optional(),
});
export const passkeyCreationOptionsResponseSchema = envelope(passkeyCreationOptionsSchema);

export const passkeyRequestOptionsSchema = z.object({
  challenge: z.string(),
  timeout: z.number().optional(),
  rpId: z.string().optional(),
  userVerification: userVerificationSchema.optional(),
});
export const passkeyRequestOptionsResponseSchema = envelope(passkeyRequestOptionsSchema);

/** `locale` là ngôn ngữ của mail báo có passkey mới. */
export const addPasskeySchema = z.object({
  credential: credentialSchema.extend({
    response: z.object({
      clientDataJSON: base64url.min(1),
      attestationObject: base64url.min(1),
      transports: z.array(transportSchema).optional().catch(undefined),
    }),
  }),
  locale: appLocaleSchema.default('en'),
});
export type AddPasskeyInput = z.infer<typeof addPasskeySchema>;

export const passkeyLoginSchema = z.object({
  credential: credentialSchema.extend({
    response: z.object({
      clientDataJSON: base64url.min(1),
      authenticatorData: base64url.min(1),
      signature: base64url.min(1),
      userHandle: base64url.optional(),
    }),
  }),
});
export type PasskeyLoginInput = z.infer<typeof passkeyLoginSchema>;

export const passkeySchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  createdAt: z.string().nullable(),
});
export type Passkey = z.infer<typeof passkeySchema>;
export const passkeyListResponseSchema = envelope(z.array(passkeySchema));
