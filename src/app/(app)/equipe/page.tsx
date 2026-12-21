import type { Metadata } from "next";
import Link from "next/link";
import { getContexte } from "@/lib/contexte";
import { LIBELLE_ROLE, membresBoutique } from "@/lib/equipe";
import { EnTete, Etiquette, Panneau } from "@/components/ui";
import { BoutonRetirer, FormulaireCaissier } from "./formulaires";

export const metadata: Metadata = { title: "Équipe" };

export default async function PageEquipe() {
  const { supabase, boutique, role, userId } = await getContexte();
  const membres = await membresBoutique(supabase, boutique.id);
  const proprietaire = role === "proprietaire";

  return (
    <>
      <EnTete
        titre="Équipe"
        sousTitre="Chaque vente enregistre la personne qui l'a validée à la caisse."
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panneau titre={`${membres.length} membre${membres.length > 1 ? "s" : ""}`}>
          <ul className="divide-y divide-trait">
            {membres.map((m) => (
              <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="font-semibold">{m.nom}</span>
                  {m.user_id === userId && <span className="text-gris"> (vous)</span>}
                  <span className="block truncate text-[13px] text-gris">{m.email}</span>
                </span>
                <span className="flex items-center gap-2">
                  <Link href={`/ventes?caissier=${m.user_id}`} className="min-h-11 content-center px-2 text-[14px] font-medium text-bleu">
                    Ses ventes
                  </Link>
                  <Etiquette ton={m.role === "proprietaire" ? "ok" : "neutre"}>{LIBELLE_ROLE[m.role]}</Etiquette>
                  {proprietaire && m.user_id !== userId && <BoutonRetirer userId={m.user_id} nom={m.nom} />}
                </span>
              </li>
            ))}
          </ul>
        </Panneau>

        {proprietaire ? (
          <Panneau titre="Ajouter un caissier">
            <div className="space-y-4 p-4">
              <ol className="list-decimal space-y-1 pl-5 text-[14px] text-gris">
                <li>Le caissier crée son compte sur l&apos;application et confirme son e-mail.</li>
                <li>Vous saisissez son adresse ci-dessous.</li>
                <li>Il se reconnecte : il arrive directement sur votre boutique.</li>
              </ol>
              <FormulaireCaissier />
              <p className="text-[13px] text-gris">
                Un caissier peut vendre, encaisser et gérer le stock. Seul le propriétaire peut annuler une vente, modifier la
                boutique et gérer l&apos;équipe.
              </p>
            </div>
          </Panneau>
        ) : (
          <p className="text-[14px] text-gris">Seul le propriétaire peut ajouter ou retirer des membres.</p>
        )}
      </div>
    </>
  );
}
