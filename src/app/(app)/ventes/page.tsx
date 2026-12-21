import type { Metadata } from "next";
import Link from "next/link";
import { getContexte } from "@/lib/contexte";
import { membresBoutique, nomsUtilisateurs } from "@/lib/equipe";
import { dateHeure, fcfa } from "@/lib/format";
import { EnTete, EtiquetteStatut, LienBouton, Liste, Panneau, Vide } from "@/components/ui";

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
  const caissier = typeof sp.caissier === "string" && /^[0-9a-f-]{36}$/.test(sp.caissier) ? sp.caissier : "";

  let requete = supabase
    .from("ventes")
    .select("id, numero, total, montant_paye, statut, created_at, vendeur_id, client:clients(nom, prenom)")
    .eq("boutique_id", boutique.id)
    .order("created_at", { ascending: false })
    .limit(200);
  if (statut === "a-encaisser") requete = requete.in("statut", ["impayee", "partielle"]);
  else if (statut === "payee" || statut === "annulee") requete = requete.eq("statut", statut);
  if (q) requete = requete.ilike("numero", `%${q.replace(/[%,()]/g, "")}%`);
  if (caissier) requete = requete.eq("vendeur_id", caissier);

  const [{ data: ventes }, membres] = await Promise.all([requete, membresBoutique(supabase, boutique.id)]);
  const noms = await nomsUtilisateurs(supabase, (ventes ?? []).map((v) => v.vendeur_id));
  const totalCaissier = (ventes ?? []).filter((v) => v.statut !== "annulee").reduce((s, v) => s + v.total, 0);
  const lienFiltre = (cle: string) => {
    const p = new URLSearchParams();
    if (cle) p.set("statut", cle);
    if (caissier) p.set("caissier", caissier);
    const qs = p.toString();
    return qs ? `/ventes?${qs}` : "/ventes";
  };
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
              href={lienFiltre(f.cle)}
              aria-current={statut === f.cle ? "true" : undefined}
              className={`rounded-md px-3 py-1.5 text-[14px] ${statut === f.cle ? "bg-acier font-semibold text-white" : "text-gris hover:text-encre"}`}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        <form role="search" className="flex flex-wrap gap-2">
          {statut && <input type="hidden" name="statut" value={statut} />}
          <label className="sr-only" htmlFor="caissier">
            Caissier
          </label>
          <Liste id="caissier" name="caissier" defaultValue={caissier} className="w-auto">
            <option value="">Tous les caissiers</option>
            {membres.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.nom}
              </option>
            ))}
          </Liste>
          <label className="sr-only" htmlFor="q">
            Numéro de facture
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="N° de facture (V-0012)" className="min-h-11 w-48 rounded-lg border border-trait bg-white px-3" />
          <button type="submit" className="min-h-11 rounded-lg border border-trait bg-white px-4 font-semibold text-bleu hover:border-bleu">
            Filtrer
          </button>
        </form>
      </div>

      {caissier && (ventes ?? []).length > 0 && (
        <p className="chiffres mb-4 flex justify-between rounded-xl border border-trait bg-white px-4 py-3 font-semibold text-acier">
          <span>
            Ventes validées par {noms.get(caissier) ?? membres.find((m) => m.user_id === caissier)?.nom ?? "ce caissier"}
            {ventes && ventes.length === 200 && <span className="font-normal text-gris"> (200 dernières)</span>}
          </span>
          <span>{fcfa(totalCaissier)}</span>
        </p>
      )}

      {statut === "a-encaisser" && resteTotal > 0 && (
        <p className="chiffres mb-4 flex justify-between rounded-xl border border-jaune bg-jaune-pale px-4 py-3 font-semibold text-acier">
          <span>Total restant à encaisser</span>
          <span>{fcfa(resteTotal)}</span>
        </p>
      )}

      <Panneau>
        {!ventes || ventes.length === 0 ? (
          <Vide
            titre={statut || q || caissier ? "Aucune vente ne correspond" : "Aucune vente pour l'instant"}
            texte={statut || q || caissier ? undefined : "Enregistrez votre première vente depuis la caisse."}
            action={!statut && !q && !caissier ? <LienBouton href="/caisse">Ouvrir la caisse</LienBouton> : undefined}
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
                      <span className="block text-[13px] text-gris">
                        {dateHeure(v.created_at)}
                        {v.vendeur_id && <>, par {noms.get(v.vendeur_id) ?? "un ancien membre"}</>}
                      </span>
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
