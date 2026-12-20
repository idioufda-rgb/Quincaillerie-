import type { Metadata } from "next";
import Link from "next/link";
import { getContexte } from "@/lib/contexte";
import { fcfa } from "@/lib/format";
import { EnTete, LienBouton, Panneau, Vide, styleInput } from "@/components/ui";

export const metadata: Metadata = { title: "Clients" };

export default async function PageClients(props: PageProps<"/clients">) {
  const { supabase, boutique } = await getContexte();
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  let requete = supabase
    .from("clients")
    .select("id, nom, prenom, telephone")
    .eq("boutique_id", boutique.id)
    .is("deleted_at", null)
    .order("nom")
    .limit(1000);
  if (q) {
    const m = `%${q.replace(/[%,()]/g, " ")}%`;
    requete = requete.or(`nom.ilike.${m},prenom.ilike.${m},telephone.ilike.${m}`);
  }

  const [{ data: clients }, { data: dus }] = await Promise.all([
    requete,
    supabase
      .from("ventes")
      .select("client_id, total, montant_paye")
      .eq("boutique_id", boutique.id)
      .in("statut", ["impayee", "partielle"])
      .not("client_id", "is", null),
  ]);

  const dette = new Map<string, number>();
  (dus ?? []).forEach((v) => dette.set(v.client_id!, (dette.get(v.client_id!) ?? 0) + v.total - v.montant_paye));

  return (
    <>
      <EnTete titre="Clients" actions={<LienBouton href="/clients/nouveau">Ajouter un client</LienBouton>} />

      <form role="search" className="mb-4 max-w-md">
        <label className="sr-only" htmlFor="q">
          Rechercher un client
        </label>
        <input id="q" name="q" defaultValue={q} placeholder="Nom ou téléphone" className={styleInput} />
      </form>

      <Panneau>
        {!clients || clients.length === 0 ? (
          <Vide
            titre={q ? "Aucun client ne correspond" : "Aucun client enregistré"}
            texte={q ? undefined : "Enregistrez vos clients réguliers pour suivre leurs achats et leurs crédits."}
            action={!q ? <LienBouton href="/clients/nouveau">Ajouter un client</LienBouton> : undefined}
          />
        ) : (
          <ul className="divide-y divide-trait">
            {clients.map((c) => {
              const d = dette.get(c.id) ?? 0;
              return (
                <li key={c.id}>
                  <Link href={`/clients/${c.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-beton/60">
                    <span>
                      <span className="font-medium">{`${c.prenom} ${c.nom}`.trim()}</span>
                      {c.telephone && <span className="block text-[13px] text-gris">{c.telephone}</span>}
                    </span>
                    {d > 0 && <span className="chiffres rounded-md bg-jaune-pale px-2 py-0.5 text-[14px] font-semibold text-acier">doit {fcfa(d)}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Panneau>
    </>
  );
}
