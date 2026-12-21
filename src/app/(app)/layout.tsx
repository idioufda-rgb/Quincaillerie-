import type { ReactNode } from "react";
import { Navigation } from "@/components/navigation";
import { getContexte } from "@/lib/contexte";
import { LIBELLE_ROLE, nomsUtilisateurs } from "@/lib/equipe";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { supabase, boutique, userId, role } = await getContexte();
  const noms = await nomsUtilisateurs(supabase, [userId]);

  return (
    <>
      <Navigation nomBoutique={boutique.nom} logoUrl={boutique.logo_url} utilisateur={noms.get(userId) ?? "Moi"} role={LIBELLE_ROLE[role]} />
      <div className="lg:pl-60 print:pl-0">
        <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 lg:px-8 lg:pb-10 print:p-0">{children}</main>
      </div>
    </>
  );
}
