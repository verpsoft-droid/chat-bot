import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AppTopbar } from "@/components/app/app-topbar";
import { ActionBar } from "@/components/app/action-bar";
import {
  ArrowLeft,
  Mail,
  Phone,
  Pencil,
  Star,
  Archive,
  ArchiveRestore,
  Trash2,
  Globe,
  Cake,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  useContact,
  useContactsRealtime,
  useUpdateContact,
  useDeleteContact,
  contactDisplayName,
  contactInitials,
} from "@/hooks/use-contacts";
import { ContactFormDialog } from "@/components/app/contacts/contact-form-dialog";
import { ActivityTimeline } from "@/components/app/timeline/activity-timeline";
import { PermissionGate } from "@/components/app/permission-gate";
import { useCanAct } from "@/hooks/use-permissions";

export const Route = createFileRoute("/_authenticated/contacts/$contactId")({
  staticData: { breadcrumb: "Kontak" },
  head: () => ({ meta: [{ title: "Kontak" }] }),
  component: ContactDetailPage,
});

function ContactDetailPage() {
  const { t } = useTranslation();
  useContactsRealtime();
  const { contactId } = Route.useParams();
  // `isPending` (not `isLoading`) so the page shows a loader while the query is
  // still disabled waiting for the active workspace — otherwise a hard refresh
  // flashes "Contact not found" before the workspace resolves.
  const { data: contact, isPending } = useContact(contactId);
  const update = useUpdateContact();
  const del = useDeleteContact();
  const canDelete = useCanAct("contacts.delete");
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const navigate = Route.useNavigate();

  const patchContact = async (patch: Record<string, unknown>, success: string) => {
    if (!contact || update.isPending) return;
    try {
      await update.mutateAsync({ id: contact.id, patch: patch as never });
      toast.success(success);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("contacts.couldNotUpdateContact"));
    }
  };

  if (isPending) {
    return (
      <>
        <AppTopbar title={t("contacts.title")} />
        <main className="p-6 text-sm text-muted-foreground">{t("contacts.loading")}</main>
      </>
    );
  }
  if (!contact) {
    return (
      <>
        <AppTopbar title={t("contacts.contactNotFound")} />
        <main className="p-8 text-sm text-muted-foreground">
          {t("contacts.contactNotFound")}.{" "}
          <Link to="/contacts" className="text-accent hover:underline">
            {t("contacts.backToContacts")}
          </Link>
        </main>
      </>
    );
  }

  const name = contactDisplayName(contact);

  return (
    <>
      <AppTopbar
        title={name}
        subtitle={contact.job_title ?? undefined}
        actions={
          <div className="hidden md:block">
            <ActionBar
              primary={[
                <Button key="edit" size="sm" onClick={() => setEditing(true)}>
                  <Pencil className="w-4 h-4 " /> {t("contacts.edit")}
                </Button>,
                <Button
                  key="favorite"
                  size="sm"
                  variant="ghost"
                  disabled={update.isPending}
                  onClick={() =>
                    patchContact(
                      { is_favorite: !contact.is_favorite },
                      contact.is_favorite
                        ? t("contacts.favoriteRemoved")
                        : t("contacts.favoriteAdded"),
                    )
                  }
                >
                  <Star
                    className={`w-4 h-4 mr-1 ${contact.is_favorite ? "fill-yellow-500 text-yellow-500" : ""}`}
                  />{" "}
                  {t("contacts.favorite")}
                </Button>,
              ]}
              overflow={[
                <DropdownMenuItem
                  key="archive"
                  disabled={update.isPending}
                  onClick={() =>
                    patchContact(
                      { is_archived: !contact.is_archived },
                      contact.is_archived
                        ? t("contacts.contactRestored")
                        : t("contacts.contactArchived"),
                    )
                  }
                >
                  {contact.is_archived ? (
                    <>
                      <ArchiveRestore className="w-4 h-4 mr-2" /> {t("contacts.restore")}
                    </>
                  ) : (
                    <>
                      <Archive className="w-4 h-4 mr-2" /> {t("contacts.archive")}
                    </>
                  )}
                </DropdownMenuItem>,
                <PermissionGate key="delete" permission="contacts.delete">
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="w-4 h-4 mr-2" /> {t("contacts.delete")}
                  </DropdownMenuItem>
                </PermissionGate>,
              ]}
            />
          </div>
        }
      />
      <main className="p-6 space-y-6 max-w-7xl w-full mx-auto">
        <Link
          to="/contacts"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> {t("contacts.backToContacts")}
        </Link>

        <div className="rounded-control border border-border bg-surface p-6 flex flex-col sm:flex-row items-start gap-4">
          <Avatar className="w-16 h-16">
            {contact.avatar_url && <AvatarImage src={contact.avatar_url} />}
            <AvatarFallback className="text-lg">{contactInitials(contact)}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-xl font-semibold">{name}</h1>
              {contact.is_favorite && <Star className="w-4 h-4 fill-yellow-500 text-yellow-500" />}
              {contact.is_archived && <Badge variant="outline">{t("contacts.archived")}</Badge>}
              {contact.do_not_contact && (
                <Badge variant="destructive">{t("contacts.doNotContactStatus")}</Badge>
              )}
            </div>
            {contact.job_title && (
              <p className="text-sm text-muted-foreground">
                {contact.job_title}
                {contact.department ? ` · ${contact.department}` : ""}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(contact.tags ?? []).map((t) => (
                <Badge key={t} variant="secondary">
                  {t}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <Card title={t("contacts.tabs.contact")}>
            {(contact.emails ?? []).map((e, i) => (
              <ItemRow
                key={`e-${i}`}
                icon={<Mail className="w-3.5 h-3.5" />}
                label={translateContactLabel(e.label ?? "email", t)}
                value={e.email}
                primary={e.is_primary}
              />
            ))}
            {(!contact.emails || contact.emails.length === 0) && contact.email && (
              <ItemRow
                icon={<Mail className="w-3.5 h-3.5" />}
                label={t("contacts.emailLabel")}
                value={contact.email}
              />
            )}
            {(contact.phones ?? []).map((p, i) => (
              <ItemRow
                key={`p-${i}`}
                icon={<Phone className="w-3.5 h-3.5" />}
                label={translateContactLabel(p.label ?? "phone", t)}
                value={p.number}
                primary={p.is_primary}
              />
            ))}
            {(!contact.phones || contact.phones.length === 0) && contact.phone && (
              <ItemRow
                icon={<Phone className="w-3.5 h-3.5" />}
                label={t("contacts.phoneLabel")}
                value={contact.phone}
              />
            )}
            {contact.whatsapp && (
              <ItemRow
                icon={<Phone className="w-3.5 h-3.5" />}
                label={t("contacts.fields.whatsapp")}
                value={contact.whatsapp}
              />
            )}
            {contact.website && (
              <ItemRow
                icon={<Globe className="w-3.5 h-3.5" />}
                label={t("contacts.websiteLabel")}
                value={contact.website}
              />
            )}
            {contact.birthday && (
              <ItemRow
                icon={<Cake className="w-3.5 h-3.5" />}
                label={t("contacts.birthdayLabel")}
                value={contact.birthday}
              />
            )}
          </Card>

          <Card title={t("contacts.crm")}>
            <KV
              k={t("contacts.lifecycle")}
              v={translateContactValue(contact.lifecycle_stage, t, "lifecycleValues")}
            />
            <KV
              k={t("contacts.fields.leadStatus")}
              v={translateContactValue(contact.lead_status, t, "statusValues")}
            />
            <KV
              k={t("contacts.fields.customerStatus")}
              v={translateContactValue(contact.customer_status, t, "statusValues")}
            />
            <KV k={t("contacts.source")} v={contact.source ?? "—"} />
            <KV k={t("contacts.timezone")} v={contact.timezone ?? "—"} />
            <KV k={t("contacts.locale")} v={contact.locale ?? "—"} />
          </Card>

          {contact.address && Object.values(contact.address).some(Boolean) && (
            <Card title={t("contacts.address")}>
              <p className="text-sm text-muted-foreground">
                {[
                  contact.address.line1,
                  contact.address.line2,
                  contact.address.city,
                  contact.address.state,
                  contact.address.postal_code,
                  contact.address.country,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </Card>
          )}

          {contact.custom_fields && Object.keys(contact.custom_fields).length > 0 && (
            <Card title={t("contacts.customFields")}>
              {Object.entries(contact.custom_fields).map(([k, v]) => (
                <KV key={k} k={k} v={String(v)} />
              ))}
            </Card>
          )}

          {contact.notes && (
            <Card title={t("contacts.notes")} full>
              <p className="text-sm whitespace-pre-wrap text-muted-foreground">{contact.notes}</p>
            </Card>
          )}
        </div>

        <div className="mt-6">
          <ActivityTimeline entityType="contact" entityId={contact.id} />
        </div>
      </main>

      <ContactFormDialog open={editing} onOpenChange={setEditing} contact={contact} />

      <AlertDialog
        open={confirmDelete}
        onOpenChange={(v) => {
          if (!v && del.isPending) return;
          setConfirmDelete(v);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("contacts.deleteQuestion", { label: name })}</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={del.isPending}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={del.isPending}
              onClick={async (e) => {
                e.preventDefault(); // keep the dialog open until the delete resolves
                if (del.isPending) return;
                if (!canDelete) return;
                try {
                  await del.mutateAsync({ id: contact.id });
                  toast.success(t("contacts.deletedOne"));
                  setConfirmDelete(false);
                  navigate({ to: "/contacts" });
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : t("contacts.couldNotDelete"));
                }
              }}
            >
              {del.isPending ? t("contacts.deletePending") : t("contacts.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function translateContactLabel(label: string, t: ReturnType<typeof useTranslation>["t"]): string {
  const key = label.toLowerCase();
  const labels: Record<string, string> = {
    email: t("contacts.emailLabel"),
    phone: t("contacts.phoneLabel"),
    whatsapp: t("contacts.fields.whatsapp"),
    website: t("contacts.websiteLabel"),
    birthday: t("contacts.birthdayLabel"),
  };
  return labels[key] ?? label;
}

function translateContactValue(
  value: string | null | undefined,
  t: ReturnType<typeof useTranslation>["t"],
  namespace: "lifecycleValues" | "statusValues",
): string {
  if (!value) return "—";
  const key = value.toLowerCase();
  return t(`contacts.${namespace}.${key}`, { defaultValue: value });
}

function Card({
  title,
  children,
  full,
}: {
  title: string;
  children: React.ReactNode;
  full?: boolean;
}) {
  return (
    <div
      className={`rounded-control border border-border bg-surface p-4 space-y-2 ${full ? "md:col-span-2" : ""}`}
    >
      <h3 className="text-xs font-medium  text-muted-foreground">{title}</h3>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function ItemRow({
  icon,
  label,
  value,
  primary,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  primary?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-xs text-muted-foreground w-16 shrink-0 truncate">{label}</span>
      <span className="truncate">{value}</span>
      {primary && (
        <Badge variant="outline" className="ml-auto text-[11px]">
          primary
        </Badge>
      )}
    </div>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between text-sm gap-3">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right truncate">{v}</span>
    </div>
  );
}
