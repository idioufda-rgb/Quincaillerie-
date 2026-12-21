# Quincaillerie – gestion de boutique

Application web de gestion pour quincaillerie : catalogue et stock, caisse, factures, crédits clients, dépenses et
tableau de bord. Montants en FCFA, interface en français, pensée d'abord pour le téléphone.

**Stack** : Next.js 16 (App Router), TypeScript, Tailwind CSS 4, Supabase (Postgres, Auth, RLS), Vercel.

L'ancienne version (un seul fichier HTML) est conservée dans [`ancienne-version/`](ancienne-version/index.html).

## Fonctionnalités (version 1)

| Écran | Ce qu'on peut faire |
| --- | --- |
| Accueil | Ventes, encaissements, dépenses et bénéfice net de la période ; reste à encaisser ; valeur du stock ; alertes de stock ; dernières ventes |
| Caisse | Recherche (nom, référence, code-barres), panier, prix détail ou gros, remise, client, paiement (Espèces, Wave, Orange Money, Chèque), monnaie à rendre, vente à crédit |
| Produits | Catalogue, catégories, référence automatique, prix d'achat / détail / gros, seuil d'alerte, entrées de stock, inventaire, pertes, historique |
| Ventes | Liste filtrable (statut, caissier), caissier affiché sur chaque vente et chaque paiement, facture imprimable avec logo, envoi par WhatsApp, encaissement d'un crédit, annulation avec remise en stock |
| Clients | Fiches, historique d'achats, montant dû |
| Dépenses | Saisie, vue par mois et par catégorie |
| Mouvements | Journal de toutes les entrées et sorties de stock |
| Équipe | Le propriétaire ajoute un caissier par son e-mail, avant même qu'il ait un compte ; à son inscription, le caissier arrive directement dans la boutique. Retrait d'un membre, total des ventes par caissier |
| Ma boutique | Logo, nom, coordonnées et mentions affichées sur les factures |

## Sécurité des données

- Chaque table est protégée par **Row Level Security** : un utilisateur ne voit que les données de sa boutique.
- Les opérations sensibles passent par des **fonctions SQL transactionnelles** (`creer_vente`, `mouvement_stock`,
  `ajouter_paiement`, `annuler_vente`) : le stock, la numérotation des factures et les paiements restent cohérents,
  même avec plusieurs caisses en même temps.
- Le stock ne peut pas être modifié directement : seul un mouvement de stock le change, et chaque mouvement est tracé.
- Rôles : le **propriétaire** gère la boutique, l'équipe et les annulations ; un **caissier** vend, encaisse et gère le
  stock. Chaque vente garde l'identité de la personne qui l'a validée.
- Les logos sont dans le bucket Storage public `logos`, en écriture pour le seul propriétaire de la boutique.
- Seule la clé **anon / publishable** est utilisée côté application. Ne mettez jamais la clé `service_role` dans ce projet.

## Mise en route

### 1. Créer la base Supabase

1. Créez un projet sur [supabase.com](https://supabase.com).
2. Ouvrez **SQL Editor** et exécutez, **dans l'ordre**, chaque fichier de `supabase/migrations/` (collez tout le
   contenu, puis **Run**) :
   1. [`20261220230000_schema_initial.sql`](supabase/migrations/20261220230000_schema_initial.sql)
   2. [`20261221080000_equipe_logo_paiements.sql`](supabase/migrations/20261221080000_equipe_logo_paiements.sql)
      (caissiers, logo dans Storage, modes de paiement)
   3. [`20261221193000_invitations_caissiers.sql`](supabase/migrations/20261221193000_invitations_caissiers.sql)
      (invitations de caissiers)
3. Dans **Authentication > URL Configuration** :
   - *Site URL* : l'adresse de production (par exemple `https://quincaillerie.vercel.app`)
   - *Redirect URLs* : ajoutez `http://localhost:3000/auth/callback` et `https://VOTRE-DOMAINE/auth/callback`

### 2. Lancer en local

```bash
npm install
cp .env.example .env.local   # puis remplissez l'URL et la clé anon du projet Supabase
npm run dev
```

Ouvrez <http://localhost:3000>, créez un compte, puis votre boutique.

### 3. Déployer sur Vercel

1. Importez le dépôt GitHub dans Vercel.
2. Ajoutez les variables `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Déployez, puis ajoutez l'URL Vercel dans les *Redirect URLs* de Supabase (étape 1.3).

## Structure

```
src/
  app/
    (auth)/          connexion, inscription, mot de passe
    (app)/           écrans de gestion (accueil, caisse, produits, ventes…)
    auth/callback/   retour des liens reçus par e-mail
    bienvenue/       création de la boutique au premier lancement
  components/        interface commune (boutons, champs, navigation)
  lib/               clients Supabase, contexte utilisateur, types, formatage FCFA
  proxy.ts           rafraîchit la session et protège les pages (ex-middleware)
supabase/migrations/ schéma SQL versionné
```

## Prochaines étapes

- Fournisseurs, achats et dettes fournisseurs
- Devis et commandes clients, transformation en facture
- Retours produits et clôture de caisse journalière
- Import du catalogue depuis Excel, export des ventes en Excel et PDF
- Invitation de vendeurs (rôle `vendeur` déjà prévu dans la base)
- Import des données de l'ancienne version (fichier de sauvegarde JSON)
