import { useTranslations } from "next-intl";
import { siteConfig } from "@/config/site";

/** Penanda bahwa pembayaran memakai uang simulasi (hanya di mode sandbox). */
export function SandboxNotice() {
  const t = useTranslations("checkout");
  if (siteConfig.payments.mode !== "sandbox") return null;
  return (
    <div role="note" className="rounded-xl border border-accent bg-surface-2 p-4 text-sm">
      <p className="font-bold">{t("sandboxTitle")}</p>
      <p className="mt-1 text-muted">{t("sandboxText")}</p>
    </div>
  );
}
