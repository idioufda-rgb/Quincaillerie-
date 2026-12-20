import type { Metadata } from "next";
import { getContexte } from "@/lib/contexte";
import type { ClientCaisse, ProduitCaisse } from "./caisse";
import { CaisseClient } from "./caisse-client";

export const metadata: Metadata = { title: "Caisse" };

export default async function PageCaisse() {
  const { supabase, boutique } = await getContexte();

  const [{ data: produits }, { data: clients }] = await Promise.all([
    supabase
      .from("produits")
      .select("id, nom, reference, code_barre, unite, prix_detail, prix_gros, stock")
      .eq("boutique_id", boutique.id)
      .is("deleted_at", null)
      .order("nom")
      .limit(2000),
    supabase
      .from("clients")
      .select("id, nom, prenom, telephone")
      .eq("boutique_id", boutique.id)
      .is("deleted_at", null)
      .order("nom")
      .limit(2000),
  ]);

  return (
    <CaisseClient
      boutiqueId={boutique.id}
      produits={(produits ?? []).map((p) => ({ ...p, stock: Number(p.stock) })) as ProduitCaisse[]}
      clients={(clients ?? []) as ClientCaisse[]}
    />
  );
}
