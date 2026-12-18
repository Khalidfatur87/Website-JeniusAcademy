import { getTranslations } from "next-intl/server";
import { PlansEditor } from "@/components/admin/PlansEditor";
import { requireSuperAdmin } from "@/lib/cms/guard";
import { listLevels, listPlans } from "@/lib/cms/queries";

export default async function PlansPage() {
  const t = await getTranslations("admin");
  const s = await requireSuperAdmin();
  if (!s) return <p className="card p-8 text-muted">{t("superOnly")}</p>;
  const [levels, plans] = await Promise.all([listLevels(s.sb), listPlans(s.sb)]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl">{t("plans.title")}</h2>
        <p className="mt-1 text-sm text-muted">{t("plans.subtitle")}</p>
      </div>
      <PlansEditor levels={levels} plans={plans} />
    </div>
  );
}
