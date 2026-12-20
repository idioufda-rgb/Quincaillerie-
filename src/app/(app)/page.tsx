import Link from "next/link";
import type { Metadata } from "next";
import { getContexte } from "@/lib/contexte";
import { dateHeure, fcfa, quantite } from "@/lib/format";
import type { TableauDeBord } from "@/lib/types";
import { EtiquetteStatut, LienBouton, Panneau, Vide } from "@/components/ui";

export const metadata: Metadata = { title: "Accueil" };

const PERIODES = {
  j: "Aujourd'hui",
  s: "7 derniers jours",
  m: "30 derniers jours",
  a: "Cette année",
} as const;
type Periode = keyof typeof PERIODES;

function bornes(p: Periode) {
  const fin = new Date();
  fin.setUTCHours(24, 0, 0, 0); // minuit ce soir (Dakar = UTC)
  const debut = new Date(fin);
  if (p === "j") debut.setUTCDate(debut.getUTCDate() - 1);
  if (p === "s") debut.setUTCDate(debut.getUTCDate() - 7);
  if (p === "m") debut.setUTCDate(debut.getUTCDate() - 30);
  if (p === "a") return { debut: new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1)).toISOString(), fin: fin.toISOString() };
  return { debut: debut.toISOString(), fin: fin.toISOString() };
}

