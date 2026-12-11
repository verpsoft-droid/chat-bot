import { describe, expect, it } from "vitest";
import {
  FEATURE_ROUTE_PREFIXES,
  featureForRoute,
  isRouteEnabled,
} from "@/lib/admin/platform-features";
import { DOCS_LINKS } from "@/lib/docs/links";

describe("platform menu feature toggles", () => {
  it("keeps all menu toggles enabled by default", () => {
    const keys = ["plan_billing", "billing_portal", "extensions", "developer", "billing_documents"];

    for (const key of keys) {
      expect(isRouteEnabled({}, FEATURE_ROUTE_PREFIXES[key][0])).toBe(true);
    }
  });

  it("blocks each menu route when its toggle is disabled", () => {
    const cases = [
      ["plan_billing", "/billing"],
      ["billing_portal", "/portal"],
      ["extensions", "/marketplace/plugins"],
      ["developer", "/developer/webhooks"],
      ["billing_documents", "/billing-documents"],
    ] as const;

    for (const [key, path] of cases) {
      expect(isRouteEnabled({ [key]: false }, path)).toBe(false);
      expect(featureForRoute(path)).toBe(key);
    }
  });

  it("blocks all extension and developer menu routes", () => {
    expect(isRouteEnabled({ extensions: false }, "/integrations")).toBe(false);
    expect(isRouteEnabled({ extensions: false }, "/settings/plugin-management")).toBe(false);
    expect(isRouteEnabled({ developer: false }, "/developer/oauth")).toBe(false);
    expect(isRouteEnabled({ developer: false }, DOCS_LINKS.index)).toBe(false);
  });
});
