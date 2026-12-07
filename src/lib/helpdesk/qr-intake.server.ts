import { createHash, createHmac, randomBytes } from "node:crypto";
import { getRequestIP } from "@tanstack/react-start/server";
import { sbAny } from "@/lib/supabase/untyped";

export function createQrToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: createHash("sha256").update(token).digest("hex") };
}

export async function loadPublicQrIntake(token: string) {
  const { supabaseAdmin } = await import("@/lib/demo/admin-write-guard.server");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { data, error } = await sbAny(supabaseAdmin)
    .from("helpdesk_qr_intakes")
    .select("id, department:departments(name)")
    .eq("token_hash", tokenHash)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    console.error("[helpdesk-qr] failed to load public intake", error.message);
    throw new Error("Formulir helpdesk tidak dapat dimuat.");
  }
  if (!data) return null;

  const department = data.department as { name?: string } | null;
  return { intakeId: data.id as string, departmentName: department?.name ?? "Unit helpdesk" };
}

export async function getQrRequestHash(): Promise<string> {
  const requestIp = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret)
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for QR intake rate limiting.");
  return createHmac("sha256", secret).update(requestIp).digest("hex");
}

export async function submitPublicQrIntake(input: {
  token: string;
  idempotencyKey: string;
  contactName: string;
  phone: string;
  summary: string;
  description: string;
}) {
  const { supabaseAdmin } = await import("@/lib/demo/admin-write-guard.server");
  const tokenHash = createHash("sha256").update(input.token).digest("hex");
  const requestHash = await getQrRequestHash();
  const { data, error } = await sbAny(supabaseAdmin).rpc("submit_helpdesk_qr_intake", {
    _token_hash: tokenHash,
    _idempotency_key: input.idempotencyKey,
    _request_hash: requestHash,
    _contact_name: input.contactName,
    _phone: input.phone,
    _summary: input.summary,
    _description: input.description,
  });

  if (error) {
    if (error.message.includes("QR_RATE_LIMITED")) {
      throw new Error("Terlalu banyak permintaan. Silakan coba kembali beberapa saat lagi.");
    }
    if (error.message.includes("QR_FORM_UNAVAILABLE")) {
      throw new Error("Tautan QR ini sudah tidak tersedia.");
    }
    if (error.message.includes("QR_SLA_POLICY_UNAVAILABLE")) {
      throw new Error("Kebijakan SLA unit ini sedang tidak tersedia. Hubungi helpdesk.");
    }
    if (error.message.includes("QR_FORM_INVALID")) {
      throw new Error("Periksa kembali isian formulir.");
    }
    console.error("[helpdesk-qr] ticket submission failed", error.message);
    throw new Error("Permintaan belum dapat dikirim. Silakan coba kembali.");
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (row?.ticket_number === 0 || row?.ticket_number === "0") {
    throw new Error("Terlalu banyak permintaan. Silakan coba kembali beberapa saat lagi.");
  }
  const ticketNumber =
    typeof row?.ticket_number === "number"
      ? row.ticket_number
      : typeof row?.ticket_number === "string"
        ? Number(row.ticket_number)
        : null;
  if (
    !row ||
    typeof row.ticket_id !== "string" ||
    ticketNumber === null ||
    !Number.isSafeInteger(ticketNumber) ||
    typeof row.first_response_due_at !== "string" ||
    typeof row.resolution_due_at !== "string"
  ) {
    console.error("[helpdesk-qr] ticket submission returned an invalid result");
    throw new Error("Permintaan belum dapat dikirim. Silakan coba kembali.");
  }

  return {
    ticketNumber,
    firstResponseDueAt: row.first_response_due_at as string,
    resolutionDueAt: row.resolution_due_at as string,
  };
}
