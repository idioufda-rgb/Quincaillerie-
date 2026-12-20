import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getContexte } from "@/lib/contexte";
import { dateHeure, fcfa } from "@/lib/format";
import type { Client } from "@/lib/types";
import { EnTete, EtiquetteStatut, Panneau, Vide } from "@/components/ui";
import { FormulaireClient } from "../formulaire-client";
import { modifierClient } from "../actions";

export const metadata: Metadata = { title: "Client" };

export default async function PageClient(props: PageProps<"/clients/[id]">) {
  const { id } = await props.params;
  const { supabase, boutique } = await getContexte();

  const [{ data: client }, { data: ventes }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).eq("boutique_id", boutique.id).is("deleted_at", null).maybeSingle(),
    supabase
      .from("ventes")
      .select("id, numero, total, montant_paye, statut, created_at")
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  if (!client) notFound();
  const c = client as Client;

  const actives = (ventes ?? []).filter((v) => v.statut !== "annulee");
  const totalAchats = actives.reduce((s, v) => s + v.total, 0);
  const du = actives.reduce((s, v) => s + (v.total - v.montant_paye), 0);

  return (
    <>
      <Link href="/clients" className="mb-2 inline-block text-[14px] font-medium text-bleu">
        Clients
      </Link>
      <EnTete titre={`${c.prenom} ${c.nom}`.trim()} sousTitre={c.telephone || undefined} />

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-trait bg-white px-4 py-3">
          <p className="text-[14px] text-gris">Total des achats</p>
          <p className="chiffres text-[20px] font-semibold text-acier">{fcfa(totalAchats)}</p>
        </div>
        <div className={`rounded-xl border px-4 py-3 ${du > 0 ? "border-jaune bg-jaune-pale" : "border-trait bg-white"}`}>
          <p className="text-[14px] text-gris">Reste à payer</p>
          <p className="chiffres text-[20px] font-semibold text-acier">{fcfa(du)}</p>
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panneau titre="Achats">
          {ventes && ventes.length > 0 ? (
            <ul className="divide-y divide-trait">
              {ventes.map((v) => (
                <li key={v.id}>
                  <Link href={`/ventes/${v.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-beton/60">
                    <span>
                      <span className="font-semibold">{v.numero}</span>
                      <span className="block text-[13px] text-gris">{dateHeure(v.created_at)}</span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <span className="chiffres font-semibold">{fcfa(v.total)}</span>
                      <EtiquetteStatut statut={v.statut} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Vide titre="Aucun achat" texte="Choisissez ce client à la caisse pour lui rattacher ses achats." />
          )}
        </Panneau>

        <Panneau titre="Fiche client">
          <div className="p-5">
            <FormulaireClient action={modifierClient.bind(null, c.id)} client={c} />
          </div>
        </Panneau>
      </div>
    </>
  );
}
