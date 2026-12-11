import { describe, expect, it } from "vitest";
import {
  googleReviewCooldownKey,
  isGoogleReviewEligible,
  type GoogleReviewConfig,
} from "@/lib/widget/google-review";

const config: GoogleReviewConfig = {
  enabled: true,
  url: "https://g.page/r/example/review",
  minRating: 4,
  promptText: "Bagikan pengalaman Anda",
  buttonText: "Tulis ulasan",
};

describe("Google Review widget eligibility", () => {
  it("shows only for enabled HTTPS reviews and qualifying ratings", () => {
    expect(isGoogleReviewEligible(config, 4, false)).toBe(true);
    expect(isGoogleReviewEligible(config, 5, false)).toBe(true);
    expect(isGoogleReviewEligible(config, 3, false)).toBe(false);
  });

  it("rejects disabled configuration, unsafe URLs, and recent repeats", () => {
    expect(isGoogleReviewEligible({ ...config, enabled: false }, 5, false)).toBe(false);
    expect(isGoogleReviewEligible({ ...config, url: "http://example.com/review" }, 5, false)).toBe(
      false,
    );
    expect(isGoogleReviewEligible(config, 5, true)).toBe(false);
  });

  it("uses a widget-scoped cooldown key", () => {
    expect(googleReviewCooldownKey("widget-123")).toBe("wacrm.widget.google-review.widget-123");
  });
});
