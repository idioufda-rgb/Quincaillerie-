import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, LogOut } from "lucide-react";
import { getContexte } from "@/lib/contexte";
import { LIBELLE_ROLE } from "@/lib/equipe";
import { LIENS_SECONDAIRES } from "@/components/liens";
import { deconnexion } from "@/app/(auth)/actions";
import { EnTete } from "@/components/ui";

export const metadata: Metadata = { title: "Plus" };

export default async function PagePlus() {
  const { boutique, email, role } = await getContexte();

  return (
    <>
      <EnTete titre="Plus" sousTitre={`${boutique.nom}, connecté en tant que ${email} (${LIBELLE_ROLE[role].toLowerCase()})`} />
      <ul className="divide-y divide-trait overflow-hidden rounded-xl border border-trait bg-white">
        {LIENS_SECONDAIRES.map(({ href, label, icone: Icone }) => (
          <li key={href}>
            <Link href={href} className="flex min-h-14 items-center gap-3 px-4 hover:bg-beton/60">
              <Icone size={20} className="text-acier" aria-hidden="true" />
              <span className="flex-1 font-medium">{label}</span>
              <ChevronRight size={18} className="text-gris" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <form action={deconnexion} className="mt-5">
        <button className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-trait bg-white px-4 font-medium text-danger">
          <LogOut size={20} aria-hidden="true" />
          Se déconnecter
        </button>
      </form>
    </>
  );
}
