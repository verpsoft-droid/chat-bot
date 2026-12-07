import { describe, expect, it } from "vitest";
import { requireTelegramWebhookOrigin } from "./webhook-url";

describe("requireTelegramWebhookOrigin", () => {
  it("rejects HTTP origins with an actionable local-development error", () => {
    expect(() => requireTelegramWebhookOrigin("http://localhost:5173")).toThrow(
      /publicly reachable HTTPS.*HTTPS tunnel/i,
    );
  });

  it("returns the normalized origin for HTTPS URLs", () => {
    expect(requireTelegramWebhookOrigin("https://chat.example.com/path")).toBe(
      "https://chat.example.com",
    );
  });

  it("rejects malformed origins", () => {
    expect(() => requireTelegramWebhookOrigin("not-a-url")).toThrow(
      "Telegram webhook origin must be a valid public HTTPS URL.",
    );
  });
});
