import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { getContexte } from "@/lib/contexte";
import { fcfa, niveauStock } from "@/lib/format";
import { EnTete, EtiquetteStock, LienBouton, Panneau, Vide, styleInput } from "@/components/ui";

export const metadata: Metadata = { title: "Produits" };

type Ligne = {
  id: string;
  nom: string;
  reference: string;
  unite: string;
  prix_detail: number;
  stock: number;
  seuil_alerte: number;
  categorie: { nom: string } | null;
};

export default async function PageProduits(props: PageProps<"/produits">) {
  const { supabase, boutique } = await getContexte();
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const cat = typeof sp.cat === "string" ? sp.cat : "";
  const filtreStock = sp.stock === "alerte";

  let requete = supabase
    .from("produits")
    .select("id, nom, reference, unite, prix_detail, stock, seuil_alerte, categorie:categories(nom)")
    .eq("boutique_id", boutique.id)
    .is("deleted_at", null)
    .order("nom")
    .limit(1000);
  if (q) {
    const motif = `%${q.replace(/[%,()]/g, " ")}%`;
    requete = requete.or(`nom.ilike.${motif},reference.ilike.${motif},code_barre.ilike.${motif}`);
  }
  if (cat) requete = requete.eq("categorie_id", cat);

  const [{ data }, { data: categories }] = await Promise.all([
    requete,
    supabase.from("categories").select("id, nom").eq("boutique_id", boutique.id).order("nom"),
  ]);

  let produits = (data ?? []) as unknown as Ligne[];
  if (filtreStock) produits = produits.filter((p) => niveauStock(Number(p.stock), Number(p.seuil_alerte)) !== "normal");

  const filtresActifs = Boolean(q || cat || filtreStock);

  return (
    <>
      <EnTete
        titre="Produits"
        sousTitre={`${produits.length} produit${produits.length > 1 ? "s" : ""}${filtresActifs ? " trouvé(s)" : ""}`}
        actions={
          <LienBouton href="/produits/nouveau">
            <Plus size={18} aria-hidden="true" />
            Ajouter un produit
          </LienBouton>
        }
      />

      <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_220px_200px_auto]" role="search">
        <label className="relative">
          <span className="sr-only">Rechercher</span>
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gris" aria-hidden="true" />
          <input name="q" defaultValue={q} placeholder="Nom, référence ou code-barres" className={`${styleInput} pl-10`} />
        </label>
        <label>
          <span className="sr-only">Catégorie</span>
          <select name="cat" defaultValue={cat} className={styleInput}>
            <option value="">Toutes les catégories</option>
            {(categories ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Stock</span>
          <select name="stock" defaultValue={filtreStock ? "alerte" : ""} className={styleInput}>
            <option value="">Tous les stocks</option>
            <option value="alerte">Stock faible ou rupture</option>
          </select>
        </label>
        <button className="min-h-11 rounded-lg bg-acier px-4 font-semibold text-white">Filtrer</button>
      </form>

      <Panneau>
        {produits.length === 0 ? (
          filtresActifs ? (
            <Vide
              titre="Aucun produit ne correspond"
              texte="Modifiez la recherche ou retirez les filtres."
              action={<LienBouton href="/produits" variante="secondaire">Retirer les filtres</LienBouton>}
            />
          ) : (
            <Vide
              titre="Votre catalogue est vide"
              texte="Ajoutez vos premiers produits avec leur prix et leur stock actuel."
              action={<LienBouton href="/produits/nouveau">Ajouter un produit</LienBouton>}
            />
          )
        ) : (
          <table className="w-full text-left">
            <thead className="hidden border-b border-trait text-[14px] text-gris sm:table-header-group">
              <tr>
                <th className="px-4 py-2.5 font-medium">Produit</th>
                <th className="px-4 py-2.5 font-medium">Catégorie</th>
                <th className="px-4 py-2.5 text-right font-medium">Prix détail</th>
                <th className="px-4 py-2.5 text-right font-medium">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-trait">
              {produits.map((p) => (
                <tr key={p.id} className="relative hover:bg-beton/60">
                  <td className="px-4 py-3">
                    <Link href={`/produits/${p.id}`} className="font-medium text-encre after:absolute after:inset-0">
                      {p.nom}
                    </Link>
                    <span className="block text-[13px] text-gris">
                      {p.reference}
                      <span className="sm:hidden">{p.categorie ? `, ${p.categorie.nom}` : ""}</span>
                    </span>
                  </td>
                  <td className="hidden px-4 py-3 text-gris sm:table-cell">{p.categorie?.nom ?? "Sans catégorie"}</td>
                  <td className="chiffres hidden px-4 py-3 text-right sm:table-cell">{fcfa(p.prix_detail)}</td>
                  <td className="px-4 py-3 text-right">
                    <EtiquetteStock stock={Number(p.stock)} seuil={Number(p.seuil_alerte)} unite={p.unite} />
                    <span className="chiffres mt-1 block text-[13px] text-gris sm:hidden">{fcfa(p.prix_detail)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panneau>
    </>
  );
}
