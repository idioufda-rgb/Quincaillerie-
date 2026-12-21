"use server";

import { revalidatePath } from "next/cache";
import { getContexte } from "@/lib/contexte";
import { lireTexte, messageErreur } from "@/lib/format";
import type { EtatAction } from "@/lib/types";

export async function ajouterCaissier(_: EtatAction, formData: FormData): Promise<EtatAction> {
  const { supabase, boutique, role } = await getContexte();
  if (role !== "proprietaire") return { erreur: "Seul le propriétaire peut ajouter un caissier." };
  const email = lireTexte(formData.get("email")).toLowerCase();
  if (!email.includes("@")) return { erreur: "Saisissez l'adresse e-mail du caissier." };

  const { error } = await supabase.rpc("ajouter_membre", { p_boutique: boutique.id, p_email: email });
  if (error) return { erreur: messageErreur(error) };
  revalidatePath("/equipe");
  return { ok: `${email} fait maintenant partie de l'équipe. Il peut se connecter et ouvrir la caisse.` };
}

export async function retirerMembre(userId: string) {
  const { supabase, boutique, role, userId: moi } = await getContexte();
  if (role !== "proprietaire" || userId === moi) return;
  await supabase.from("membres").delete().eq("boutique_id", boutique.id).eq("user_id", userId);
  revalidatePath("/equipe");
}
