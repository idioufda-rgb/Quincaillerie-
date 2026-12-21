"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { lireTexte } from "@/lib/format";
import type { EtatAction } from "@/lib/types";

async function origine() {
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

export async function connexion(_: EtatAction, formData: FormData): Promise<EtatAction> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: lireTexte(formData.get("email")),
    password: String(formData.get("password") ?? ""),
  });
  if (error) {
    return {
      erreur:
        error.code === "email_not_confirmed"
          ? "Confirmez d'abord votre adresse e-mail avec le lien reçu."
          : "E-mail ou mot de passe incorrect.",
    };
  }
  redirect("/");
}

export async function inscription(_: EtatAction, formData: FormData): Promise<EtatAction> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { erreur: "Le mot de passe doit contenir au moins 8 caractères." };
  if (password !== String(formData.get("confirmation") ?? ""))
    return { erreur: "Les deux mots de passe ne sont pas identiques." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: lireTexte(formData.get("email")),
    password,
    options: {
      data: { nom_complet: lireTexte(formData.get("nom_complet")) },
      emailRedirectTo: `${await origine()}/auth/callback?next=/bienvenue`,
    },
  });
  if (error) return { erreur: error.message };
  if (data.session) redirect("/bienvenue");
  return { ok: "Compte créé. Ouvrez l'e-mail reçu et cliquez sur le lien pour l'activer." };
}

export async function motDePasseOublie(_: EtatAction, formData: FormData): Promise<EtatAction> {
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(lireTexte(formData.get("email")), {
    redirectTo: `${await origine()}/auth/callback?next=/auth/nouveau-mot-de-passe`,
  });
  // Même message dans tous les cas : on ne révèle pas si l'adresse existe.
  return { ok: "Si cette adresse correspond à un compte, un e-mail vient de vous être envoyé." };
}

export async function nouveauMotDePasse(_: EtatAction, formData: FormData): Promise<EtatAction> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { erreur: "Le mot de passe doit contenir au moins 8 caractères." };
  if (password !== String(formData.get("confirmation") ?? ""))
    return { erreur: "Les deux mots de passe ne sont pas identiques." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { erreur: "Le lien a expiré. Demandez un nouvel e-mail de réinitialisation." };
  redirect("/");
}

export async function deconnexion() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}
