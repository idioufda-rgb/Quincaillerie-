import type { Metadata } from "next";
import Link from "next/link";
import { getContexte } from "@/lib/contexte";
import { dateHeure, fcfa } from "@/lib/format";
import { EnTete, EtiquetteStatut, LienBouton, Panneau, Vide } from "@/components/ui";

export const metadata: Metadata = { title: "Ventes" };

const FILTRES = [
  { cle: "", label: "Toutes" },
  { cle: "a-encaisser", label: "À encaisser" },
  { cle: "payee", label: "Payées" },
  { cle: "annulee", label: "Annulées" },
] as const;

export default async function PageVentes(props: PageProps<"/ventes">) {
  const { supabase, boutique } = await getContexte();
  const sp = await props.searchParams;
  const statut = typeof sp.statut === "string" ? sp.statut : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  let requete = supabase
    .from("ventes")
    .select("id, numero, total, montant_paye, statut, created_at, client:clients(nom, prenom)")
    .eq("boutique_id", boutique.id)
    .order("created_at", { ascending: false })
    .limit(200);
  if (statut === "a-encaisser") requete = requete.in("statut", ["impayee", "partielle"]);
  else if (statut === "payee" || statut === "annulee") requete = requete.eq("statut", statut);
  if (q) requete = requete.ilike("numero", `%${q.replace(/[%,()]/g, "")}%`);

  const { data: ventes } = await requete;
  const resteTotal = (ventes ?? [])
    .filter((v) => v.statut === "impayee" || v.statut === "partielle")
    .reduce((s, v) => s + (v.total - v.montant_paye), 0);

  return (
    <>
      <EnTete titre="Ventes" actions={<LienBouton href="/caisse">Nouvelle vente</LienBouton>} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filtrer les ventes" className="flex flex-wrap gap-1 rounded-lg border border-trait bg-white p-1">
          {FILTRES.map((f) => (
            <Link
              key={f.cle}
              href={f.cle ? `/ventes?statut=${f.cle}` : "/ventes"}
              aria-current={statut === f.cle ? "true" : undefined}
              className={`rounded-md px-3 py-1.5 text-[14px] ${statut === f.cle ? "bg-acier font-semibold text-white" : "text-gris hover:text-encre"}`}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        <form role="search" className="flex gap-2">
          {statut && <input type="hidden" name="statut" value={statut} />}
          <label className="sr-only" htmlFor="q">
            Numéro de facture
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="N° de facture (V-0012)" className="min-h-11 w-48 rounded-lg border border-trait bg-white px-3" />
        </form>
      </div>

      {statut === "a-encaisser" && resteTotal > 0 && (
        <p className="chiffres mb-4 flex justify-between rounded-xl border border-jaune bg-jaune-pale px-4 py-3 font-semibold text-acier">
          <span>Total restant à encaisser</span>
          <span>{fcfa(resteTotal)}</span>
        </p>
      )}

      <Panneau>
        {!ventes || ventes.length === 0 ? (
          <Vide
            titre={statut || q ? "Aucune vente ne correspond" : "Aucune vente pour l'instant"}
            texte={statut || q ? undefined : "Enregistrez votre première vente depuis la caisse."}
            action={!statut && !q ? <LienBouton href="/caisse">Ouvrir la caisse</LienBouton> : undefined}
          />
        ) : (
          <ul className="divide-y divide-trait">
            {ventes.map((v) => {
              const c = v.client as unknown as { nom: string; prenom: string } | null;
              const reste = v.total - v.montant_paye;
              return (
                <li key={v.id}>
                  <Link href={`/ventes/${v.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-beton/60">
                    <span className="min-w-0">
                      <span className="font-semibold">{v.numero}</span>{" "}
                      <span className="text-gris">{c ? `${c.prenom} ${c.nom}`.trim() : "Client comptoir"}</span>
                      <span className="block text-[13px] text-gris">{dateHeure(v.created_at)}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className={`chiffres font-semibold ${v.statut === "annulee" ? "text-gris line-through" : ""}`}>{fcfa(v.total)}</span>
                      {v.statut === "partielle" ? (
                        <span className="chiffres text-[13px] font-medium text-alerte">reste {fcfa(reste)}</span>
                      ) : (
                        <EtiquetteStatut statut={v.statut} />
                      )}
                    </span>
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
