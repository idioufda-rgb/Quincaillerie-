"use server";

import { revalidatePath } from "next/cache";
import { getContexte } from "@/lib/contexte";
import { lireNombre, lireTexte, messageErreur } from "@/lib/format";
import type { EtatAction } from "@/lib/types";

export async function creerDepense(_: EtatAction, formData: FormData): Promise<EtatAction> {
  const { supabase, boutique } = await getContexte();
  const libelle = lireTexte(formData.get("libelle"));
  const montant = Math.round(lireNombre(formData.get("montant")));
  if (!libelle) return { erreur: "Indiquez à quoi correspond la dépense." };
  if (montant <= 0) return { erreur: "Indiquez un montant supérieur à 0." };

  const { error } = await supabase.from("depenses").insert({
    boutique_id: boutique.id,
    libelle,
    montant,
    categorie: lireTexte(formData.get("categorie")) || "Divers",
    mode: lireTexte(formData.get("mode")) || "Espèces",
    date_depense: lireTexte(formData.get("date_depense")) || new Date().toISOString().slice(0, 10),
  });
  if (error) return { erreur: messageErreur(error) };
  revalidatePath("/depenses");
  revalidatePath("/");
  return { ok: `Dépense de ${montant.toLocaleString("fr-FR")} FCFA enregistrée.` };
}

export async function supprimerDepense(id: string) {
  const { supabase, boutique } = await getContexte();
  await supabase
    .from("depenses")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("boutique_id", boutique.id);
  revalidatePath("/depenses");
  revalidatePath("/");
}
