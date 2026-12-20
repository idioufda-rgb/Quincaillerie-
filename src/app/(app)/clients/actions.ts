"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getContexte } from "@/lib/contexte";
import { lireTexte, messageErreur } from "@/lib/format";
import type { EtatAction } from "@/lib/types";

function champs(formData: FormData) {
  return {
    nom: lireTexte(formData.get("nom")),
    prenom: lireTexte(formData.get("prenom")),
    telephone: lireTexte(formData.get("telephone")),
    adresse: lireTexte(formData.get("adresse")),
    email: lireTexte(formData.get("email")),
  };
}

export async function creerClient(_: EtatAction, formData: FormData): Promise<EtatAction> {
  const { supabase, boutique } = await getContexte();
  const c = champs(formData);
  if (!c.nom) return { erreur: "Le nom du client est obligatoire." };
  const { data, error } = await supabase.from("clients").insert({ ...c, boutique_id: boutique.id }).select("id").single();
  if (error) return { erreur: messageErreur(error) };
  revalidatePath("/clients");
  redirect(`/clients/${data.id}`);
}

export async function modifierClient(id: string, _: EtatAction, formData: FormData): Promise<EtatAction> {
  const { supabase, boutique } = await getContexte();
  const c = champs(formData);
  if (!c.nom) return { erreur: "Le nom du client est obligatoire." };
  const { error } = await supabase.from("clients").update(c).eq("id", id).eq("boutique_id", boutique.id);
  if (error) return { erreur: messageErreur(error) };
  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  return { ok: "Fiche client enregistrée." };
}
