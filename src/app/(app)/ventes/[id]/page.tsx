import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getContexte } from "@/lib/contexte";
import { nomsUtilisateurs } from "@/lib/equipe";
import { dateHeure, fcfa, quantite } from "@/lib/format";
import type { Client, LigneVente, Paiement, Vente } from "@/lib/types";
import { EtiquetteStatut, Panneau } from "@/components/ui";
import { ajouterPaiement, annulerVente } from "../actions";
import { BoutonImprimer, FormulaireAnnulation, FormulairePaiement } from "./actions-vente";

export const metadata: Metadata = { title: "Facture" };

export default async function PageVente(props: PageProps<"/ventes/[id]">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const { supabase, boutique, role } = await getContexte();

  const [{ data: vente }, { data: lignes }, { data: paiements }] = await Promise.all([
    supabase.from("ventes").select("*, client:clients(*)").eq("id", id).eq("boutique_id", boutique.id).maybeSingle(),
    supabase.from("lignes_vente").select("*").eq("vente_id", id).order("created_at"),
    supabase.from("paiements").select("*").eq("vente_id", id).order("created_at"),
  ]);
  if (!vente) notFound();

  const v = vente as Vente & { client: Client | null };
  const noms = await nomsUtilisateurs(supabase, [v.vendeur_id, ...(paiements ?? []).map((p) => p.created_by)]);
  const caissier = v.vendeur_id ? (noms.get(v.vendeur_id) ?? "Ancien membre") : null;
  const reste = v.total - v.montant_paye;
  const nomClient = v.client ? `${v.client.prenom} ${v.client.nom}`.trim() : "Client comptoir";
  const annulee = v.statut === "annulee";

  const texteWhatsapp = encodeURIComponent(
    `${boutique.nom}\nFacture ${v.numero} du ${dateHeure(v.created_at)}\n` +
      (lignes ?? []).map((l: LigneVente) => `${quantite(l.quantite)} x ${l.designation} : ${fcfa(l.total)}`).join("\n") +
      `\nTotal : ${fcfa(v.total)}` +
      (reste > 0 && !annulee ? `\nReste à payer : ${fcfa(reste)}` : "") +
      `\nMerci pour votre achat.`,
  );
  const telClient = v.client?.telephone.replace(/\D/g, "") ?? "";
  const lienWhatsapp = `https://wa.me/${telClient.length === 9 ? "221" + telClient : telClient}?text=${texteWhatsapp}`;

  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/ventes" className="text-[14px] font-medium text-bleu">
          Ventes
        </Link>
        <div className="flex flex-wrap gap-2">
          <BoutonImprimer />
          <a href={lienWhatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-lg border border-trait bg-white px-4 font-semibold text-bleu hover:border-bleu">
            Envoyer par WhatsApp
          </a>
        </div>
      </div>

      {sp.nouvelle === "1" && (
        <p role="status" className="no-print mb-4 rounded-lg bg-ok-pale px-4 py-3 font-medium text-ok">
          Vente {v.numero} enregistrée.
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {/* La facture (seule partie imprimée) */}
        <article className="facture rounded-xl border border-trait bg-white p-6">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-trait pb-4">
            <div className="flex items-start gap-3">
              {boutique.logo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={boutique.logo_url} alt="" width={64} height={64} className="h-16 w-16 shrink-0 object-contain" />
              )}
              <div>
                <p className="text-[19px] font-bold text-acier">{boutique.nom}</p>
                <p className="text-[14px] text-gris">
                  {boutique.adresse}
                  {boutique.telephone && <><br />Tél. {boutique.telephone}</>}
                  {boutique.email && <><br />{boutique.email}</>}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[19px] font-bold">Facture {v.numero}</p>
              <p className="text-[14px] text-gris">{dateHeure(v.created_at)}</p>
              <div className="mt-1">
                <EtiquetteStatut statut={v.statut} />
              </div>
            </div>
          </header>

          <p className="py-3 text-[14px]">
            <span className="text-gris">Client : </span>
            <span className="font-medium">{nomClient}</span>
            {v.client?.telephone && <span className="text-gris">, {v.client.telephone}</span>}
            {caissier && (
              <>
                <br />
                <span className="text-gris">Caissier : </span>
                <span className="font-medium">{caissier}</span>
              </>
            )}
          </p>

          <table className="chiffres w-full text-left text-[14px]">
            <thead className="border-y border-trait text-gris">
              <tr>
                <th className="py-2 font-medium">Désignation</th>
                <th className="py-2 text-right font-medium">Qté</th>
                <th className="hidden py-2 text-right font-medium sm:table-cell">Prix unit.</th>
                <th className="py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-trait">
              {(lignes ?? []).map((l: LigneVente) => (
                <tr key={l.id}>
                  <td className="py-2 pr-2">
                    {l.designation}
                    <span className="block text-[13px] text-gris sm:hidden">{fcfa(l.prix_unitaire)} / {l.unite.toLowerCase()}</span>
                  </td>
                  <td className="py-2 text-right whitespace-nowrap">
                    {quantite(l.quantite)} {l.unite}
                  </td>
                  <td className="hidden py-2 text-right sm:table-cell">{fcfa(l.prix_unitaire)}</td>
                  <td className="py-2 text-right font-medium">{fcfa(l.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="chiffres mt-4 ml-auto max-w-xs space-y-1 text-[15px]">
            <div className="flex justify-between">
              <dt className="text-gris">Sous-total</dt>
              <dd>{fcfa(v.sous_total)}</dd>
            </div>
            {v.remise > 0 && (
              <div className="flex justify-between">
                <dt className="text-gris">Remise</dt>
                <dd>− {fcfa(v.remise)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-acier pt-2 text-[18px] font-bold">
              <dt>Total</dt>
              <dd>{fcfa(v.total)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gris">Payé</dt>
              <dd>{fcfa(v.montant_paye)}</dd>
            </div>
            {reste > 0 && !annulee && (
              <div className="flex justify-between font-semibold">
                <dt>Reste à payer</dt>
                <dd>{fcfa(reste)}</dd>
              </div>
            )}
          </dl>

          {annulee && (
            <p className="mt-4 rounded-lg bg-beton px-3 py-2 text-[14px]">
              Vente annulée le {dateHeure(v.annulee_le!)}
              {v.motif_annulation && ` : ${v.motif_annulation}`}
            </p>
          )}
          {boutique.mentions_facture && <p className="mt-6 border-t border-trait pt-3 text-[13px] text-gris">{boutique.mentions_facture}</p>}
        </article>

        <div className="no-print space-y-5">
          {reste > 0 && !annulee && (
            <Panneau titre="Encaisser un paiement">
              <div className="p-4">
                <p className="chiffres mb-3 rounded-lg bg-jaune-pale px-3 py-2 font-semibold text-acier">
                  Reste à payer : {fcfa(reste)}
                </p>
                <FormulairePaiement action={ajouterPaiement.bind(null, v.id)} reste={reste} />
              </div>
            </Panneau>
          )}

          <Panneau titre="Paiements reçus">
            {paiements && paiements.length > 0 ? (
              <ul className="divide-y divide-trait">
                {(paiements as Paiement[]).map((p) => (
                  <li key={p.id} className="chiffres flex justify-between gap-3 px-4 py-2.5 text-[14px]">
                    <span>
                      {p.mode}
                      <span className="block text-[13px] text-gris">
                        {dateHeure(p.created_at)}
                        {p.created_by && <>, par {noms.get(p.created_by) ?? "un ancien membre"}</>}
                      </span>
                    </span>
                    <span className="font-semibold">{fcfa(p.montant)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-4 text-[14px] text-gris">Aucun paiement reçu.</p>
            )}
          </Panneau>

          {!annulee && role === "proprietaire" && <FormulaireAnnulation action={annulerVente.bind(null, v.id)} />}
        </div>
      </div>
    </>
  );
}
