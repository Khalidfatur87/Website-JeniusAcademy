import { useLocale, useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import { TiltCard } from "@/components/ui/TiltCard";
import { tr, type Level } from "@/lib/content";
import { siteConfig } from "@/config/site";
import { Link } from "@/i18n/navigation";
import { formatDate, formatPrice } from "@/lib/format";
import { finalPrice, isDiscountActive, levelFromPrice, savingPercent, type Plan } from "@/lib/plans";
import { routes } from "@/lib/routes";
import { SubscribeCta } from "@/components/course/SubscribeCta";

const FEATURES = ["feature1", "feature2", "feature3", "feature4"] as const;

const sectionLabel = "text-xs font-semibold uppercase tracking-wider text-muted";

/**
 * Kartu harga satu jenjang. `plans` = paket aktif jenjang ini (sudah diurutkan);
 * kosong → memakai harga jenjang seperti sebelumnya.
 */
export function PricingCard({ level, plans = [] }: { level: Level; plans?: Plan[] }) {
  const locale = useLocale();
  const t = useTranslations("pricing");
  const common = useTranslations("common");
  const free = level.price === 0;
  const hasPlans = !free && plans.length > 0;
  // Satu paket bulanan → harga pasti; selain itu "Mulai" harga per bulan termurah.
  const single = hasPlans && plans.length === 1 && plans[0].months === 1 ? plans[0] : null;

  return (
    <TiltCard enabled={siteConfig.features.threeD} className="rounded-[var(--radius)]">
      <article
        className={`card relative flex h-full flex-col p-6 ${
          level.featured ? "ring-2 ring-brand shadow-glow" : ""
        }`}
      >
        {level.featured && (
          <span className="tilt-lift absolute -top-3.5 left-6 rounded-full bg-accent px-3 py-1 text-xs font-bold text-white">
            {t("popular")}
          </span>
        )}

        <h2 className="text-xl">{tr(level.name, locale)}</h2>
        <p className="mt-1 text-sm text-muted">{tr(level.tagline, locale)}</p>

        {hasPlans ? (
          <>
            <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
              {!single && <span className="text-sm text-muted">{t("from")}</span>}
              <span className="text-3xl font-bold">
                {formatPrice(single ? finalPrice(single) : levelFromPrice(level, plans), locale)}
              </span>
              <span className="text-sm text-muted">{common("perMonth")}</span>
              {single && finalPrice(single) < single.price && (
                <span className="text-sm text-muted line-through">{formatPrice(single.price, locale)}</span>
              )}
            </p>

            {!single && (
              <>
                <h3 className={`mt-6 ${sectionLabel}`}>{t("plansTitle")}</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {plans.map((p) => {
                    const price = finalPrice(p);
                    const saving = savingPercent(p);
                    return (
                      <li
                        key={p.id}
                        className={`rounded-xl bg-surface-2 px-3 py-2 ${p.featured ? "ring-2 ring-brand" : ""}`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold">
                            {tr(p.name, locale)}
                            <span className="font-normal text-muted"> · {t("planMonths", { count: p.months })}</span>
                          </span>
                          <span className="whitespace-nowrap font-bold">{formatPrice(price, locale)}</span>
                        </div>
                        {(p.featured || saving || price < p.price) && (
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            {p.featured && (
                              <span className="rounded-full bg-accent px-2 py-0.5 font-bold text-white">{t("best")}</span>
                            )}
                            {saving && <span className="font-semibold text-success">{t("save", { percent: saving })}</span>}
                            {price < p.price && (
                              <span className="text-muted line-through">{formatPrice(p.price, locale)}</span>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            {(() => {
              // Promo aktif yang berakhir paling cepat.
              const ends = plans
                .filter((p) => isDiscountActive(p) && p.discountEndsAt)
                .map((p) => p.discountEndsAt as string)
                .sort()[0];
              return ends ? (
                <p className="mt-2 text-xs font-semibold text-accent">{t("promoUntil", { date: formatDate(ends, locale) })}</p>
              ) : null;
            })()}
          </>
        ) : (
          <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
            <span className="text-3xl font-bold">
              {free ? common("free") : formatPrice(level.price, locale)}
            </span>
            {!free && <span className="text-sm text-muted">{common("perMonth")}</span>}
            {level.originalPrice && (
              <span className="text-sm text-muted line-through">
                {formatPrice(level.originalPrice, locale)}
              </span>
            )}
          </p>
        )}

        <h3 className={`mt-6 ${sectionLabel}`}>{t("subjects")}</h3>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {level.subjects.map((s) => (
            <li key={`${s.id}-${s.en}`} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium">
              {tr(s, locale)}
            </li>
          ))}
        </ul>

        <h3 className={`mt-6 ${sectionLabel}`}>{t("includes")}</h3>
        <ul className="mt-2 flex-1 space-y-2 text-sm">
          {FEATURES.map((f) => (
            <li key={f} className="flex items-start gap-2">
              <Icon name="check" size={16} className="mt-0.5 shrink-0 text-success" />
              {t(f)}
            </li>
          ))}
        </ul>

        <div className="mt-7">
          {free ? (
            <Link
              href={routes.coursesByLevel(level.id)}
              className={`btn w-full ${level.featured ? "btn-primary" : "btn-ghost"}`}
            >
              {t("startFree")}
            </Link>
          ) : (
            <div className="space-y-2">
              <SubscribeCta level={level} compact hidePlans primary={Boolean(level.featured)} />
              <Link
                href={routes.coursesByLevel(level.id)}
                className="block text-center text-sm font-semibold text-brand-ink hover:underline"
              >
                {t("tryFree")}
              </Link>
            </div>
          )}
        </div>
      </article>
    </TiltCard>
  );
}
