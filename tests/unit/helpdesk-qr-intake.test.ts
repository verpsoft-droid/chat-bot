import { describe, expect, it } from "vitest";
import { normalizeQrPhone, qrIntakeSubmissionSchema } from "@/lib/helpdesk/qr-intake.validation";

const validInput = {
  token: "A".repeat(43),
  idempotencyKey: "11b0a319-6ef8-4efb-97fd-56621d4cc223",
  contactName: "Ayu",
  phone: "+62 812-3456-7890",
  summary: "Lampu ruang layanan mati",
  description: "Lampu di ruang layanan tidak menyala sejak pagi.",
  privacyAcknowledged: true,
  website: "",
};

describe("Helpdesk QR intake validation", () => {
  it("normalizes phone separators while preserving international format", () => {
    expect(normalizeQrPhone(" +62 (812) 3456-7890 ")).toBe("+6281234567890");
    expect(qrIntakeSubmissionSchema.parse(validInput).phone).toBe("+6281234567890");
  });

  it("rejects non-international or malformed phone numbers", () => {
    expect(() => qrIntakeSubmissionSchema.parse({ ...validInput, phone: "08123456789" })).toThrow();
    expect(() => qrIntakeSubmissionSchema.parse({ ...validInput, phone: "+0 12345678" })).toThrow();
  });

  it("requires explicit privacy acknowledgement and an empty honeypot", () => {
    expect(() =>
      qrIntakeSubmissionSchema.parse({ ...validInput, privacyAcknowledged: false }),
    ).toThrow();
    expect(() => qrIntakeSubmissionSchema.parse({ ...validInput, website: "spam" })).toThrow();
  });

  it("bounds personal and request fields and only accepts a high-entropy token shape", () => {
    expect(() => qrIntakeSubmissionSchema.parse({ ...validInput, token: "short" })).toThrow();
    expect(() =>
      qrIntakeSubmissionSchema.parse({ ...validInput, description: "x".repeat(3001) }),
    ).toThrow();
  });
});
