"use client";

import { useEffect, useRef } from "react";

/**
 * CAPTCHA Cloudflare Turnstile untuk login / daftar / lupa kata sandi.
 * Aktif hanya bila env NEXT_PUBLIC_TURNSTILE_SITE_KEY diisi — dan CAPTCHA juga
 * harus diaktifkan di Supabase (Authentication → Attack Protection) dengan secret key-nya.
 * Token hanya berlaku sekali: setelah setiap percobaan, ganti `key` komponen ini
 * supaya widget dibuat ulang dan menghasilkan token baru.
 */
export const captchaSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let scriptPromise: Promise<Turnstile> | null = null;

function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile")));
    s.onerror = () => {
      scriptPromise = null; // boleh dicoba lagi
      reject(new Error("turnstile"));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export function Captcha({ onToken, locale }: { onToken: (token: string | null) => void; locale: string }) {
  const box = useRef<HTMLDivElement>(null);
  // Callback terbaru tanpa membuat ulang widget.
  const tokenRef = useRef(onToken);
  useEffect(() => {
    tokenRef.current = onToken;
  });

  useEffect(() => {
    if (!captchaSiteKey || !box.current) return;
    let widget: string | null = null;
    let alive = true;
    const el = box.current;
    loadTurnstile()
      .then((ts) => {
        if (!alive) return;
        widget = ts.render(el, {
          sitekey: captchaSiteKey,
          language: locale,
          theme: "auto",
          callback: (token: string) => tokenRef.current(token),
          "expired-callback": () => tokenRef.current(null),
          "error-callback": () => tokenRef.current(null),
        });
      })
      .catch(() => tokenRef.current(null));
    return () => {
      alive = false;
      tokenRef.current(null);
      if (widget && window.turnstile) window.turnstile.remove(widget);
    };
  }, [locale]);

  if (!captchaSiteKey) return null;
  return <div ref={box} className="flex min-h-[65px] justify-center" />;
}
