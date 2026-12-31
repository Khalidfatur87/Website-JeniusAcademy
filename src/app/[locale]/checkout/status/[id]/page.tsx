import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrderStatus } from "@/components/checkout/OrderStatus";
import { PageHeader } from "@/components/ui/PageHeader";

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkout" });
  return { title: t("statusTitle"), robots: { index: false } };
}

/** Halaman tujuan setelah siswa selesai di halaman bayar Midtrans. */
export default async function OrderStatusPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("checkout");

  return (
    <>
      <PageHeader title={t("statusTitle")} />
      <div className="container-page section max-w-2xl">
        <OrderStatus orderId={id} />
      </div>
    </>
  );
}
