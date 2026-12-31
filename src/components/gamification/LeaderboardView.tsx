"use client";

import clsx from "clsx";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { LoginPrompt } from "@/components/ui/LoginPrompt";
import { useAuth } from "@/lib/auth";
import { tr, type Level } from "@/lib/content";
import { getXpLeaderboard, type XpRow } from "@/lib/engagement-client";
import { LeaderboardPanel, LeaderboardSkeleton, XpGuide } from "./LeaderboardPanel";

type Period = "week" | "all";

/** Pilihan periode (dua tombol menyatu) dan jenjang (dropdown). */
export function LeaderboardFilters({
  levels,
  period,
  level,
  onPeriod,
  onLevel,
}: {
  levels: Level[];
  period: Period;
  level: string;
  onPeriod: (p: Period) => void;
  onLevel: (id: string) => void;
}) {
  const t = useTranslations("leaderboard");
  const locale = useLocale();
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div role="group" aria-label={t("period")} className="flex rounded-xl border border-line bg-surface p-1">
        {(["week", "all"] as const).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={period === p}
            onClick={() => onPeriod(p)}
            className={clsx(
              "flex-1 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition",
              period === p ? "bg-brand-strong text-on-brand" : "text-muted hover:text-ink",
            )}
          >
            {t(p === "week" ? "week" : "allTime")}
          </button>
        ))}
      </div>
      <select
        aria-label={t("level")}
        value={level}
        onChange={(e) => onLevel(e.target.value)}
        className="field sm:w-auto"
      >
        <option value="all">{t("allLevels")}</option>
        {levels.map((l) => (
          <option key={l.id} value={l.id}>
            {tr(l.name, locale)}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Papan peringkat XP: minggu ini / sepanjang waktu, semua jenjang atau per jenjang. */
export function LeaderboardView({ levels }: { levels: Level[] }) {
  const t = useTranslations("leaderboard");
  const { user, ready } = useAuth();
  const [period, setPeriod] = useState<Period>("week");
  const [level, setLevel] = useState("all");
  const [rows, setRows] = useState<XpRow[] | null>(null);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    getXpLeaderboard(period, level === "all" ? null : level).then((r) => alive && setRows(r));
    return () => {
      alive = false;
    };
  }, [user, period, level]);

  if (!ready) return null;
  if (!user) return <LoginPrompt message={t("loginRequired")} />;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        <LeaderboardFilters levels={levels} period={period} level={level} onPeriod={setPeriod} onLevel={setLevel} />
        {rows === null ? <LeaderboardSkeleton /> : <LeaderboardPanel rows={rows} />}
      </div>
      <XpGuide />
    </div>
  );
}
