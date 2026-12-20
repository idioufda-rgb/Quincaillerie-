"use server";

import { revalidatePath } from "next/cache";
import { getContexte } from "@/lib/contexte";
import { messageErreur } from "@/lib/format";
import { MODES_PAIEMENT, type ModePaiement } from "@/lib/types";

export type LignePanier = { produit_id: string; quantite: number; prix_unitaire: number };

export type DonneesVente = {
  client_id: string | null;
  lignes: LignePanier[];
  remise: number;
  montant_paye: number;
  mode: ModePaiement;
};

export async function creerVente(d: DonneesVente): Promise<{ erreur?: string; id?: string }> {
  const { supabase, boutique } = await getContexte();

  if (!d.lignes.length) return { erreur: "Le panier est vide." };
  if (!MODES_PAIEMENT.includes(d.mode)) return { erreur: "Mode de paiement invalide." };

  const { data, error } = await supabase.rpc("creer_vente", {
    p_boutique: boutique.id,
    p_client: d.client_id,
    p_lignes: d.lignes.map((l) => ({
      produit_id: l.produit_id,
      quantite: Number(l.quantite),
      prix_unitaire: Math.round(Number(l.prix_unitaire)),
    })),
    p_remise: Math.round(Number(d.remise) || 0),
    p_montant_paye: Math.round(Number(d.montant_paye) || 0),
    p_mode: d.mode,
  });
  if (error) return { erreur: messageErreur(error) };

  revalidatePath("/");
  revalidatePath("/ventes");
  revalidatePath("/produits");
  return { id: data as string };
}

export async function creerClientRapide(c: {
  nom: string;
  prenom: string;
  telephone: string;
}): Promise<{ erreur?: string; client?: { id: string; nom: string; prenom: string; telephone: string } }> {
  const { supabase, boutique } = await getContexte();
  const nom = c.nom.trim();
  if (!nom) return { erreur: "Le nom du client est obligatoire." };

  const { data, error } = await supabase
    .from("clients")
    .insert({ boutique_id: boutique.id, nom, prenom: c.prenom.trim(), telephone: c.telephone.trim() })
    .select("id, nom, prenom, telephone")
    .single();
  if (error) return { erreur: messageErreur(error) };
  revalidatePath("/clients");
  return { client: data };
}
