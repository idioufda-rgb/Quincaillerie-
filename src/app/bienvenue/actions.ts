"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { lireTexte, messageErreur } from "@/lib/format";
import type { EtatAction } from "@/lib/types";

export async function creerBoutique(_: EtatAction, formData: FormData): Promise<EtatAction> {
  const nom = lireTexte(formData.get("nom"));
  if (!nom) return { erreur: "Indiquez le nom de la boutique." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("creer_boutique", {
    p_nom: nom,
    p_adresse: lireTexte(formData.get("adresse")),
    p_telephone: lireTexte(formData.get("telephone")),
  });
  if (error) return { erreur: messageErreur(error) };
  redirect("/");
}
