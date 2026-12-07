export function requireTelegramWebhookOrigin(origin: string): string {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    throw new Error("Telegram webhook origin must be a valid public HTTPS URL.");
  }

  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error(
      `Telegram requires a publicly reachable HTTPS webhook URL. Current origin is ${url.origin}. For local development, open the app through an HTTPS tunnel and reconnect the bot.`,
    );
  }

  return url.origin;
}
