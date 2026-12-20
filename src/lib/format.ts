const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const quantiteFmt = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });

/** 12500 -> « 12 500 FCFA » */
export function fcfa(montant: number | null | undefined): string {
  return `${nombre.format(Math.round(montant ?? 0))} FCFA`;
}

/** 12.5 -> « 12,5 » */
export function quantite(q: number | string | null | undefined): string {
  return quantiteFmt.format(Number(q ?? 0));
}

export function dateCourte(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Africa/Dakar" });
}

export function dateHeure(iso: string): string {
  return new Date(iso).toLocaleString("fr-FR", {
    timeZone: "Africa/Dakar",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Lit un nombre saisi par l'utilisateur (« 12,5 », « 12 500 »). */
export function lireNombre(valeur: FormDataEntryValue | string | null | undefined): number {
  if (valeur == null) return 0;
  const n = Number(String(valeur).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function lireTexte(valeur: FormDataEntryValue | null | undefined): string {
  return String(valeur ?? "").trim();
}

export const LIBELLE_STATUT: Record<string, string> = {
  payee: "Payée",
  partielle: "Partiellement payée",
  impayee: "Impayée",
  annulee: "Annulée",
};

export type NiveauStock = "rupture" | "faible" | "normal";

export function niveauStock(stock: number, seuil: number): NiveauStock {
  if (stock <= 0) return "rupture";
  if (stock <= seuil) return "faible";
  return "normal";
}

/** Traduit les erreurs Postgres/Supabase en message lisible. */
export function messageErreur(e: { message?: string; code?: string } | null | undefined): string {
  if (!e) return "Une erreur est survenue.";
  if (e.code === "23505") return "Cette valeur existe déjà (référence ou nom en double).";
  if (e.code === "42501") return "Vous n'avez pas les droits pour cette action.";
  return e.message || "Une erreur est survenue.";
}
