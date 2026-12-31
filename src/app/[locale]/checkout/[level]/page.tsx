import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { tr } from "@/lib/content";
import { getLevels, getPlans } from "@/lib/content-server";
import { finalPrice, plansForLevel } from "@/lib/plans";

type Props = { params: Promise<{ locale: string; level: string }> };

export const revalidate = 300;

const findLevel = async (id: string) => (await getLevels()).find((l) => l.id === id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, level: id } = await params;
  const level = await findLevel(id);
  if (!level) return {};
  const t = await getTranslations({ locale, namespace: "checkout" });
  return { title: t("title", { level: tr(level.name, locale) }), robots: { index: false } };
}

export default async function CheckoutPage({ params }: Props) {
  const { locale, level: id } = await params;
  setRequestLocale(locale);
  const [level, plans] = await Promise.all([findLevel(id), getPlans()]);
  if (!level) notFound();
  const t = await getTranslations("checkout");

  return (
    <>
      <PageHeader title={t("title", { level: tr(level.name, locale) })} subtitle={t("subtitle")} />
      <div className="container-page section max-w-2xl">
        <CheckoutForm level={level} plans={plansForLevel(plans, level.id).filter((p) => finalPrice(p) > 0)} />
      </div>
    </>
  );
}
