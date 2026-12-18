"use client";

import clsx from "clsx";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { deletePlan, savePlan } from "@/lib/cms/actions";
import type { AdminLevel } from "@/lib/cms/queries";
import { tr, type L10n } from "@/lib/content";
import { formatPrice, fromLocalInput, toLocalInput } from "@/lib/format";
import {
  discountStatus,
  finalPrice,
  monthlyPrice,
  savingPercent,
  type DiscountStatus,
  type DiscountType,
  type Plan,
} from "@/lib/plans";
import { emptyL10n, Field, L10nInput, SaveStatus, type Status } from "./fields";

type Draft = {
  id: string;
  levelId: string;
  name: L10n;
  months: number;
  price: number;
  discountType: DiscountType;
  discountValue: string;
  startsAt: string;
  endsAt: string;
  featured: boolean;
  active: boolean;
  position: number;
};

const toDraft = (p: Plan): Draft => ({
  id: p.id,
  levelId: p.levelId,
  name: p.name,
  months: p.months,
  price: p.price,
  discountType: p.discountType,
  discountValue: p.discountType === "none" ? "" : String(p.discountValue),
  startsAt: toLocalInput(p.discountStartsAt),
  endsAt: toLocalInput(p.discountEndsAt),
  featured: p.featured,
  active: p.active,
  position: p.position,
});

/** Draft → Plan (untuk pratinjau harga & untuk disimpan). */
const toPlan = (d: Draft): Plan => ({
  id: d.id,
  levelId: d.levelId,
  name: d.name,
  months: d.months,
  price: d.price,
  discountType: d.discountType,
  discountValue: d.discountType === "none" ? 0 : Number(d.discountValue) || 0,
  discountStartsAt: d.discountType === "none" ? null : fromLocalInput(d.startsAt),
  discountEndsAt: d.discountType === "none" ? null : fromLocalInput(d.endsAt),
  featured: d.featured,
  active: d.active,
  position: d.position,
});

const STATUS_STYLE: Record<DiscountStatus, string> = {
  active: "bg-success/15 text-success",
  scheduled: "bg-accent/20 text-ink",
  ended: "bg-surface-2 text-muted",
  none: "bg-surface-2 text-muted",
};

