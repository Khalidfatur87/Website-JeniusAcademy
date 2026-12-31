"use client";

import clsx from "clsx";
import { useLocale, useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/Avatar";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import { avatarUrl } from "@/lib/auth";
import type { XpRow } from "@/lib/engagement-client";
import { XP_RULES } from "@/lib/gamification";
import { routes } from "@/lib/routes";

/** Emas, perak, perunggu. Teksnya selalu gelap supaya terbaca di kedua tema. */
const MEDAL: Record<number, string> = { 1: "#f5b82e", 2: "#c3cedb", 3: "#dc9a66" };
/** Urutan & tinggi podium: juara 1 di tengah dan paling tinggi. */
const PODIUM = ["order-2 py-6", "order-1 mt-8 py-5", "order-3 mt-8 py-5"];

const RULES: { key: keyof typeof XP_RULES; icon: IconName }[] = [
  { key: "lesson", icon: "book" },
  { key: "quizCorrect", icon: "check" },
  { key: "practiceCorrect", icon: "target" },
  { key: "tryout", icon: "clock" },
  { key: "certificate", icon: "award" },
];

function RankBadge({ rank }: { rank: number }) {
  const t = useTranslations("leaderboard");
  const medal = MEDAL[rank];
  return (
    <span
      className={clsx(
        "grid h-8 min-w-8 shrink-0 place-items-center rounded-full px-1 text-sm font-bold tabular-nums",
        medal ? "text-[#0b1b33]" : "text-muted",
      )}
      style={medal ? { background: medal } : undefined}
    >
      <span className="sr-only">{t("rank", { rank })}</span>
      <span aria-hidden="true">{rank}</span>
    </span>
  );
}

function YouTag() {
  const t = useTranslations("leaderboard");
  return (
    <span className="shrink-0 rounded-full bg-brand-strong px-2 py-0.5 text-xs font-semibold text-on-brand">
      {t("you")}
    </span>
  );
}

/** Posisi pengguna, podium tiga besar, lalu sisanya sebagai daftar. */
export function LeaderboardPanel({ rows }: { rows: XpRow[] }) {
  const t = useTranslations("leaderboard");
  const locale = useLocale();
  const xp = (n: number) => t("xp", { xp: n.toLocaleString(locale) });

  if (rows.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-4 px-6 py-12 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-surface-2 text-brand-ink">
          <Icon name="award" size={28} />
        </span>
        <p className="text-muted">{t("empty")}</p>
        <Link href={routes.courses} className="btn btn-primary">
          {t("startLearning")}
        </Link>
      </div>
    );
  }

  const me = rows.find((r) => r.isMe);
  // Podium butuh tiga orang; kurang dari itu cukup daftar biasa.
  const top = rows.length >= 3 ? rows.slice(0, 3) : [];
  const rest = rows.slice(top.length);

  return (
    <div className="space-y-6">
      <div className="card flex items-center justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <p className="text-sm text-muted">{t("yourPosition")}</p>
          <p className={me ? "text-2xl font-bold" : "font-medium"}>{me ? `#${me.rank}` : t("notRanked")}</p>
        </div>
        {me && <p className="shrink-0 text-lg font-bold text-brand-ink">{xp(me.xp)}</p>}
      </div>

      {top.length > 0 && (
        <ol className="grid grid-cols-3 gap-2 sm:gap-4">
          {top.map((r, i) => (
            <li
              key={i}
              className={clsx(
                "card flex min-w-0 flex-col items-center gap-2 border-t-4 px-2 text-center sm:px-4",
                PODIUM[i],
                r.isMe && "bg-brand/10",
              )}
              style={{ borderTopColor: MEDAL[r.rank] }}
            >
              <div className="relative mb-4">
                <Avatar name={r.name} src={avatarUrl(r.avatarPath)} size={i === 0 ? "size-20" : "size-16"} />
                <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 rounded-full ring-4 ring-surface">
                  <RankBadge rank={r.rank} />
                </span>
              </div>
              <p className="line-clamp-2 w-full break-words text-sm font-semibold leading-snug sm:text-base">{r.name}</p>
              {r.isMe && <YouTag />}
              <p className="text-sm font-bold text-brand-ink">{xp(r.xp)}</p>
            </li>
          ))}
        </ol>
      )}

      {rest.length > 0 && (
        <ol start={top.length + 1} className="card divide-y divide-line overflow-hidden">
          {rest.map((r, i) => (
            <li
              key={i}
              className={clsx("flex items-center gap-3 px-3 py-3 sm:px-5", r.isMe && "bg-brand/10")}
            >
              <RankBadge rank={r.rank} />
              <Avatar name={r.name} src={avatarUrl(r.avatarPath)} size="size-10" />
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <span className="truncate font-medium">{r.name}</span>
                {r.isMe && <YouTag />}
              </span>
              <span className="shrink-0 font-bold tabular-nums text-brand-ink">{xp(r.xp)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Kerangka abu-abu selama data dimuat, supaya halaman tidak melompat. */
export function LeaderboardSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-6 motion-safe:animate-pulse">
      <div className="card h-20" />
      <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">
        <div className="card h-44" />
        <div className="card h-56" />
        <div className="card h-44" />
      </div>
      <div className="card h-64" />
    </div>
  );
}

/** Cara mendapat XP (angka dari XP_RULES) dan tautan pengaturan privasi. */
export function XpGuide() {
  const t = useTranslations("leaderboard");
  return (
    <aside className="card space-y-4 p-6 lg:sticky lg:top-24 lg:self-start">
      <h2 className="text-xl">{t("howToEarn")}</h2>
      <ul className="space-y-3">
        {RULES.map(({ key, icon }) => (
          <li key={key} className="flex items-center gap-3 text-sm">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-brand-ink">
              <Icon name={icon} size={18} />
            </span>
            <span className="min-w-0 flex-1">{t(`earn.${key}`)}</span>
            <span className="shrink-0 font-bold text-brand-ink">+{XP_RULES[key]}</span>
          </li>
        ))}
      </ul>
      <p className="border-t border-line pt-4 text-sm text-muted">
        {t("hideMe")}{" "}
        <Link href={routes.profile} className="font-semibold text-brand-ink hover:underline">
          {t("privacy")}
        </Link>
      </p>
    </aside>
  );
}
