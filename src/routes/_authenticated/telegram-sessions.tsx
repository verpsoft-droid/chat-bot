import { createFileRoute, Link } from "@tanstack/react-router";
import { AppTopbar } from "@/components/app/app-topbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, ExternalLink, KeyRound } from "lucide-react";

export const Route = createFileRoute("/_authenticated/telegram-sessions")({
  component: TelegramSessionsPage,
});

function TelegramSessionsPage() {
  return (
    <div className="flex flex-col">
      <AppTopbar
        title="Telegram"
        subtitle="Hubungkan bot Telegram untuk menguji percakapan nyata."
      />
      <main className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-amber-500" />
              QR Telegram Sessions tidak dapat dipindai
            </CardTitle>
            <CardDescription>
              QR dan status sesi yang sebelumnya tampil di halaman ini hanyalah simulasi lokal,
              bukan autentikasi Telegram yang nyata.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Untuk menggunakan data Telegram sungguhan, hubungkan bot melalui Bot API. Buat bot
              dengan @BotFather, lalu masukkan tokennya di pengaturan Telegram. Koneksi bot
              menggunakan webhook HTTPS dan memang tidak memakai QR.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link to="/api-config/$section" params={{ section: "telegram" }}>
                  <KeyRound />
                  Buka pengaturan Telegram Bots
                </Link>
              </Button>
              <Button asChild variant="outline">
                <a href="https://t.me/BotFather" target="_blank" rel="noreferrer">
                  Buka @BotFather
                  <ExternalLink />
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
