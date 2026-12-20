import type { Metadata } from "next";
import Link from "next/link";
import { getContexte } from "@/lib/contexte";
import { dateCourte, fcfa } from "@/lib/format";
import type { Depense } from "@/lib/types";
import { EnTete, Panneau, Vide } from "@/components/ui";
import { FormulaireDepense } from "./formulaire-depense";
import { supprimerDepense } from "./actions";

export const metadata: Metadata = { title: "Dépenses" };

function moisCourant() {
  return new Date().toISOString().slice(0, 7);
}

function decalerMois(mois: string, delta: number) {
  const [a, m] = mois.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

export default async function PageDepenses(props: PageProps<"/depenses">) {
  const { supabase, boutique } = await getContexte();
  const sp = await props.searchParams;
  const mois = typeof sp.mois === "string" && /^\d{4}-\d{2}$/.test(sp.mois) ? sp.mois : moisCourant();
  const debut = `${mois}-01`;
  const fin = `${decalerMois(mois, 1)}-01`;

  const { data } = await supabase
    .from("depenses")
    .select("id, libelle, categorie, montant, mode, date_depense, created_at")
    .eq("boutique_id", boutique.id)
    .is("deleted_at", null)
    .gte("date_depense", debut)
    .lt("date_depense", fin)
    .order("date_depense", { ascending: false })
    .order("created_at", { ascending: false });

  const depenses = (data ?? []) as Depense[];
  const total = depenses.reduce((s, d) => s + d.montant, 0);
  const parCategorie = Object.entries(
    depenses.reduce<Record<string, number>>((acc, d) => ((acc[d.categorie] = (acc[d.categorie] ?? 0) + d.montant), acc), {}),
  ).sort((a, b) => b[1] - a[1]);

  const libelleMois = new Date(`${mois}-01T00:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <EnTete titre="Dépenses" />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-trait bg-white px-4 py-3">
            <Link href={`/depenses?mois=${decalerMois(mois, -1)}`} className="font-medium text-bleu" aria-label="Mois précédent">
              Précédent
            </Link>
            <div className="text-center">
              <p className="font-semibold capitalize">{libelleMois}</p>
              <p className="chiffres text-[14px] text-gris">{fcfa(total)} dépensés</p>
            </div>
            {mois < moisCourant() ? (
              <Link href={`/depenses?mois=${decalerMois(mois, 1)}`} className="font-medium text-bleu" aria-label="Mois suivant">
                Suivant
              </Link>
            ) : (
              <span className="w-[62px]" />
            )}
          </div>

          <Panneau>
            {depenses.length === 0 ? (
              <Vide titre="Aucune dépense ce mois-ci" texte="Loyer, transport, salaires : notez chaque sortie d'argent pour un bénéfice juste." />
            ) : (
              <ul className="divide-y divide-trait">
                {depenses.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="min-w-0">
                      <span className="block font-medium">{d.libelle}</span>
                      <span className="text-[13px] text-gris">
                        {dateCourte(d.date_depense)}, {d.categorie}, {d.mode}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <span className="chiffres font-semibold">{fcfa(d.montant)}</span>
                      <form action={supprimerDepense.bind(null, d.id)}>
                        <button className="text-[13px] text-gris hover:text-danger" aria-label={`Supprimer la dépense ${d.libelle}`}>
                          Supprimer
                        </button>
                      </form>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panneau>
        </div>

        <div className="space-y-5">
          <Panneau titre="Nouvelle dépense">
            <div className="p-5">
              <FormulaireDepense aujourdhui={new Date().toISOString().slice(0, 10)} />
            </div>
          </Panneau>

          {parCategorie.length > 0 && (
            <Panneau titre="Par catégorie">
              <ul className="space-y-3 p-5">
                {parCategorie.map(([cat, montant]) => (
                  <li key={cat}>
                    <div className="chiffres mb-1 flex justify-between text-[14px]">
                      <span>{cat}</span>
                      <span className="font-semibold">{fcfa(montant)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-beton">
                      <div className="h-2 rounded-full bg-acier" style={{ width: `${Math.max(4, (montant / total) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Panneau>
          )}
        </div>
      </div>
    </>
  );
}
