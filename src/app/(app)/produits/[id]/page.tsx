import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getContexte } from "@/lib/contexte";
import { dateHeure, fcfa, quantite } from "@/lib/format";
import type { Categorie, Mouvement, Produit } from "@/lib/types";
import { Bouton, EnTete, EtiquetteStock, Panneau, Vide } from "@/components/ui";
import { FormulaireProduit } from "../formulaire-produit";
import { modifierProduit, mouvementStock, supprimerProduit } from "../actions";
import { FormulaireStock } from "./stock";

export const metadata: Metadata = { title: "Produit" };

export default async function PageProduit(props: PageProps<"/produits/[id]">) {
  const { id } = await props.params;
  const { supabase, boutique, role } = await getContexte();

  const [{ data: produit }, { data: categories }, { data: mouvements }] = await Promise.all([
    supabase.from("produits").select("*").eq("id", id).eq("boutique_id", boutique.id).is("deleted_at", null).maybeSingle(),
    supabase.from("categories").select("id, boutique_id, nom").eq("boutique_id", boutique.id).order("nom"),
    supabase
      .from("mouvements_stock")
      .select("id, produit_id, type, quantite, stock_apres, reference, note, created_at")
      .eq("produit_id", id)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  if (!produit) notFound();
  const p = produit as Produit;
  const marge = p.prix_detail - p.prix_achat;

  return (
    <>
      <Link href="/produits" className="mb-2 inline-block text-[14px] font-medium text-bleu">
        Produits
      </Link>
      <EnTete
        titre={p.nom}
        sousTitre={
          <>
            Réf. {p.reference || "aucune"}, vendu à {fcfa(p.prix_detail)} / {p.unite.toLowerCase()}
            {p.prix_achat > 0 && <> (marge {fcfa(marge)})</>}
          </>
        }
        actions={<EtiquetteStock stock={Number(p.stock)} seuil={Number(p.seuil_alerte)} unite={p.unite} />}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panneau titre="Fiche produit" className="p-0">
          <div className="p-5">
            <FormulaireProduit
              action={modifierProduit.bind(null, p.id)}
              categories={(categories ?? []) as Categorie[]}
              produit={p}
            />
          </div>
        </Panneau>

        <div className="space-y-5">
          <Panneau titre="Mouvement de stock">
            <div className="p-5">
              <p className="chiffres mb-4">
                Stock actuel : <strong>{quantite(p.stock)} {p.unite}</strong>
              </p>
              <FormulaireStock action={mouvementStock.bind(null, p.id)} unite={p.unite} />
            </div>
          </Panneau>

          <Panneau titre="Historique du stock">
            {mouvements && mouvements.length > 0 ? (
              <ul className="divide-y divide-trait">
                {(mouvements as Mouvement[]).map((m) => (
                  <li key={m.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-[14px]">
                    <span>
                      <span className="font-medium">{m.type}</span>
                      {m.reference && <span className="text-gris"> {m.reference}</span>}
                      <span className="block text-[13px] text-gris">
                        {dateHeure(m.created_at)}
                        {m.note && `, ${m.note}`}
                      </span>
                    </span>
                    <span className="chiffres shrink-0 text-right">
                      <span className={Number(m.quantite) < 0 ? "text-danger" : "text-ok"}>
                        {Number(m.quantite) > 0 ? "+" : ""}
                        {quantite(m.quantite)}
                      </span>
                      <span className="block text-[13px] text-gris">reste {quantite(m.stock_apres)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Vide titre="Aucun mouvement" texte="Les entrées, ventes et inventaires de ce produit s'afficheront ici." />
            )}
          </Panneau>

          {role === "proprietaire" && (
            <form action={supprimerProduit.bind(null, p.id)} className="text-right">
              <Bouton variante="danger" type="submit">
                Retirer ce produit du catalogue
              </Bouton>
              <p className="mt-1 text-[13px] text-gris">L&apos;historique des ventes est conservé.</p>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
