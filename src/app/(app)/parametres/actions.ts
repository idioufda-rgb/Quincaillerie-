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

const PREFIXE_PUBLIC = "/storage/v1/object/public/logos/";

/** Chemin Storage d'un logo à partir de son URL publique. */
function cheminDepuisUrl(url: string | null) {
  if (!url) return null;
  const i = url.indexOf(PREFIXE_PUBLIC);
  return i === -1 ? null : decodeURIComponent(url.slice(i + PREFIXE_PUBLIC.length));
}

/** Enregistre le logo déjà envoyé dans Storage par le navigateur, et supprime l'ancien. */
export async function enregistrerLogo(chemin: string): Promise<EtatAction> {
  const { supabase, boutique, role } = await getContexte();
  if (role !== "proprietaire") return { erreur: "Seul le propriétaire peut changer le logo." };
  if (!new RegExp(`^${boutique.id}/logo-\\d+\\.png$`).test(chemin)) return { erreur: "Fichier de logo invalide." };

  const { data } = supabase.storage.from("logos").getPublicUrl(chemin);
  const { error } = await supabase.from("boutiques").update({ logo_url: data.publicUrl }).eq("id", boutique.id);
  if (error) return { erreur: messageErreur(error) };

  const ancien = cheminDepuisUrl(boutique.logo_url);
  if (ancien && ancien !== chemin) await supabase.storage.from("logos").remove([ancien]);
  revalidatePath("/", "layout");
  return { ok: "Logo enregistré." };
}

export async function supprimerLogo(): Promise<EtatAction> {
  const { supabase, boutique, role } = await getContexte();
  if (role !== "proprietaire") return { erreur: "Seul le propriétaire peut changer le logo." };
  const { error } = await supabase.from("boutiques").update({ logo_url: null }).eq("id", boutique.id);
  if (error) return { erreur: messageErreur(error) };
  const ancien = cheminDepuisUrl(boutique.logo_url);
  if (ancien) await supabase.storage.from("logos").remove([ancien]);
  revalidatePath("/", "layout");
  return { ok: "Logo retiré." };
}
