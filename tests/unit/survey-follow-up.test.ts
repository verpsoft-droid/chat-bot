import { describe, expect, it } from "vitest";
import {
  SURVEY_COOLDOWN_MS,
  buildResolvedSurveyIdempotencyKey,
  buildSurveyUrl,
  buildWhatsAppCsatPayload,
  isResolvedFollowUpEligible,
  isSurveyCooldownActive,
} from "@/lib/satisfaction/survey-follow-up";

describe("resolved survey follow-up", () => {
  it("blocks duplicate dispatch during the 30-day cooldown", () => {
    const now = Date.UTC(2026, 11, 9);
    expect(isSurveyCooldownActive(new Date(now - SURVEY_COOLDOWN_MS + 1).toISOString(), now)).toBe(
      true,
    );
    expect(isSurveyCooldownActive(new Date(now - SURVEY_COOLDOWN_MS - 1).toISOString(), now)).toBe(
      false,
    );
  });

  it("builds a stable idempotency key per ticket and response", () => {
    expect(buildResolvedSurveyIdempotencyKey("ticket-1", "response-1")).toBe(
      "resolved-survey:ticket-1:response-1",
    );
  });

  it("builds encoded absolute HTTPS survey links and rejects public HTTP origins", () => {
    expect(
      buildSurveyUrl("public/token", "response token", "ticket/id", "https://example.com/app"),
    ).toBe("https://example.com/s/public%2Ftoken?rt=response%20token&tid=ticket%2Fid");
    expect(buildSurveyUrl("token", "response", "ticket", "http://example.com")).toBe(
      "/s/token?rt=response&tid=ticket",
    );
  });

  it("allows localhost HTTP for local development", () => {
    expect(buildSurveyUrl("token", "response", "ticket", "http://localhost:5173")).toBe(
      "http://localhost:5173/s/token?rt=response&tid=ticket",
    );
  });

  it("runs resolved WhatsApp follow-up only on a resolved transition", () => {
    expect(
      isResolvedFollowUpEligible({
        previousStatus: "open",
        nextStatus: "resolved",
        channel: "whatsapp",
        recentSentAt: null,
      }),
    ).toBe(true);
    expect(
      isResolvedFollowUpEligible({
        previousStatus: "resolved",
        nextStatus: "resolved",
        channel: "whatsapp",
        recentSentAt: null,
      }),
    ).toBe(false);
  });

  it("blocks resolved WhatsApp follow-up during cooldown and unsupported channels", () => {
    const now = Date.UTC(2026, 11, 9);
    expect(
      isResolvedFollowUpEligible({
        previousStatus: "open",
        nextStatus: "resolved",
        channel: "whatsapp",
        recentSentAt: new Date(now - 1000).toISOString(),
        now,
      }),
    ).toBe(false);
    expect(
      isResolvedFollowUpEligible({
        previousStatus: "open",
        nextStatus: "resolved",
        channel: "email",
        recentSentAt: null,
      }),
    ).toBe(false);
  });

  it("creates the WhatsApp CSAT outbox payload end to end", () => {
    const surveyUrl =
      "https://example.com/s/public-token?rt=response-token&tid=11111111-1111-1111-1111-111111111111";
    expect(
      buildWhatsAppCsatPayload({
        surveyUrl,
        responseToken: "response-token",
        ticketId: "11111111-1111-1111-1111-111111111111",
      }),
    ).toEqual({
      type: "text",
      text: {
        body: `Terima kasih sudah menghubungi kami. Bagaimana pengalaman layanan Anda?\n${surveyUrl}`,
        preview_url: true,
      },
      metadata: {
        kind: "csat_follow_up",
        response_token: "response-token",
        ticket_id: "11111111-1111-1111-1111-111111111111",
      },
    });
  });
});