export default async function PageAccueil(props: PageProps<"/">) {
  const { supabase, boutique } = await getContexte();
  const sp = await props.searchParams;
  const periode: Periode = (typeof sp.p === "string" && sp.p in PERIODES ? sp.p : "j") as Periode;
  const { debut, fin } = bornes(periode);

  const [{ data: tdb }, { data: alertes }, { data: recentes }] = await Promise.all([
    supabase.rpc("tableau_de_bord", { p_boutique: boutique.id, p_debut: debut, p_fin: fin }),
    supabase
      .from("produits_alerte")
      .select("id, nom, unite, stock, seuil_alerte")
      .eq("boutique_id", boutique.id)
      .order("stock", { ascending: true })
      .limit(6),
    supabase
      .from("ventes")
      .select("id, numero, total, statut, created_at, client:clients(nom, prenom)")
      .eq("boutique_id", boutique.id)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const t = (tdb ?? {}) as Partial<TableauDeBord>;
  const benefice = (t.marge_brute ?? 0) - (t.total_depenses ?? 0);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-gris">{boutique.nom}</p>
          <h1 className="text-[26px] font-bold leading-tight text-acier">Accueil</h1>
        </div>
        <nav aria-label="Période" className="flex flex-wrap gap-1 rounded-lg border border-trait bg-white p-1">
          {(Object.keys(PERIODES) as Periode[]).map((k) => (
            <Link
              key={k}
              href={k === "j" ? "/" : `/?p=${k}`}
              aria-current={k === periode ? "true" : undefined}
              className={`rounded-md px-3 py-1.5 text-[14px] ${
                k === periode ? "bg-acier font-semibold text-white" : "text-gris hover:text-encre"
              }`}
            >
              {PERIODES[k]}
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* Le ticket : le résumé de la période, lu comme un ticket de caisse */}
        <section aria-label="Résumé de la période" className="rounded-xl border border-trait bg-white">
          <div className="border-b border-dashed border-trait px-5 py-4">
            <h2 className="text-[17px] font-semibold text-acier">{PERIODES[periode]}</h2>
            <p className="text-[14px] text-gris">
              {t.nombre_ventes ?? 0} vente{(t.nombre_ventes ?? 0) > 1 ? "s" : ""} enregistrée
              {(t.nombre_ventes ?? 0) > 1 ? "s" : ""}
            </p>
          </div>
          <dl className="chiffres space-y-3 px-5 py-4 text-[16px]">
            <LigneTicket libelle="Ventes" valeur={fcfa(t.total_ventes)} />
            <LigneTicket libelle="Encaissé" valeur={fcfa(t.total_encaisse)} />
            <LigneTicket libelle="Dépenses" valeur={`− ${fcfa(t.total_depenses)}`} />
          </dl>
          <div className="chiffres flex items-baseline justify-between gap-3 border-t-2 border-acier px-5 py-4">
            <span className="font-semibold text-acier">Bénéfice net</span>
            <span className={`text-[26px] font-bold ${benefice < 0 ? "text-danger" : "text-acier"}`}>
              {fcfa(benefice)}
            </span>
          </div>
          <p className="border-t border-trait px-5 py-3 text-[13px] text-gris">
            Bénéfice net = ventes − coût d&apos;achat des produits vendus − dépenses de la période.
          </p>
        </section>

        <div className="space-y-5">
          <Link
            href="/ventes?statut=a-encaisser"
            className="flex items-center justify-between gap-3 rounded-xl border border-jaune bg-jaune-pale px-5 py-4 hover:border-[#d9a400]"
          >
            <span>
              <span className="block font-semibold text-acier">Reste à encaisser</span>
              <span className="text-[14px] text-gris">Ventes à crédit et paiements partiels</span>
            </span>
            <span className="chiffres text-[20px] font-bold text-acier">{fcfa(t.reste_a_encaisser)}</span>
          </Link>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-trait bg-white px-4 py-3">
              <p className="text-[14px] text-gris">Valeur du stock</p>
              <p className="chiffres text-[18px] font-semibold text-acier">{fcfa(t.valeur_stock)}</p>
            </div>
            <Link href="/produits?stock=alerte" className="rounded-xl border border-trait bg-white px-4 py-3 hover:border-bleu">
              <p className="text-[14px] text-gris">Stock à surveiller</p>
              <p className={`chiffres text-[18px] font-semibold ${(t.produits_en_alerte ?? 0) > 0 ? "text-danger" : "text-acier"}`}>
                {t.produits_en_alerte ?? 0} produit{(t.produits_en_alerte ?? 0) > 1 ? "s" : ""}
              </p>
            </Link>
          </div>

          <div className="flex flex-wrap gap-2">
            <LienBouton href="/caisse">Nouvelle vente</LienBouton>
            <LienBouton href="/produits/nouveau" variante="secondaire">
              Ajouter un produit
            </LienBouton>
            <LienBouton href="/depenses" variante="secondaire">
              Noter une dépense
            </LienBouton>
          </div>
        </div>

        <Panneau
          titre="Stock à surveiller"
          actions={
            <Link href="/produits?stock=alerte" className="text-[14px] font-medium text-bleu">
              Tout voir
            </Link>
          }
        >
          {alertes && alertes.length > 0 ? (
            <ul className="divide-y divide-trait">
              {alertes.map((p) => (
                <li key={p.id}>
                  <Link href={`/produits/${p.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-beton/60">
                    <span className="truncate">{p.nom}</span>
                    <span className={`chiffres shrink-0 text-[14px] font-semibold ${Number(p.stock) <= 0 ? "text-danger" : "text-alerte"}`}>
                      {Number(p.stock) <= 0 ? "Rupture" : `${quantite(p.stock)} ${p.unite} restant(s)`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Vide titre="Aucune alerte" texte="Tous les produits sont au-dessus de leur seuil d'alerte." />
          )}
        </Panneau>

        <Panneau
          titre="Dernières ventes"
          actions={
            <Link href="/ventes" className="text-[14px] font-medium text-bleu">
              Toutes les ventes
            </Link>
          }
        >
          {recentes && recentes.length > 0 ? (
            <ul className="divide-y divide-trait">
              {recentes.map((v) => {
                const c = v.client as unknown as { nom: string; prenom: string } | null;
                return (
                  <li key={v.id}>
                    <Link href={`/ventes/${v.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-beton/60">
                      <span className="min-w-0">
                        <span className="font-semibold">{v.numero}</span>{" "}
                        <span className="text-gris">{c ? `${c.prenom} ${c.nom}`.trim() : "Client comptoir"}</span>
                        <span className="block text-[13px] text-gris">{dateHeure(v.created_at)}</span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <span className="chiffres font-semibold">{fcfa(v.total)}</span>
                        <EtiquetteStatut statut={v.statut} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Vide titre="Pas encore de vente" texte="Les ventes enregistrées à la caisse apparaîtront ici." />
          )}
        </Panneau>
      </div>
    </>
  );
}

function LigneTicket({ libelle, valeur }: { libelle: string; valeur: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-gris">{libelle}</dt>
      <span aria-hidden="true" className="mb-1 flex-1 border-b border-dotted border-trait" />
      <dd className="font-semibold">{valeur}</dd>
    </div>
  );
}
