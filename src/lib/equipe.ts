import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

export type Membre = { user_id: string; role: Role; created_at: string; nom: string; email: string };

/** Nom affichable d'un utilisateur : son nom, sinon son e-mail. */
function nomAffiche(p: { nom_complet: string; email: string }) {
  return p.nom_complet.trim() || p.email || "Utilisateur";
}

/**
 * Noms des utilisateurs (caissiers, propriétaire) à partir de leurs identifiants.
 * La RLS ne renvoie que les collègues, y compris les anciens caissiers qui ont fait des ventes.
 */
export async function nomsUtilisateurs(supabase: SupabaseClient, ids: (string | null)[]) {
  const uniques = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const noms = new Map<string, string>();
  if (uniques.length === 0) return noms;
  const { data } = await supabase.from("profils").select("id, nom_complet, email").in("id", uniques);
  for (const p of data ?? []) noms.set(p.id, nomAffiche(p));
  return noms;
}

/** Membres actuels de la boutique, propriétaire en premier. */
export async function membresBoutique(supabase: SupabaseClient, boutiqueId: string): Promise<Membre[]> {
  const { data: membres } = await supabase
    .from("membres")
    .select("user_id, role, created_at")
    .eq("boutique_id", boutiqueId)
    .order("created_at");
  const liste = membres ?? [];
  const { data: profils } = await supabase
    .from("profils")
    .select("id, nom_complet, email")
    .in("id", liste.map((m) => m.user_id));
  const parId = new Map((profils ?? []).map((p) => [p.id, p]));
  return liste
    .map((m) => {
      const p = parId.get(m.user_id);
      return {
        user_id: m.user_id,
        role: m.role as Role,
        created_at: m.created_at,
        nom: p ? nomAffiche(p) : "Utilisateur",
        email: p?.email ?? "",
      };
    })
    .sort((a, b) => (a.role === b.role ? 0 : a.role === "proprietaire" ? -1 : 1));
}

export const LIBELLE_ROLE: Record<Role, string> = { proprietaire: "Propriétaire", vendeur: "Caissier" };
