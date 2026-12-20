"use server";

import { revalidatePath } from "next/cache";
import { getContexte } from "@/lib/contexte";
import { lireTexte, messageErreur } from "@/lib/format";
import type { EtatAction } from "@/lib/types";

export async function modifierBoutique(_: EtatAction, formData: FormData): Promise<EtatAction> {
  const { supabase, boutique, role } = await getContexte();
  if (role !== "proprietaire") return { erreur: "Seul le propriétaire peut modifier la boutique." };
  const nom = lireTexte(formData.get("nom"));
  if (!nom) return { erreur: "Le nom de la boutique est obligatoire." };

  const { error } = await supabase
    .from("boutiques")
    .update({
      nom,
      adresse: lireTexte(formData.get("adresse")),
      telephone: lireTexte(formData.get("telephone")),
      email: lireTexte(formData.get("email")),
      mentions_facture: lireTexte(formData.get("mentions_facture")),
    })
    .eq("id", boutique.id);
  if (error) return { erreur: messageErreur(error) };
  revalidatePath("/", "layout");
  return { ok: "Informations de la boutique enregistrées." };
}
