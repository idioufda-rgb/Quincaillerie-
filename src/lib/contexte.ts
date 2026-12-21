import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Boutique, Role } from "@/lib/types";

/**
 * Utilisateur connecté + boutique active. Redirige vers /connexion si
 * personne n'est connecté, et vers /bienvenue si l'utilisateur n'a pas
 * encore de boutique. Mis en cache pour la durée de la requête.
 */
export const getContexte = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/connexion");

  const chercherMembre = () =>
    supabase
      .from("membres")
      .select("role, boutique:boutiques(*)")
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

  let { data: membre } = await chercherMembre();
  if (!membre?.boutique) {
    // Caissier invité par un propriétaire : il rejoint sa boutique automatiquement.
    const { data: ajoutees } = await supabase.rpc("accepter_invitations");
    if (ajoutees) ({ data: membre } = await chercherMembre());
  }

  if (!membre?.boutique) redirect("/bienvenue");

  return {
    supabase,
    userId,
    email: (data?.claims?.email as string | undefined) ?? "",
    role: membre.role as Role,
    boutique: membre.boutique as unknown as Boutique,
  };
});
