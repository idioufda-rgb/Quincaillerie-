"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, LogOut, Menu, ShoppingCart } from "lucide-react";
import { LIENS_PRINCIPAUX as PRINCIPAUX, LIENS_SECONDAIRES as SECONDAIRES } from "@/components/liens";
import { Logo } from "@/components/logo";
import { deconnexion } from "@/app/(auth)/actions";

function actif(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export function Navigation({
  nomBoutique,
  logoUrl,
  utilisateur,
  role,
}: {
  nomBoutique: string;
  logoUrl: string | null;
  utilisateur: string;
  role: string;
}) {
  const pathname = usePathname();
  const caisseActive = actif(pathname, "/caisse");

  return (
    <>
      {/* Barre latérale (ordinateur, tablette) */}
      <aside className="no-print fixed inset-y-0 left-0 z-20 hidden w-60 flex-col bg-acier text-white lg:flex">
        <div className="flex items-center gap-2.5 px-5 pt-6 pb-5">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" width={34} height={34} className="h-[34px] w-[34px] shrink-0 rounded-md bg-white object-contain p-0.5" />
          ) : (
            <Logo taille={30} />
          )}
          <span className="truncate text-[16px] font-semibold" title={nomBoutique}>
            {nomBoutique}
          </span>
        </div>

        <div className="px-3">
          <Link
            href="/caisse"
            className={`flex min-h-12 items-center gap-3 rounded-lg px-3 font-bold text-acier transition-colors ${
              caisseActive ? "bg-white" : "bg-jaune hover:bg-[#ffc81a]"
            }`}
          >
            <ShoppingCart size={20} aria-hidden="true" />
            Nouvelle vente
          </Link>
        </div>

        <nav aria-label="Navigation principale" className="mt-4 flex-1 space-y-0.5 px-3">
          {[...PRINCIPAUX, ...SECONDAIRES].map(({ href, label, icone: Icone }) => (
            <Link
              key={href}
              href={href}
              aria-current={actif(pathname, href) ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors ${
                actif(pathname, href) ? "bg-acier-clair font-semibold text-white" : "text-white/75 hover:bg-acier-clair/60 hover:text-white"
              }`}
            >
              <Icone size={19} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>

        <p className="mx-3 mb-1 border-t border-white/10 px-3 pt-3 text-[13px] leading-snug">
          <span className="block truncate font-medium text-white/90" title={utilisateur}>
            {utilisateur}
          </span>
          <span className="text-white/60">{role}</span>
        </p>
        <form action={deconnexion} className="px-3 pb-5">
          <button className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-[15px] text-white/75 hover:bg-acier-clair/60 hover:text-white">
            <LogOut size={19} aria-hidden="true" />
            Se déconnecter
          </button>
        </form>
      </aside>

      {/* Barre du bas (téléphone) : la Caisse est la touche centrale */}
      <nav
        aria-label="Navigation principale"
        className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-trait bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="grid grid-cols-5 items-end">
          {PRINCIPAUX.slice(0, 2).map((l) => (
            <OngletMobile key={l.href} {...l} actif={actif(pathname, l.href)} />
          ))}
          <Link
            href="/caisse"
            aria-current={caisseActive ? "page" : undefined}
            className="-mt-5 flex flex-col items-center gap-0.5 pb-2 text-[12px] font-bold text-acier"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-jaune shadow-[0_2px_0_#c99600]">
              <ShoppingCart size={24} aria-hidden="true" />
            </span>
            Caisse
          </Link>
          <OngletMobile {...PRINCIPAUX[2]} actif={actif(pathname, "/ventes")} />
          <OngletMobile
            href="/plus"
            label="Plus"
            icone={Menu}
            actif={["/plus", ...SECONDAIRES.map((s) => s.href)].some((h) => actif(pathname, h))}
          />
        </div>
      </nav>
    </>
  );
}

function OngletMobile({
  href,
  label,
  icone: Icone,
  actif,
}: {
  href: string;
  label: string;
  icone: typeof House;
  actif: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[12px] ${
        actif ? "font-semibold text-bleu" : "text-gris"
      }`}
    >
      <Icone size={22} aria-hidden="true" />
      {label}
    </Link>
  );
}

