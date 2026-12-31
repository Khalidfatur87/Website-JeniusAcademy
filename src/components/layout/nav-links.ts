import { hasContact } from "@/lib/contact";
import { routes } from "@/lib/routes";

/** Menu utama; `key` mengacu ke messages: nav.<key>. */
const allLinks = [
  { href: routes.home, key: "home" },
  { href: routes.courses, key: "courses" },
  { href: routes.tryouts, key: "tryouts" },
  { href: routes.live, key: "live" },
  { href: routes.pricing, key: "pricing" },
  { href: routes.reviews, key: "reviews" },
  { href: routes.contact, key: "contact" },
] as const;

/** Menu "Kontak" hanya tampil jika bagian kontaknya ada. */
export const navLinks = allLinks.filter(({ key }) => key !== "contact" || hasContact);

/** Link dengan anchor (#) tidak pernah ditandai aktif. */
export function isActiveHref(href: string, pathname: string) {
  if (href.includes("#")) return false;
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
