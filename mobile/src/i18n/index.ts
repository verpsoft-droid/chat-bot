import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as Localization from "expo-localization";
import { useAppStore } from "@/stores/appStore";

const common = {
  signIn: {
    id: "Masuk",
    en: "Sign in",
    es: "Iniciar sesión",
    fr: "Se connecter",
    pt: "Entrar",
    de: "Anmelden",
    ar: "تسجيل الدخول",
  },
  signOut: {
    id: "Keluar",
    en: "Sign out",
    es: "Cerrar sesión",
    fr: "Se déconnecter",
    pt: "Sair",
    de: "Abmelden",
    ar: "تسجيل الخروج",
  },
  dashboard: {
    id: "Dasbor",
    en: "Dashboard",
    es: "Panel",
    fr: "Tableau de bord",
    pt: "Painel",
    de: "Übersicht",
    ar: "لوحة التحكم",
  },
  inbox: {
    id: "Kotak masuk",
    en: "Inbox",
    es: "Bandeja",
    fr: "Boîte",
    pt: "Caixa",
    de: "Posteingang",
    ar: "صندوق الوارد",
  },
  offline: {
    id: "Luring — perubahan akan disinkronkan saat tersambung kembali",
    en: "Offline — changes will sync when you reconnect",
    es: "Sin conexión — los cambios se sincronizarán al reconectar",
    fr: "Hors ligne — les modifications se synchroniseront",
    pt: "Offline — as alterações serão sincronizadas",
    de: "Offline — Änderungen werden synchronisiert",
    ar: "غير متصل — ستتم المزامنة عند الاتصال",
  },
  welcomeBack: { id: "Selamat datang kembali{{name}}", en: "Welcome back{{name}}" },
  openTasks: { id: "Tugas terbuka", en: "Open tasks" },
  overdue: { id: "terlambat", en: "overdue" },
  todaysAppointments: { id: "Janji temu hari ini", en: "Today's appointments" },
  unreadConversations: { id: "Percakapan belum dibaca", en: "Unread conversations" },
  dealsWonThisMonth: { id: "Transaksi berhasil (bulan ini)", en: "Deals won (month)" },
  quickActions: { id: "Aksi cepat", en: "Quick actions" },
  performance: { id: "Kinerja", en: "Performance" },
  tasks: { id: "Tugas", en: "Tasks" },
  appointments: { id: "Janji temu", en: "Appointments" },
  conversations: { id: "Percakapan", en: "Conversations" },
  sales: { id: "Penjualan", en: "Sales" },
  reports: { id: "Laporan", en: "Reports" },
  settings: { id: "Pengaturan", en: "Settings" },
  profile: { id: "Profil", en: "Profile" },
  workspace: { id: "Ruang kerja", en: "Workspace" },
  role: { id: "Peran: {{role}}", en: "Role: {{role}}" },
  manageWorkspace: { id: "Kelola ruang kerja", en: "Manage workspace" },
  appearance: { id: "Tampilan", en: "Appearance" },
  darkModeTheme: { id: "Mode gelap & tema", en: "Dark mode & theme" },
  language: { id: "Bahasa", en: "Language" },
  changeDisplayLanguage: { id: "Ubah bahasa tampilan", en: "Change display language" },
  notifications: { id: "Notifikasi", en: "Notifications" },
  pushEmailInApp: { id: "Push, surel, dalam aplikasi", en: "Push, email, in-app" },
  searchConversations: { id: "Cari percakapan", en: "Search conversations" },
  all: { id: "Semua", en: "All" },
  assignedToMe: { id: "Ditugaskan kepada saya", en: "Assigned to me" },
  unassigned: { id: "Belum ditugaskan", en: "Unassigned" },
  statusOpen: { id: "Terbuka", en: "Open" },
  statusPending: { id: "Menunggu", en: "Pending" },
  statusResolved: { id: "Selesai", en: "Resolved" },
  statusSnoozed: { id: "Ditunda", en: "Snoozed" },
  channelWhatsApp: { id: "WhatsApp", en: "WhatsApp" },
  channelEmail: { id: "Surel", en: "Email" },
  channelInstagram: { id: "Instagram", en: "Instagram" },
  channelMessenger: { id: "Messenger", en: "Messenger" },
  channelSms: { id: "SMS", en: "SMS" },
  channelLiveChat: { id: "Obrolan langsung", en: "Live chat" },
  channelTelegram: { id: "Telegram", en: "Telegram" },
  offlineCachedConversations: {
    id: "Luring — menampilkan percakapan tersimpan",
    en: "Offline — showing cached conversations",
  },
  noConversations: { id: "Tidak ada percakapan", en: "No conversations" },
  resolve: { id: "Selesaikan", en: "Resolve" },
  assignMe: { id: "Tugaskan kepada saya", en: "Assign me" },
  noSubject: { id: "Tanpa subjek", en: "No subject" },
  welcomeBackTitle: { id: "Selamat datang kembali", en: "Welcome back" },
  signInWorkspace: { id: "Masuk ke ruang kerja WACRM Anda", en: "Sign in to your WACRM workspace" },
  passwordMode: { id: "Kata sandi", en: "Password" },
  magicLinkMode: { id: "Tautan masuk", en: "Magic link" },
  passwordLabel: { id: "Kata sandi", en: "Password" },
  sixDigitCode: { id: "Kode 6 digit", en: "6-digit code" },
  verifyCode: { id: "Verifikasi kode", en: "Verify code" },
  resendCode: { id: "Kirim ulang kode", en: "Resend code" },
  sendMagicLink: { id: "Kirim tautan masuk", en: "Send magic link" },
  rememberDevice: { id: "Ingat perangkat ini", en: "Remember this device" },
  displayLanguage: { id: "Bahasa tampilan", en: "Display language" },
  selected: { id: "Dipilih", en: "Selected" },
};

function buildResources() {
  const langs = ["id", "en", "es", "fr", "pt", "de", "ar"] as const;
  const out: Record<string, { translation: Record<string, string> }> = {};
  for (const l of langs) {
    const t: Record<string, string> = {};
    for (const [key, values] of Object.entries(common)) {
      const translations = values as Partial<Record<(typeof langs)[number], string>>;
      t[key] = translations[l] ?? translations.id ?? key;
    }
    out[l] = { translation: t };
  }
  return out;
}

const stored = useAppStore.getState().language;
const initial = stored || Localization.getLocales()[0]?.languageCode || "id";

void i18n.use(initReactI18next).init({
  compatibilityJSON: "v4",
  lng: initial,
  fallbackLng: "id",
  interpolation: { escapeValue: false },
  resources: buildResources(),
});

export const SUPPORTED_LANGUAGES: Array<{ code: string; label: string }> = [
  { code: "id", label: "Bahasa Indonesia" },
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "fr", label: "Français" },
  { code: "pt", label: "Português" },
  { code: "de", label: "Deutsch" },
  { code: "ar", label: "العربية" },
];

export function setLanguage(code: string) {
  useAppStore.getState().setLanguage(code);
  void i18n.changeLanguage(code);
}

export default i18n;
