/**
 * Safe, distinguishable errors for the Social Studio save path.
 *
 * Two things went wrong in the composer's error handling:
 *
 *  1. `useSaveSocialPost` threw the raw PostgrestError, which is a plain object
 *     — not an `Error` instance. The composer's `e instanceof Error` check was
 *     therefore always false and every database failure collapsed into the
 *     literal string "Failed to save post", discarding a perfectly good
 *     message. On the demo project that message is
 *     `Demo mode: insert on "social_posts" is disabled` — the actual answer,
 *     thrown away one layer below the toast.
 *
 *  2. The composer caught the save and the publish call in the same `try`, so a
 *     provider failure also read as a save failure.
 *
 * `SocialSaveError` carries a machine-readable `kind` plus a message that is
 * safe to show, and `normalizeSaveError` maps driver errors onto it.
 */

/** Which layer failed, so the UI (and tests) can tell them apart. */
export type SaveFailureKind =
  | "validation"
  | "no_workspace"
  | "no_targets"
  | "unknown_target"
  | "demo_readonly"
  | "permission_denied"
  | "post_insert"
  | "targets_insert"
  | "constraint"
  | "schema_mismatch"
  | "unknown";

/** The stage that raised, for orphan cleanup and reporting. */
export type SaveStage = "validate" | "post" | "targets";

export class SocialSaveError extends Error {
  readonly kind: SaveFailureKind;
  readonly stage: SaveStage;

  constructor(kind: SaveFailureKind, stage: SaveStage, message: string) {
    super(message);
    this.name = "SocialSaveError";
    this.kind = kind;
    this.stage = stage;
  }
}

/** Shape of a supabase-js / PostgREST error, which is a plain object. */
interface DriverError {
  message?: unknown;
  code?: unknown;
  details?: unknown;
  hint?: unknown;
}

/**
 * Remove anything that could be a credential before a driver string is shown.
 *
 * Database errors should never carry tokens, but `details` can echo submitted
 * values, so long opaque blobs and anything after a secret-ish label are
 * replaced rather than trusted.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}(?:\.[A-Za-z0-9_-]+)?/g, "[redacted]")
    .replace(
      /\b(sb_[a-z]+_|service_role|apikey|api[_-]?key|bearer|authorization|access[_-]?token|refresh[_-]?token|secret|password)\b\s*[:=]?\s*\S*/gi,
      "[redacted]",
    )
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, "[redacted]");
}

function asDriverError(error: unknown): DriverError | null {
  if (!error || typeof error !== "object") return null;
  return error as DriverError;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * Map a save failure onto a `SocialSaveError`.
 *
 * `stage` says which insert was running, because the same Postgres code means
 * different things for the post and for its targets.
 */
export function normalizeSaveError(error: unknown, stage: SaveStage): SocialSaveError {
  if (error instanceof SocialSaveError) return error;

  const driver = asDriverError(error);
  const code = str(driver?.code);
  const rawMessage = str(driver?.message) || (error instanceof Error ? error.message : "");
  const rawDetails = str(driver?.details);
  const message = redactSecrets(rawMessage);
  const details = redactSecrets(rawDetails);
  const where = stage === "targets" ? "tujuan postingan" : "postingan";

  // Demo mode raises 42501 from tg_block_demo_writes with an explanatory
  // message; surface it verbatim because it already tells the user what to do.
  if (/demo mode/i.test(message)) {
    return new SocialSaveError("demo_readonly", stage, message);
  }

  switch (code) {
    case "42501":
      return new SocialSaveError(
        "permission_denied",
        stage,
        `Anda tidak memiliki izin untuk menyimpan ${where} di ruang kerja ini.`,
      );
    case "23503":
      return new SocialSaveError(
        "constraint",
        stage,
        stage === "targets"
          ? "Salah satu kanal yang dipilih sudah tidak tersedia. Buka kembali editor dan pilih kanal lagi."
          : `Tidak dapat menyimpan ${where}: data yang dirujuk sudah tidak tersedia.`,
      );
    case "23505":
      return new SocialSaveError(
        "constraint",
        stage,
        "Kanal tersebut sudah ditambahkan ke postingan ini.",
      );
    case "23502":
      return new SocialSaveError(
        "constraint",
        stage,
        `Kolom wajib pada ${where} belum diisi.${details ? ` (${details})` : ""}`,
      );
    case "23514":
      return new SocialSaveError(
        "constraint",
        stage,
        `Nilai pada ${where} tidak diizinkan di ruang kerja ini.${details ? ` (${details})` : ""}`,
      );
    case "22P02":
      return new SocialSaveError(
        "constraint",
        stage,
        `${where} memiliki pengenal dengan format yang salah.`,
      );
    case "PGRST204":
    case "42703":
      return new SocialSaveError(
        "schema_mismatch",
        stage,
        `Versi aplikasi ini mengharapkan kolom yang tidak tersedia di basis data (${message}). Migrasi aplikasi dan basis data belum sesuai.`,
      );
    default:
      break;
  }

  if (/row-level security/i.test(message)) {
    return new SocialSaveError(
      "permission_denied",
      stage,
      `Anda tidak memiliki izin untuk menyimpan ${where} di ruang kerja ini.`,
    );
  }

  return new SocialSaveError(
    stage === "targets" ? "targets_insert" : "post_insert",
    stage,
    message || `Tidak dapat menyimpan ${where}.`,
  );
}

/**
 * The string the composer shows.
 *
 * Deliberately does NOT test `instanceof Error` alone — that check is what hid
 * this failure for so long, because supabase-js throws plain objects. Anything
 * carrying a usable `message` is used, redacted, before falling back.
 */
export function describeSaveFailure(error: unknown): string {
  if (error instanceof SocialSaveError) return error.message;
  if (error instanceof Error && error.message.trim()) return redactSecrets(error.message.trim());

  const driver = asDriverError(error);
  const message = str(driver?.message).trim();
  if (message) return redactSecrets(message);

  if (typeof error === "string" && error.trim()) return redactSecrets(error.trim());
  return "Tidak dapat menyimpan postingan. Coba lagi atau periksa konsol browser untuk detailnya.";
}
