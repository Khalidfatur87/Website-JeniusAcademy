"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { SubscribeCta } from "@/components/course/SubscribeCta";
import { siteConfig } from "@/config/site";
import { Link } from "@/i18n/navigation";
import { activeSubscription } from "@/lib/access";
import { useAuth } from "@/lib/auth";
import { tr, type Level } from "@/lib/content";
import { formatDate, formatPrice } from "@/lib/format";
import { finalPrice, savingPercent, type Plan } from "@/lib/plans";
import { routes } from "@/lib/routes";
import { useSubscriptions } from "@/lib/user-data";
import { SandboxNotice } from "./SandboxNotice";

const ERRORS = ["notSignedIn", "notConfigured", "invalid", "alreadyForever", "rateLimited", "generic"] as const;
type CheckoutError = (typeof ERRORS)[number];

/** Pilih paket satu jenjang → halaman bayar Midtrans. Harga akhir dihitung ulang di server. */
export function CheckoutForm({ level, plans }: { level: Level; plans: Plan[] }) {
  const t = useTranslations("checkout");
  const p = useTranslations("pricing");
  const locale = useLocale();
  const { user, ready } = useAuth();
  const subs = useSubscriptions();
  const [planId, setPlanId] = useState((plans.find((x) => x.featured) ?? plans[0])?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CheckoutError | null>(null);

  const plan = plans.find((x) => x.id === planId);
  const current = activeSubscription(subs.value, level.id);
  const coursesLink = (
    <Link href={routes.coursesByLevel(level.id)} className="btn btn-primary">
      {t("openCourses")}
    </Link>
  );

  if (level.price === 0 || (current && current.expiresAt === null)) {
    return (
      <div className="card space-y-4 p-6">
        <p>{level.price === 0 ? t("free") : t("alreadyForever")}</p>
        {coursesLink}
      </div>
    );
  }
  if (!plan || siteConfig.payments.mode === "off") {
    return (
      <div className="card space-y-4 p-6">
        <p>{t("noPlans")}</p>
        <SubscribeCta level={level} manual />
      </div>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planId: plan.id, locale }),
      });
      const body = (await res.json()) as { url?: string; error?: string };
      if (body.url) {
        // Tombol tetap nonaktif sampai browser berpindah halaman.
        window.location.assign(body.url);
        return;
      }
      setError(ERRORS.find((x) => x === body.error) ?? "generic");
    } catch {
      setError("generic");
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <SandboxNotice />

      <fieldset className="space-y-3">
        <legend className="mb-3 text-lg font-bold">{t("choose")}</legend>
        {plans.map((x) => {
          const saving = savingPercent(x);
          const price = finalPrice(x);
          return (
            <label
              key={x.id}
              className="card flex cursor-pointer items-center gap-4 p-4 has-checked:ring-2 has-checked:ring-brand"
            >
              <input
                type="radio"
                name="plan"
                value={x.id}
                checked={x.id === plan.id}
                onChange={() => setPlanId(x.id)}
                className="size-4 accent-brand"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{tr(x.name, locale)}</span>
                <span className="block text-sm text-muted">
                  {t("months", { count: x.months })}
                  {saving && <span className="font-semibold text-success"> · {p("save", { percent: saving })}</span>}
                </span>
              </span>
              <span className="text-right">
                <span className="block font-bold">{formatPrice(price, locale)}</span>
                {price < x.price && (
                  <span className="block text-xs text-muted line-through">{formatPrice(x.price, locale)}</span>
                )}
              </span>
            </label>
          );
        })}
      </fieldset>

      {current?.expiresAt && (
        <p className="text-sm text-muted">{t("activeUntil", { date: formatDate(current.expiresAt, locale) })}</p>
      )}

      <div className="card flex items-baseline justify-between p-4">
        <span className="font-semibold">{t("total")}</span>
        <span className="text-2xl font-bold">{formatPrice(finalPrice(plan), locale)}</span>
      </div>

      {ready && !user ? (
        <div className="space-y-3">
          <p className="text-sm text-muted">{t("loginFirst")}</p>
          <Link
            href={{ pathname: routes.login, query: { next: `/${locale}${routes.checkout(level.id)}` } }}
            className="btn btn-primary btn-lg w-full"
          >
            {t("login")}
          </Link>
        </div>
      ) : (
        <button type="submit" disabled={busy || !ready} className="btn btn-primary btn-lg w-full">
          {busy ? t("paying") : t("pay")}
        </button>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {t(`errors.${error}`)}
        </p>
      )}
    </form>
  );
}
