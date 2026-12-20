"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getContexte } from "@/lib/contexte";
import { lireNombre, lireTexte, messageErreur } from "@/lib/format";
import type { EtatAction } from "@/lib/types";

type Supabase = Awaited<ReturnType<typeof getContexte>>["supabase"];

/** Retourne l'id de la catégorie choisie, ou crée la nouvelle catégorie saisie. */
async function resoudreCategorie(supabase: Supabase, boutiqueId: string, formData: FormData) {
  const nouvelle = lireTexte(formData.get("nouvelle_categorie"));
  if (nouvelle) {
    const { data: existante } = await supabase
      .from("categories")
      .select("id")
      .eq("boutique_id", boutiqueId)
      .ilike("nom", nouvelle)
      .maybeSingle();
    if (existante) return existante.id as string;
    const { data, error } = await supabase
      .from("categories")
      .insert({ boutique_id: boutiqueId, nom: nouvelle })
      .select("id")
      .single();
    if (error) throw error;
    return data.id as string;
  }
  const id = lireTexte(formData.get("categorie_id"));
  return id || null;
}

function prefixe(nomCategorie: string | null) {
  const p = (nomCategorie ?? "")
    .normalize("NFD")
    .replace(/[^A-Za-z]/g, "")
    .slice(0, 3)
    .toUpperCase();
  return p.length === 3 ? p : "PRD";
}

/** Référence automatique : 3 lettres de la catégorie + numéro (ex. PLO-0007). */
async function genererReference(supabase: Supabase, boutiqueId: string, categorieId: string | null) {
  let nomCat: string | null = null;
  if (categorieId) {
    const { data } = await supabase.from("categories").select("nom").eq("id", categorieId).maybeSingle();
    nomCat = data?.nom ?? null;
  }
  const p = prefixe(nomCat);
  const { data } = await supabase
    .from("produits")
    .select("reference")
    .eq("boutique_id", boutiqueId)
    .like("reference", `${p}-%`);
  const max = (data ?? []).reduce((m, r) => Math.max(m, Number(String(r.reference).split("-")[1]) || 0), 0);
  return `${p}-${String(max + 1).padStart(4, "0")}`;
}

function champsProduit(formData: FormData) {
  const prixDetail = Math.round(lireNombre(formData.get("prix_detail")));
  const prixGros = Math.round(lireNombre(formData.get("prix_gros")));
  return {
    nom: lireTexte(formData.get("nom")),
    reference: lireTexte(formData.get("reference")),
    code_barre: lireTexte(formData.get("code_barre")),
    unite: lireTexte(formData.get("unite")) || "Pièce",
    prix_achat: Math.round(lireNombre(formData.get("prix_achat"))),
    prix_detail: prixDetail,
    prix_gros: prixGros || prixDetail,
    tva: lireNombre(formData.get("tva")),
    seuil_alerte: lireNombre(formData.get("seuil_alerte")),
  };
}

function verifier(c: ReturnType<typeof champsProduit>): string | null {
  if (!c.nom) return "Le nom du produit est obligatoire.";
  if (c.prix_detail <= 0) return "Indiquez le prix de vente au détail.";
  if (c.prix_achat < 0 || c.prix_gros < 0) return "Les prix ne peuvent pas être négatifs.";
  if (c.seuil_alerte < 0) return "Le seuil d'alerte ne peut pas être négatif.";
  return null;
}

export async function creerProduit(_: EtatAction, formData: FormData): Promise<EtatAction> {
  const { supabase, boutique } = await getContexte();
  const c = champsProduit(formData);
  const erreur = verifier(c);
  if (erreur) return { erreur };
  const stockInitial = lireNombre(formData.get("stock_initial"));
  if (stockInitial < 0) return { erreur: "Le stock initial ne peut pas être négatif." };

  let id: string;
  try {
    const categorieId = await resoudreCategorie(supabase, boutique.id, formData);
    const reference = c.reference || (await genererReference(supabase, boutique.id, categorieId));
    const { data, error } = await supabase
      .from("produits")
      .insert({ ...c, reference, categorie_id: categorieId, boutique_id: boutique.id })
      .select("id")
      .single();
    if (error) return { erreur: messageErreur(error) };
    id = data.id;

    if (stockInitial > 0) {
      const { error: e2 } = await supabase.rpc("mouvement_stock", {
        p_produit: id,
        p_type: "Stock initial",
        p_quantite: stockInitial,
        p_note: "",
      });
      if (e2) return { erreur: `Produit créé, mais le stock initial n'a pas été enregistré : ${messageErreur(e2)}` };
    }
  } catch (e) {
    return { erreur: messageErreur(e as { message?: string; code?: string }) };
  }

  revalidatePath("/produits");
  if (formData.get("suivant") === "1") redirect(`/produits/nouveau?ajoute=${encodeURIComponent(c.nom)}`);
  redirect(`/produits/${id}`);
}

export async function modifierProduit(id: string, _: EtatAction, formData: FormData): Promise<EtatAction> {
  const { supabase, boutique } = await getContexte();
  const c = champsProduit(formData);
  const erreur = verifier(c);
  if (erreur) return { erreur };
  try {
    const categorieId = await resoudreCategorie(supabase, boutique.id, formData);
    const reference = c.reference || (await genererReference(supabase, boutique.id, categorieId));
    const { error } = await supabase
      .from("produits")
      .update({ ...c, reference, categorie_id: categorieId })
      .eq("id", id)
      .eq("boutique_id", boutique.id);
    if (error) return { erreur: messageErreur(error) };
  } catch (e) {
    return { erreur: messageErreur(e as { message?: string; code?: string }) };
  }
  revalidatePath("/produits");
  revalidatePath(`/produits/${id}`);
  return { ok: "Modifications enregistrées." };
}

export async function mouvementStock(id: string, _: EtatAction, formData: FormData): Promise<EtatAction> {
  const { supabase } = await getContexte();
  const type = lireTexte(formData.get("type"));
  const q = lireNombre(formData.get("quantite"));
  if (!["Entrée", "Inventaire", "Perte"].includes(type)) return { erreur: "Choisissez un type de mouvement." };
  if (q < 0 || (type !== "Inventaire" && q === 0)) return { erreur: "Indiquez une quantité valide." };

  const { data, error } = await supabase.rpc("mouvement_stock", {
    p_produit: id,
    p_type: type,
    p_quantite: q,
    p_note: lireTexte(formData.get("note")),
  });
  if (error) return { erreur: messageErreur(error) };
  revalidatePath(`/produits/${id}`);
  revalidatePath("/produits");
  return { ok: `Stock mis à jour : ${String(data).replace(".", ",")}` };
}

export async function supprimerProduit(id: string) {
  const { supabase, boutique } = await getContexte();
  await supabase
    .from("produits")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("boutique_id", boutique.id);
  revalidatePath("/produits");
  redirect("/produits");
}
