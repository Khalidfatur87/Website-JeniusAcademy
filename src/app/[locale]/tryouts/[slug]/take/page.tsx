import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TryoutRunner } from "@/components/tryout/TryoutRunner";
import { tr } from "@/lib/content";
import { getTryout, getTryouts } from "@/lib/content-server";
import { routing } from "@/i18n/routing";

type Props = { params: Promise<{ locale: string; slug: string }> };

// Sama dengan halaman detail try-out: dibangun statis lalu diperbarui tiap 5 menit.
// Tanpa generateStaticParams halaman ini dirender ulang (dan query ke Supabase) di setiap request.
// Aman di-cache: hanya info publik try-out; soal dimuat di browser lewat RPC start_tryout.
export const revalidate = 300;

export async function generateStaticParams() {
  const tryouts = await getTryouts();
  return routing.locales.flatMap((locale) => tryouts.map((x) => ({ locale, slug: x.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const x = await getTryout(slug);
  const t = await getTranslations({ locale, namespace: "tryout" });
  return { title: x ? t("takeTitle", { title: tr(x.title, locale) }) : t("title"), robots: { index: false } };
}

export default async function TakeTryoutPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const x = await getTryout(slug);
  if (!x) notFound();
  return <TryoutRunner tryout={x} />;
}
