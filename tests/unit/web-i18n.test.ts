import { describe, expect, it } from "vitest";
import i18n, { webI18nReady } from "@/lib/i18n/web";
import { translateNavigationLabel } from "@/lib/i18n/navigation";

describe("web Indonesian translations", () => {
  it("initializes the web UI in Indonesian", async () => {
    await webI18nReady;

    expect(i18n.language).toBe("id");
    expect(i18n.t("auth.signInTitle")).toBe("Masuk");
  });

  it("interpolates values in translated messages", async () => {
    await webI18nReady;

    expect(i18n.t("auth.minimumPassword", { count: 8 })).toBe(
      "Kata sandi harus terdiri dari minimal 8 karakter.",
    );
    expect(i18n.t("auth.magicLinkSentDescription", { email: "andi@example.com" })).toContain(
      "andi@example.com",
    );
  });

  it("translates known navigation labels and preserves uncatalogued labels", async () => {
    await webI18nReady;

    expect(translateNavigationLabel("Inbox", i18n.t)).toBe("Kotak masuk");
    expect(translateNavigationLabel("New feature", i18n.t)).toBe("New feature");
  });

  it("translates the primary inbox and contact workflows", async () => {
    await webI18nReady;

    expect(i18n.t("inbox.tabs.unread")).toBe("Belum dibaca");
    expect(i18n.t("contacts.fields.firstName")).toBe("Nama depan");
    expect(i18n.t("contacts.importCount", { count: 12 })).toBe("Impor 12");
    expect(i18n.t("inbox.morePinned", { count: 2 })).toBe("2 lainnya disematkan");
  });

  it("translates the message composer and its pickers", async () => {
    await webI18nReady;

    expect(i18n.t("composer.shareContactTitle")).toBe("Bagikan kontak");
    expect(i18n.t("composer.scheduledCount", { count: 2 })).toBe("2 terjadwal");
    expect(i18n.t("pickers.quickReplySaved")).toBe("Balasan cepat disimpan");
    expect(i18n.t("pickers.templateCategories.marketing")).toBe("Pemasaran");
  });

  it("translates remaining inbox actions and contact details", async () => {
    await webI18nReady;

    expect(i18n.t("inboxHeader.messageBubble.deleted")).toBe("Pesan ini telah dihapus");
    expect(i18n.t("inboxHeader.messageBubble.sharedContacts", { count: 2 })).toBe(
      "Kontak yang dibagikan (2)",
    );
    expect(i18n.t("inboxHeader.handoff.priorities.urgent")).toBe("Mendesak");
    expect(i18n.t("inbox.newConversation")).toBe("Percakapan baru");
    expect(i18n.t("contacts.drawerTitle")).toBe("Detail kontak");
  });

  it("translates handoff queues and timelines", async () => {
    await webI18nReady;

    expect(i18n.t("inboxHeader.handoffQueue.waitingCount", { count: 3 })).toBe("3 menunggu");
    expect(i18n.t("inboxHeader.handoffQueue.priorities.urgent")).toBe("Mendesak");
    expect(i18n.t("inboxHeader.handoffTimeline.events.transfer_agent")).toBe("Dialihkan ke agen");
  });

  it("translates template management and preview actions", async () => {
    await webI18nReady;

    expect(i18n.t("inboxHeader.templates.title")).toBe("Balasan tersimpan & templat");
    expect(i18n.t("inboxHeader.templatePreview.parameters", { count: 2 })).toBe("Parameter (2)");
    expect(i18n.t("inboxHeader.templatePreview.valueFor", { name: "customer_name" })).toBe(
      "Nilai untuk customer_name",
    );
  });

  it("translates call controls and interpolated call details", async () => {
    await webI18nReady;

    expect(i18n.t("inboxHeader.callCanvas.startVideoCall")).toBe("Mulai panggilan video");
    expect(i18n.t("inboxHeader.callCanvas.historyTitle", { name: "Andi" })).toBe(
      "Riwayat panggilan dengan Andi",
    );
    expect(i18n.t("inboxHeader.callCanvas.callLinkSent", { name: "Andi" })).toBe(
      "Tautan panggilan dikirim ke Andi di obrolan",
    );
  });
});
