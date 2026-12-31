"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/lib/auth";
import { routes } from "@/lib/routes";
import { SandboxNotice } from "./SandboxNotice";

type Status = "pending" | "paid" | "expired" | "failed" | "refunded";
type Order = { status: Status; levelId: string | null; payUrl: string | null };

const POLL_MS = 5000;
/** Berhenti memeriksa otomatis setelah ±3 menit; siswa bisa menekan "Periksa lagi". */
const MAX_POLLS = 36;

/** Hasil pembayaran satu pesanan; diperiksa berkala selama masih menunggu. */
export function OrderStatus({ orderId }: { orderId: string }) {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const { user, ready } = useAuth();
  const userId = user?.id;
  const [order, setOrder] = useState<Order | null>(null);
  const [missing, setMissing] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    let timer: number | undefined;
    let polls = 0;

    const check = async () => {
      polls += 1;
      let done = false;
      try {
        const res = await fetch("/api/payments/status", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ orderId }),
        });
        if (!alive) return;
        if (res.ok) {
          const next = (await res.json()) as Order;
          if (!alive) return;
          setOrder(next);
          done = next.status !== "pending";
        } else if (res.status === 404 || res.status === 400) {
          setMissing(true);
          done = true;
        }
      } catch {
        // Jaringan putus: dicoba lagi pada putaran berikutnya.
      }
      if (alive && !done && polls < MAX_POLLS) timer = window.setTimeout(check, POLL_MS);
    };
    void check();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [userId, orderId, round]);

  if (ready && !user) {
    return (
      <div className="card space-y-4 p-6">
        <p>{t("errors.notSignedIn")}</p>
        <Link
          href={{ pathname: routes.login, query: { next: `/${locale}${routes.checkoutStatus(orderId)}` } }}
          className="btn btn-primary"
        >
          {t("login")}
        </Link>
      </div>
    );
  }
  if (missing) return <p className="card p-6">{t("notFound")}</p>;
  if (!order) {
    return (
      <p role="status" className="card p-6 text-muted">
        {t("checking")}
      </p>
    );
  }

  const { status, levelId, payUrl } = order;
  const text = {
    paid: t("paidText"),
    pending: t("pendingText"),
    expired: t("retryText"),
    failed: t("retryText"),
    refunded: t("refundedText"),
  }[status];

  return (
    <div className="space-y-6">
      <SandboxNotice />
      <div className="card space-y-4 p-6">
        <div role="status" className="space-y-1">
          <h2 className={`text-2xl ${status === "paid" ? "text-success" : ""}`}>{t(`${status}Title`)}</h2>
          <p className="text-muted">{text}</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {status === "paid" && (
            <Link href={levelId ? routes.coursesByLevel(levelId) : routes.courses} className="btn btn-primary">
              {t("openCourses")}
            </Link>
          )}
          {status === "pending" && (
            <>
              {payUrl && (
                <a href={payUrl} className="btn btn-primary">
                  {t("continuePay")}
                </a>
              )}
              <button type="button" className="btn btn-ghost" onClick={() => setRound((n) => n + 1)}>
                {t("checkAgain")}
              </button>
            </>
          )}
          {(status === "expired" || status === "failed") && (
            <Link href={levelId ? routes.checkout(levelId) : routes.pricing} className="btn btn-primary">
              {t("retry")}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
