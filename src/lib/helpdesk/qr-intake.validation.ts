import { z } from "zod";

export function normalizeQrPhone(value: string): string {
  return value.trim().replace(/[\s().-]/g, "");
}

export const qrIntakeSubmissionSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{40,100}$/),
  idempotencyKey: z.string().uuid(),
  contactName: z.string().trim().min(1).max(120),
  phone: z
    .string()
    .transform(normalizeQrPhone)
    .pipe(
      z
        .string()
        .regex(/^\+[1-9]\d{6,14}$/, "Gunakan format nomor internasional, misalnya +6281234567890."),
    ),
  summary: z.string().trim().min(3).max(150),
  description: z.string().trim().min(3).max(3000),
  privacyAcknowledged: z.literal(true),
  website: z.string().max(0).optional(),
});
