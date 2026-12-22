@AGENTS.md

# Quincaillerie : consignes pour Claude

Application de gestion d'une quincaillerie au Sénégal (stock, caisse, factures, crédits clients, dépenses, équipe).
Le fichier `README.md` décrit les fonctionnalités et l'installation. Lis-le avant une tâche importante.

## Langue et ton

- Réponds en français. Interface, messages d'erreur, noms de tables et de colonnes : en français.
- Montants en FCFA, entiers (`integer` en SQL, jamais de `float`). Quantités en `numeric(12,3)`.
- Dates affichées dans le fuseau `Africa/Dakar` (voir `src/lib/format.ts`).

## Stack

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase (`@supabase/ssr`), Vercel.
- Next.js 16 diffère de ce que tu connais : lis `node_modules/next/dist/docs/` avant de coder.
  - `src/proxy.ts` remplace `middleware.ts` (protection des routes, rafraîchissement de session).
  - `params` et `searchParams` sont des `Promise` ; types globaux `PageProps<"/route">` et `LayoutProps`.
  - Formulaires : Server Actions + `useActionState`, puis `revalidatePath`.

## Organisation du code

- `src/app/(auth)` : connexion, inscription, mot de passe. `src/app/(app)` : l'application (une page par écran).
- `src/lib/contexte.ts` : `getContexte()` renvoie `{ supabase, userId, role, boutique }` et redirige si besoin.
  Toute page ou action de l'application commence par l'appeler.
- `src/components/ui.tsx` : composants de base (Bouton, Champ, Saisie, Panneau, Message…). Réutilise-les.
- `src/lib/types.ts` : types partagés ; `src/lib/equipe.ts` : noms des caissiers et membres.

## Base de données (Supabase)

- Le schéma est dans `supabase/migrations/`, un fichier SQL horodaté par changement, exécuté dans l'ordre.
- Ne modifie jamais une migration déjà exécutée : crée un nouveau fichier `AAAAMMJJHHMMSS_description.sql`, additif
  (`if not exists`, `create or replace`). Demande confirmation avant tout `drop` qui perd des données.
- RLS activée sur toutes les tables, sans exception. Accès par boutique via `est_membre()` / `est_proprietaire()`.
- Les opérations sensibles passent par des fonctions SQL transactionnelles (`creer_vente`, `mouvement_stock`,
  `ajouter_paiement`, `annuler_vente`, `ajouter_membre`) : ne les contourne pas par des `insert` / `update` directs.
- Le stock ne change que par un mouvement de stock (protégé par un trigger).
- Rôles : `proprietaire` (tout) et `vendeur` = caissier (vend, encaisse, gère le stock ; n'annule pas de vente et ne
  gère ni la boutique ni l'équipe). Vérifie le rôle côté SQL ET côté Server Action.
- Après une nouvelle migration, teste qu'un utilisateur d'une autre boutique ne peut ni lire ni modifier les données.

## Sécurité des clés

- Côté application : uniquement `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` (clé publishable).
- Jamais de clé `service_role` / `secret` dans le code client ni avec le préfixe `NEXT_PUBLIC_`.
- `.env.local` n'est jamais commité (déjà dans `.gitignore`).

## Avant de dire qu'une tâche est finie

1. `npm run lint` et `npm run build` passent sans erreur.
2. Le parcours concerné a été testé avec `npm run dev`, sur mobile (≈ 390 px) et sur ordinateur.
3. Si le schéma a changé : nouvelle migration dans `supabase/migrations/` + rappel de l'exécuter dans le SQL Editor
   de Supabase.
4. Mets à jour `README.md` si une fonctionnalité change.

## Déploiement

Chaque `git push` sur `main` déclenche un déploiement automatique sur Vercel.
