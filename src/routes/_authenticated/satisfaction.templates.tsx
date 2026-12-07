import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { listTemplates, useTemplate } from "@/lib/satisfaction/satisfaction.functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/satisfaction/templates")({
  component: TemplatesPage,
});

type Tpl = {
  id: string;
  name: string;
  description: string | null;
  survey_type: string;
  category: string | null;
  icon: string | null;
  is_system: boolean;
  usage_count: number;
};

const translateTemplateName = (name: string) => {
  const names: Record<string, string> = {
    "Agent Rating": "Penilaian Agen",
    "CES — Effort Score": "CES — Skor Usaha",
    "Emoji Pulse": "Survei Emoji",
    "NPS — Product Loyalty": "NPS — Loyalitas Produk",
    "Post-Purchase Feedback": "Masukan Setelah Pembelian",
    "Post-Ticket CSAT": "CSAT Setelah Tiket",
  };
  return names[name] ?? name;
};

const translateTemplateDescription = (description: string | null) => {
  const descriptions: Record<string, string> = {
    "Rate the agent who helped you.": "Nilai agen yang membantu Anda.",
    "Measures how easy it was to get help.": "Mengukur kemudahan Anda mendapatkan bantuan.",
    "Quick emoji reaction survey.": "Survei cepat menggunakan emoji.",
    "Standard 0–10 NPS question with reason.": "Pertanyaan NPS standar 0–10 beserta alasannya.",
    "Rating + written review after order.": "Penilaian dan ulasan tertulis setelah pesanan.",
    "Classic 5-star rating sent after ticket resolution.": "Penilaian 5 bintang klasik setelah tiket selesai.",
  };
  return description ? descriptions[description] ?? description : "";
};

const translateTemplateCategory = (category: string) => {
  const categories: Record<string, string> = {
    agent: "agen",
    ecommerce: "niaga elektronik",
    product: "produk",
    pulse: "ringkas",
    support: "dukungan",
  };
  return categories[category] ?? category;
};

function TemplatesPage() {
  const listFn = useServerFn(listTemplates);
  const executeTemplateFn = useServerFn(useTemplate);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["satisfaction-templates"], queryFn: () => listFn() });
  const use = useMutation({
    mutationFn: (id: string) => executeTemplateFn({ data: { template_id: id } }),
    onSuccess: () => {
      toast.success("Survei berhasil dibuat dari templat");
      qc.invalidateQueries({ queryKey: ["satisfaction-surveys"] });
      navigate({ to: "/satisfaction" });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const list = data as unknown as Tpl[];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Templat survei</h2>
        <p className="text-sm text-muted-foreground">
          Mulai dari preset yang telah teruji atau simpan templat Anda sendiri.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {list.map((t) => (
          <Card key={t.id}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                {translateTemplateName(t.name)}
                <Badge variant="outline" className="uppercase text-xs">
                  {t.survey_type}
                </Badge>
                {t.is_system && (
                  <Badge variant="secondary" className="text-xs">
                    Sistem
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{translateTemplateDescription(t.description)}</p>
              <div className="flex items-center justify-between">
                {t.category && (
                  <Badge variant="outline" className="text-xs">
                    {translateTemplateCategory(t.category)}
                  </Badge>
                )}
                <span className="text-xs text-muted-foreground">Digunakan {t.usage_count} ×</span>
              </div>
              <Button size="sm" className="w-full" onClick={() => use.mutate(t.id)}>
                Gunakan templat
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
