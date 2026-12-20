import type { Metadata } from "next";
import Link from "next/link";
import { getContexte } from "@/lib/contexte";
import { dateHeure, quantite } from "@/lib/format";
import { EnTete, Panneau, Vide } from "@/components/ui";

export const metadata: Metadata = { title: "Mouvements de stock" };

export default async function PageMouvements() {
  const { supabase, boutique } = await getContexte();
  const { data } = await supabase
    .from("mouvements_stock")
    .select("id, type, quantite, stock_apres, reference, note, created_at, produit:produits(id, nom, unite)")
    .eq("boutique_id", boutique.id)
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <>
      <EnTete titre="Mouvements de stock" sousTitre="Les 200 derniers mouvements : entrées, ventes, inventaires et pertes." />
      <Panneau>
        {!data || data.length === 0 ? (
          <Vide titre="Aucun mouvement" texte="Chaque entrée de marchandise, vente ou inventaire sera tracé ici." />
        ) : (
          <table className="chiffres w-full text-left text-[14px]">
            <thead className="border-b border-trait text-gris">
              <tr>
                <th className="px-4 py-2.5 font-medium">Produit</th>
                <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Type</th>
                <th className="px-4 py-2.5 text-right font-medium">Quantité</th>
                <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Stock après</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-trait">
              {data.map((m) => {
                const p = m.produit as unknown as { id: string; nom: string; unite: string } | null;
                return (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5">
                      {p ? (
                        <Link href={`/produits/${p.id}`} className="font-medium text-encre hover:text-bleu">
                          {p.nom}
                        </Link>
                      ) : (
                        "Produit supprimé"
                      )}
                      <span className="block text-[13px] text-gris">
                        <span className="sm:hidden">{m.type}, </span>
                        {dateHeure(m.created_at)}
                        {m.reference && `, ${m.reference}`}
                        {m.note && `, ${m.note}`}
                      </span>
                    </td>
                    <td className="hidden px-4 py-2.5 sm:table-cell">{m.type}</td>
                    <td className={`px-4 py-2.5 text-right font-semibold ${Number(m.quantite) < 0 ? "text-danger" : "text-ok"}`}>
                      {Number(m.quantite) > 0 ? "+" : ""}
                      {quantite(m.quantite)}
                    </td>
                    <td className="hidden px-4 py-2.5 text-right sm:table-cell">
                      {quantite(m.stock_apres)} {p?.unite}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panneau>
    </>
  );
}