function PlanCard({
  initial,
  color,
  onDone,
}: {
  initial: Draft;
  color: string;
  onDone?: () => void;
}) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [d, setD] = useState(initial);
  const [status, setStatus] = useState<Status>("idle");
  const [pending, start] = useTransition();
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const isNew = !d.id;

  const plan = toPlan(d);
  const state = discountStatus(plan);
  const saving = savingPercent(plan);

  const save = () => {
    setStatus("saving");
    start(async () => {
      const result = await savePlan(plan);
      setStatus(result);
      if (result.ok) {
        onDone?.();
        router.refresh();
      }
    });
  };

  const remove = () => {
    if (!window.confirm(t("plans.confirmDelete", { name: tr(d.name, locale) || "-" }))) return;
    start(async () => {
      const result = await deletePlan(d.id);
      setStatus(result);
      if (result.ok) router.refresh();
    });
  };

  return (
    <div
      className={clsx("card space-y-5 p-6", !d.active && "opacity-70")}
      style={{ borderLeft: `4px solid ${color}` }}
    >
      <L10nInput
        label={t("plans.name")}
        value={d.name}
        onChange={(name) => set({ name })}
        placeholder={t("plans.namePlaceholder")}
        required
      />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <Field label={t("plans.months")} htmlFor={`${id}-months`} hint={t("plans.monthsHint")}>
          <input
            id={`${id}-months`}
            type="number"
            min={1}
            max={36}
            className="field"
            value={d.months}
            onChange={(e) => set({ months: Number(e.target.value) })}
          />
        </Field>
        <Field label={t("plans.price")} htmlFor={`${id}-price`} hint={t("plans.priceHint")}>
          <input
            id={`${id}-price`}
            type="number"
            min={0}
            step={1000}
            className="field"
            value={d.price}
            onChange={(e) => set({ price: Number(e.target.value) })}
          />
        </Field>
        <Field label={t("course.position")} htmlFor={`${id}-pos`}>
          <input
            id={`${id}-pos`}
            type="number"
            className="field"
            value={d.position}
            onChange={(e) => set({ position: Number(e.target.value) })}
          />
        </Field>
      </div>

      <fieldset className="space-y-4 rounded-2xl bg-surface-2 p-4">
        <legend className="sr-only">{t("plans.discount")}</legend>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label={t("plans.discountType")} htmlFor={`${id}-dtype`}>
            <select
              id={`${id}-dtype`}
              className="field"
              value={d.discountType}
              onChange={(e) => set({ discountType: e.target.value as DiscountType })}
            >
              <option value="none">{t("plans.discountNone")}</option>
              <option value="percent">{t("plans.discountPercent")}</option>
              <option value="amount">{t("plans.discountAmount")}</option>
            </select>
          </Field>
          {d.discountType !== "none" && (
            <Field
              label={d.discountType === "percent" ? t("plans.valuePercent") : t("plans.valueAmount")}
              htmlFor={`${id}-dval`}
            >
              <input
                id={`${id}-dval`}
                type="number"
                min={1}
                max={d.discountType === "percent" ? 100 : d.price}
                step={d.discountType === "percent" ? 1 : 1000}
                className="field"
                value={d.discountValue}
                onChange={(e) => set({ discountValue: e.target.value })}
              />
            </Field>
          )}
        </div>
        {d.discountType !== "none" && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label={t("plans.startsAt")} htmlFor={`${id}-start`} hint={t("plans.periodHint")}>
              <input
                id={`${id}-start`}
                type="datetime-local"
                className="field"
                value={d.startsAt}
                onChange={(e) => set({ startsAt: e.target.value })}
              />
            </Field>
            <Field label={t("plans.endsAt")} htmlFor={`${id}-end`}>
              <input
                id={`${id}-end`}
                type="datetime-local"
                className="field"
                value={d.endsAt}
                onChange={(e) => set({ endsAt: e.target.value })}
              />
            </Field>
          </div>
        )}
      </fieldset>

      {/* Pratinjau harga seperti yang dilihat siswa saat ini. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className={clsx("rounded-full px-2.5 py-1 text-xs font-bold", STATUS_STYLE[state])}>
          {t(`plans.status.${state}`)}
        </span>
        <span>
          {t("plans.preview")}{" "}
          <strong className="text-base">{formatPrice(finalPrice(plan), locale)}</strong>
          {finalPrice(plan) < d.price && (
            <span className="ml-2 text-muted line-through">{formatPrice(d.price, locale)}</span>
          )}
        </span>
        {d.months > 1 && (
          <span className="text-muted">
            ≈ {formatPrice(monthlyPrice(plan), locale)} {t("plans.perMonth")}
          </span>
        )}
        {saving && <span className="font-semibold text-success">{t("plans.saving", { percent: saving })}</span>}
      </div>

      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={d.active}
            onChange={(e) => set({ active: e.target.checked })}
            className="size-4 accent-[var(--brand)]"
          />
          <span className="font-medium">{t("plans.active")}</span>
        </label>
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={d.featured}
            onChange={(e) => set({ featured: e.target.checked })}
            className="size-4 accent-[var(--brand)]"
          />
          <span className="font-medium">{t("plans.featured")}</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={pending} className="btn btn-primary">
          {isNew ? t("plans.create") : t("save")}
        </button>
        {isNew ? (
          <button type="button" onClick={onDone} disabled={pending} className="btn btn-ghost">
            {t("cancel")}
          </button>
        ) : (
          <button type="button" onClick={remove} disabled={pending} className="btn btn-ghost text-danger">
            {t("delete")}
          </button>
        )}
        <SaveStatus status={status} />
      </div>
    </div>
  );
}

function LevelPlans({ level, plans }: { level: AdminLevel; plans: Plan[] }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const [adding, setAdding] = useState(false);
  const nextPosition = plans.reduce((m, p) => Math.max(m, p.position + 1), 0);

  return (
    <section aria-labelledby={`lv-${level.id}`} className="space-y-4">
      <h3 id={`lv-${level.id}`} className="flex items-center gap-2 text-lg">
        <span aria-hidden="true" className="size-3 rounded-full" style={{ background: level.color }} />
        {tr(level.name, locale)}
        <span className="text-sm font-normal text-muted">
          · {t("plans.basePrice", { price: formatPrice(level.price, locale) })}
        </span>
      </h3>

      {plans.length === 0 && !adding && <p className="text-sm text-muted">{t("plans.empty")}</p>}

      {plans.map((p) => (
        // key menyertakan data supaya form dimuat ulang setelah tersimpan.
        <PlanCard key={`${p.id}-${JSON.stringify(p)}`} initial={toDraft(p)} color={level.color} />
      ))}

      {adding ? (
        <PlanCard
          color={level.color}
          onDone={() => setAdding(false)}
          initial={{
            id: "",
            levelId: level.id,
            name: emptyL10n(),
            months: 1,
            price: level.price,
            discountType: "none",
            discountValue: "",
            startsAt: "",
            endsAt: "",
            featured: false,
            active: true,
            position: nextPosition,
          }}
        />
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="btn btn-ghost">
          + {t("plans.add")}
        </button>
      )}
    </section>
  );
}

export function PlansEditor({ levels, plans }: { levels: AdminLevel[]; plans: Plan[] }) {
  const t = useTranslations("admin");
  // Paket hanya untuk jenjang berbayar; jenjang gratis tetap tampil bila sudah punya paket.
  const shown = levels.filter((l) => l.price > 0 || plans.some((p) => p.levelId === l.id));

  if (!shown.length) return <p className="card p-8 text-muted">{t("plans.noPaidLevels")}</p>;
  return (
    <div className="space-y-10">
      {shown.map((l) => (
        <LevelPlans key={l.id} level={l} plans={plans.filter((p) => p.levelId === l.id)} />
      ))}
    </div>
  );
}
