import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  useMergeContacts,
  type ContactRow,
  contactDisplayName,
  primaryEmail,
  primaryPhone,
} from "@/hooks/use-contacts";
import { useTranslation } from "react-i18next";

export function ContactMergeDialog({
  open,
  onOpenChange,
  contacts,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  contacts: ContactRow[];
}) {
  const { t } = useTranslation();
  const [primaryId, setPrimaryId] = useState<string>(contacts[0]?.id ?? "");
  const merge = useMergeContacts();

  const run = async () => {
    try {
      const dupes = contacts.filter((c) => c.id !== primaryId).map((c) => c.id);
      await merge.mutateAsync({ primaryId, duplicateIds: dupes });
      toast.success(t("contacts.merged", { count: dupes.length + 1 }));
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("contacts.mergeFailed"));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && merge.isPending) return;
        onOpenChange(v);
      }}
    >
      <DialogContent
        onEscapeKeyDown={(e) => {
          if (merge.isPending) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (merge.isPending) e.preventDefault();
        }}
        onInteractOutside={(e) => {
          if (merge.isPending) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("contacts.mergeTitle", { count: contacts.length })}</DialogTitle>
          <DialogDescription>{t("contacts.mergeDescription")}</DialogDescription>
        </DialogHeader>

        <RadioGroup value={primaryId} onValueChange={setPrimaryId} className="space-y-2 mt-2">
          {contacts.map((c) => (
            <label
              key={c.id}
              htmlFor={`merge-${c.id}`}
              className="flex items-start gap-3 border rounded-control p-3 cursor-pointer hover:bg-muted/40"
            >
              <RadioGroupItem id={`merge-${c.id}`} value={c.id} className="mt-1" />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{contactDisplayName(c)}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {primaryEmail(c) ?? "—"} · {primaryPhone(c) ?? "—"}
                </p>
              </div>
            </label>
          ))}
        </RadioGroup>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={merge.isPending}>
            {t("contacts.cancel")}
          </Button>
          <Button onClick={run} disabled={merge.isPending || !primaryId}>
            {t("contacts.mergeAction")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
