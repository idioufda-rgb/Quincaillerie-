"use server";

import { revalidatePath } from "next/cache";
import { getContexte } from "@/lib/contexte";
import { lireNombre, lireTexte, messageErreur } from "@/lib/format";
import type { EtatAction } from "@/lib/types";

export async function ajouterPaiement(venteId: string, _: EtatAction, formData: FormData): Promise<EtatAction> {
  const { supabase } = await getContexte();
  const montant = Math.round(lireNombre(formData.get("montant")));
  if (montant <= 0) return { erreur: "Indiquez le montant reçu." };

  const { error } = await supabase.rpc("ajouter_paiement", {
    p_vente: venteId,
    p_montant: montant,
    p_mode: lireTexte(formData.get("mode")),
  });
  if (error) return { erreur: messageErreur(error) };
  revalidatePath(`/ventes/${venteId}`);
  revalidatePath("/ventes");
  revalidatePath("/");
  return { ok: "Paiement enregistré." };
}

export async function annulerVente(venteId: string, _: EtatAction, formData: FormData): Promise<EtatAction> {
  const { supabase } = await getContexte();
  const motif = lireTexte(formData.get("motif"));
  if (!motif) return { erreur: "Indiquez le motif de l'annulation." };

  const { error } = await supabase.rpc("annuler_vente", { p_vente: venteId, p_motif: motif });
  if (error) return { erreur: messageErreur(error) };
  revalidatePath(`/ventes/${venteId}`);
  revalidatePath("/ventes");
  revalidatePath("/produits");
  revalidatePath("/");
  return { ok: "Vente annulée. Les produits ont été remis en stock." };
}
