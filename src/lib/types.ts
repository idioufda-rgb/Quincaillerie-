// Types des tables Supabase utilisées par l'application.
// À remplacer plus tard par : npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts

export type Role = "proprietaire" | "vendeur";
export type StatutVente = "payee" | "partielle" | "impayee" | "annulee";
export type ModePaiement = "Espèces" | "Wave" | "Orange Money" | "Chèque";
export type TypeMouvement = "Stock initial" | "Entrée" | "Vente" | "Inventaire" | "Perte" | "Annulation vente";

export const MODES_PAIEMENT: ModePaiement[] = ["Espèces", "Wave", "Orange Money", "Chèque"];
export const UNITES = ["Pièce", "Carton", "Sac", "Mètre", "m²", "m³", "kg", "Litre", "Tonne", "Barre", "Rouleau"];
export const CATEGORIES_DEPENSE = ["Loyer", "Transport", "Salaires", "Eau / électricité", "Achat marchandises", "Divers"];

export type Boutique = {
  id: string;
  nom: string;
  adresse: string;
  telephone: string;
  email: string;
  logo_url: string | null;
  mentions_facture: string;
  compteur_vente: number;
  created_at: string;
};

export type Categorie = { id: string; boutique_id: string; nom: string };

export type Produit = {
  id: string;
  boutique_id: string;
  reference: string;
  code_barre: string;
  nom: string;
  categorie_id: string | null;
  fournisseur_id: string | null;
  unite: string;
  prix_achat: number;
  prix_detail: number;
  prix_gros: number;
  tva: number;
  seuil_alerte: number;
  stock: number;
  deleted_at: string | null;
  created_at: string;
};

export type Client = {
  id: string;
  boutique_id: string;
  nom: string;
  prenom: string;
  telephone: string;
  adresse: string;
  email: string;
  created_at: string;
};

export type Vente = {
  id: string;
  boutique_id: string;
  numero: string;
  client_id: string | null;
  vendeur_id: string | null;
  sous_total: number;
  remise: number;
  total: number;
  montant_paye: number;
  annulee_le: string | null;
  motif_annulation: string | null;
  statut: StatutVente;
  created_at: string;
};

export type LigneVente = {
  id: string;
  vente_id: string;
  produit_id: string | null;
  designation: string;
  unite: string;
  quantite: number;
  prix_unitaire: number;
  cout_unitaire: number;
  total: number;
};

export type Paiement = {
  id: string;
  vente_id: string;
  montant: number;
  mode: ModePaiement;
  created_by: string | null;
  created_at: string;
};

export type Mouvement = {
  id: string;
  produit_id: string;
  type: TypeMouvement;
  quantite: number;
  stock_apres: number;
  reference: string;
  note: string;
  created_at: string;
};

export type Depense = {
  id: string;
  libelle: string;
  categorie: string;
  montant: number;
  mode: string;
  date_depense: string;
  created_at: string;
};

export type TableauDeBord = {
  total_ventes: number;
  nombre_ventes: number;
  total_encaisse: number;
  marge_brute: number;
  total_depenses: number;
  reste_a_encaisser: number;
  valeur_stock: number;
  produits_en_alerte: number;
};

/** Résultat standard d'une Server Action utilisée avec useActionState. */
export type EtatAction = { erreur?: string; ok?: string } | null;
