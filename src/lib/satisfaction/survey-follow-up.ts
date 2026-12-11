export const SURVEY_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

export function isSurveyCooldownActive(createdAt: string, now: number = Date.now()): boolean {
  const created = new Date(createdAt).getTime();
  return Number.isFinite(created) && now - created < SURVEY_COOLDOWN_MS;
}

export function buildResolvedSurveyIdempotencyKey(ticketId: string, responseToken: string): string {
  return `resolved-survey:${ticketId}:${responseToken}`;
}

export function buildSurveyUrl(
  publicToken: string,
  responseToken: string,
  ticketId: string,
  origin?: string,
): string {
  const path = `/s/${encodeURIComponent(publicToken)}?rt=${encodeURIComponent(responseToken)}&tid=${encodeURIComponent(ticketId)}`;
  if (!origin) return path;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" && url.protocol !== "http:") return path;
    if (url.protocol === "http:" && url.hostname !== "localhost") return path;
    return `${url.origin}${path}`;
  } catch {
    return path;
  }
}

export function isResolvedFollowUpEligible(args: {
  previousStatus: string;
  nextStatus: string;
  channel: string;
  recentSentAt: string | null;
  now?: number;
}): boolean {
  if (args.previousStatus === "resolved" || args.nextStatus !== "resolved") return false;
  if (args.channel !== "whatsapp" && args.channel !== "whatsapp_cloud") return false;
  if (!args.recentSentAt) return true;
  return !isSurveyCooldownActive(args.recentSentAt, args.now);
}

export function buildWhatsAppCsatPayload(args: {
  surveyUrl: string;
  responseToken: string;
  ticketId: string;
}) {
  return {
    type: "text",
    text: {
      body: `Terima kasih sudah menghubungi kami. Bagaimana pengalaman layanan Anda?\n${args.surveyUrl}`,
      preview_url: true,
    },
    metadata: {
      kind: "csat_follow_up",
      response_token: args.responseToken,
      ticket_id: args.ticketId,
    },
  };
}
