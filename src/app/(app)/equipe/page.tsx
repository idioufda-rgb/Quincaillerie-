import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { getContexte } from "@/lib/contexte";
import { LIBELLE_ROLE, membresBoutique } from "@/lib/equipe";
import { EnTete, Etiquette, Panneau } from "@/components/ui";
import { BoutonAnnulerInvitation, BoutonRetirer, FormulaireCaissier } from "./formulaires";

export const metadata: Metadata = { title: "Équipe" };

export default async function PageEquipe() {
  const { supabase, boutique, role, userId } = await getContexte();
  const proprietaire = role === "proprietaire";
  const [membres, { data: invitations }, entetes] = await Promise.all([
    membresBoutique(supabase, boutique.id),
    proprietaire
      ? supabase.from("invitations").select("id, email, created_at").eq("boutique_id", boutique.id).order("created_at")
      : Promise.resolve({ data: [] as { id: string; email: string; created_at: string }[] }),
    headers(),
  ]);
  const hote = entetes.get("x-forwarded-host") ?? entetes.get("host") ?? "";
  const protocole = entetes.get("x-forwarded-proto") ?? (hote.startsWith("localhost") ? "http" : "https");
  const lienApp = `${protocole}://${hote}/connexion`;
  const messageWhatsApp = (email: string) =>
    `https://wa.me/?text=${encodeURIComponent(
      `Bonjour, je t'ai ajouté comme caissier de ${boutique.nom}. Crée ton compte avec l'adresse ${email} ici : ${lienApp}`,
    )}`;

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
          {invitations && invitations.length > 0 && (
            <>
              <h3 className="border-t border-trait px-4 pt-4 pb-1 text-[15px] font-semibold text-acier">
                En attente de création de compte
              </h3>
              <ul className="divide-y divide-trait">
                {invitations.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <span className="min-w-0 truncate">{i.email}</span>
                    <span className="flex items-center gap-1">
                      <a
                        href={messageWhatsApp(i.email)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-11 content-center px-2 text-[14px] font-semibold text-bleu"
                      >
                        Envoyer le lien par WhatsApp
                      </a>
                      <BoutonAnnulerInvitation id={i.id} />
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panneau>

        {proprietaire ? (
          <Panneau titre="Ajouter un caissier">
            <div className="space-y-4 p-4">
              <ol className="list-decimal space-y-1 pl-5 text-[14px] text-gris">
                <li>Saisissez l&apos;adresse e-mail du caissier.</li>
                <li>Envoyez-lui le lien de l&apos;application par WhatsApp.</li>
                <li>Il crée son compte avec cette adresse et arrive directement dans votre boutique.</li>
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
