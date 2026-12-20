-- =====================================================================
-- Quincaillerie – schéma initial
-- Montants en FCFA (integer). Quantités en numeric(12,3) (mètres, kg…).
-- Chaque donnée appartient à une boutique ; l'accès passe par la table
-- « membres » (RLS). Les opérations sensibles (ventes, stock, paiements)
-- passent uniquement par des fonctions RPC transactionnelles.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Fonctions utilitaires
-- ---------------------------------------------------------------------
create or replace function public.maj_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 1. Profils (liés à auth.users)
-- ---------------------------------------------------------------------
create table public.profils (
  id uuid primary key references auth.users (id) on delete cascade,
  nom_complet text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profils enable row level security;

create policy "profil : lecture par soi" on public.profils
  for select using ((select auth.uid()) = id);
create policy "profil : modification par soi" on public.profils
  for update using ((select auth.uid()) = id);

create or replace function public.creer_profil()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profils (id, nom_complet)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nom_complet', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.creer_profil();

-- ---------------------------------------------------------------------
-- 2. Boutiques et membres
-- ---------------------------------------------------------------------
create table public.boutiques (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (length(trim(nom)) > 0),
  adresse text not null default '',
  telephone text not null default '',
  email text not null default '',
  logo_url text,
  mentions_facture text not null default '',
  compteur_vente integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger boutiques_updated_at before update on public.boutiques
  for each row execute function public.maj_updated_at();

create table public.membres (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'vendeur' check (role in ('proprietaire', 'vendeur')),
  created_at timestamptz not null default now(),
  unique (boutique_id, user_id)
);

create index membres_user_id_idx on public.membres (user_id);

create or replace function public.est_membre(p_boutique uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membres m
    where m.boutique_id = p_boutique and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.est_proprietaire(p_boutique uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membres m
    where m.boutique_id = p_boutique and m.user_id = (select auth.uid())
      and m.role = 'proprietaire'
  );
$$;

alter table public.boutiques enable row level security;
alter table public.membres enable row level security;

create policy "boutique : lecture par les membres" on public.boutiques
  for select using (public.est_membre(id));
create policy "boutique : modification par le propriétaire" on public.boutiques
  for update using (public.est_proprietaire(id));
-- pas d'insert/delete direct : création via creer_boutique()

create policy "membres : lecture par les membres" on public.membres
  for select using (public.est_membre(boutique_id));
create policy "membres : ajout par le propriétaire" on public.membres
  for insert with check (public.est_proprietaire(boutique_id));
create policy "membres : retrait par le propriétaire" on public.membres
  for delete using (public.est_proprietaire(boutique_id) and user_id <> (select auth.uid()));

-- ---------------------------------------------------------------------
-- 3. Catalogue : catégories, fournisseurs, produits
-- ---------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques (id) on delete cascade,
  nom text not null check (length(trim(nom)) > 0),
  created_at timestamptz not null default now()
);
create unique index categories_nom_unique on public.categories (boutique_id, lower(nom));

create table public.fournisseurs (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques (id) on delete cascade,
  nom text not null check (length(trim(nom)) > 0),
  telephone text not null default '',
  adresse text not null default '',
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index fournisseurs_boutique_idx on public.fournisseurs (boutique_id);

create table public.produits (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques (id) on delete cascade,
  reference text not null default '',
  code_barre text not null default '',
  nom text not null check (length(trim(nom)) > 0),
  categorie_id uuid references public.categories (id) on delete set null,
  fournisseur_id uuid references public.fournisseurs (id) on delete set null,
  unite text not null default 'Pièce',
  prix_achat integer not null default 0 check (prix_achat >= 0),
  prix_detail integer not null default 0 check (prix_detail >= 0),
  prix_gros integer not null default 0 check (prix_gros >= 0),
  tva numeric(5,2) not null default 0 check (tva >= 0 and tva <= 100),
  seuil_alerte numeric(12,3) not null default 5 check (seuil_alerte >= 0),
  stock numeric(12,3) not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index produits_boutique_idx on public.produits (boutique_id) where deleted_at is null;
create index produits_categorie_idx on public.produits (categorie_id);
create index produits_fournisseur_idx on public.produits (fournisseur_id);
create unique index produits_reference_unique on public.produits (boutique_id, reference)
  where deleted_at is null and reference <> '';

create trigger produits_updated_at before update on public.produits
  for each row execute function public.maj_updated_at();

-- Le stock ne peut changer que via les fonctions RPC (qui posent un drapeau
-- local à la transaction). Un produit est toujours créé avec un stock à 0.
create or replace function public.proteger_stock()
returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('quinc.autoriser_stock', true), '') = 'oui' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.stock := 0;
  elsif new.stock is distinct from old.stock then
    raise exception 'Le stock se modifie uniquement par un mouvement de stock.';
  end if;
  return new;
end $$;

create trigger produits_proteger_stock before insert or update on public.produits
  for each row execute function public.proteger_stock();

alter table public.categories enable row level security;
alter table public.fournisseurs enable row level security;
alter table public.produits enable row level security;

create policy "categories : lecture" on public.categories for select using (public.est_membre(boutique_id));
create policy "categories : ajout" on public.categories for insert with check (public.est_membre(boutique_id));
create policy "categories : modification" on public.categories for update using (public.est_membre(boutique_id));
create policy "categories : suppression" on public.categories for delete using (public.est_proprietaire(boutique_id));

create policy "fournisseurs : lecture" on public.fournisseurs for select using (public.est_membre(boutique_id));
create policy "fournisseurs : ajout" on public.fournisseurs for insert with check (public.est_membre(boutique_id));
create policy "fournisseurs : modification" on public.fournisseurs for update using (public.est_membre(boutique_id));

create policy "produits : lecture" on public.produits for select using (public.est_membre(boutique_id));
create policy "produits : ajout" on public.produits for insert with check (public.est_membre(boutique_id));
create policy "produits : modification" on public.produits for update using (public.est_membre(boutique_id));
-- suppression douce (deleted_at) : pas de delete direct

-- ---------------------------------------------------------------------
-- 4. Clients
-- ---------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques (id) on delete cascade,
  nom text not null check (length(trim(nom)) > 0),
  prenom text not null default '',
  telephone text not null default '',
  adresse text not null default '',
  email text not null default '',
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index clients_boutique_idx on public.clients (boutique_id) where deleted_at is null;

alter table public.clients enable row level security;
create policy "clients : lecture" on public.clients for select using (public.est_membre(boutique_id));
create policy "clients : ajout" on public.clients for insert with check (public.est_membre(boutique_id));
create policy "clients : modification" on public.clients for update using (public.est_membre(boutique_id));

-- ---------------------------------------------------------------------
-- 5. Ventes, lignes, paiements, mouvements de stock
--    (lecture seule pour le client : écriture via RPC)
-- ---------------------------------------------------------------------
create table public.ventes (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques (id) on delete cascade,
  numero text not null,
  client_id uuid references public.clients (id) on delete set null,
  vendeur_id uuid references auth.users (id) on delete set null,
  sous_total integer not null check (sous_total >= 0),
  remise integer not null default 0 check (remise >= 0),
  total integer not null check (total >= 0),
  montant_paye integer not null default 0 check (montant_paye >= 0),
  annulee_le timestamptz,
  motif_annulation text,
  statut text generated always as (
    case
      when annulee_le is not null then 'annulee'
      when montant_paye >= total then 'payee'
      when montant_paye > 0 then 'partielle'
      else 'impayee'
    end
  ) stored,
  created_at timestamptz not null default now(),
  unique (boutique_id, numero)
);
create index ventes_boutique_date_idx on public.ventes (boutique_id, created_at desc);
create index ventes_client_idx on public.ventes (client_id);
create index ventes_statut_idx on public.ventes (boutique_id, statut);

create table public.lignes_vente (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques (id) on delete cascade,
  vente_id uuid not null references public.ventes (id) on delete cascade,
  produit_id uuid references public.produits (id) on delete set null,
  designation text not null,
  unite text not null default 'Pièce',
  quantite numeric(12,3) not null check (quantite > 0),
  prix_unitaire integer not null check (prix_unitaire >= 0),
  cout_unitaire integer not null default 0 check (cout_unitaire >= 0),
  total integer not null check (total >= 0),
  created_at timestamptz not null default now()
);
create index lignes_vente_vente_idx on public.lignes_vente (vente_id);
create index lignes_vente_produit_idx on public.lignes_vente (produit_id);

create table public.paiements (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques (id) on delete cascade,
  vente_id uuid not null references public.ventes (id) on delete cascade,
  montant integer not null check (montant > 0),
  mode text not null check (mode in ('Espèces', 'Wave', 'Orange Money', 'Virement', 'Chèque')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index paiements_vente_idx on public.paiements (vente_id);
create index paiements_boutique_date_idx on public.paiements (boutique_id, created_at desc);

create table public.mouvements_stock (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques (id) on delete cascade,
  produit_id uuid not null references public.produits (id) on delete cascade,
  type text not null check (type in ('Stock initial', 'Entrée', 'Vente', 'Inventaire', 'Perte', 'Annulation vente')),
  quantite numeric(12,3) not null,
  stock_apres numeric(12,3) not null,
  reference text not null default '',
  note text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index mouvements_produit_idx on public.mouvements_stock (produit_id, created_at desc);
create index mouvements_boutique_date_idx on public.mouvements_stock (boutique_id, created_at desc);

alter table public.ventes enable row level security;
alter table public.lignes_vente enable row level security;
alter table public.paiements enable row level security;
alter table public.mouvements_stock enable row level security;

create policy "ventes : lecture" on public.ventes for select using (public.est_membre(boutique_id));
create policy "lignes : lecture" on public.lignes_vente for select using (public.est_membre(boutique_id));
create policy "paiements : lecture" on public.paiements for select using (public.est_membre(boutique_id));
create policy "mouvements : lecture" on public.mouvements_stock for select using (public.est_membre(boutique_id));

-- ---------------------------------------------------------------------
-- 6. Dépenses
-- ---------------------------------------------------------------------
create table public.depenses (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques (id) on delete cascade,
  libelle text not null check (length(trim(libelle)) > 0),
  categorie text not null default 'Divers',
  montant integer not null check (montant > 0),
  mode text not null default 'Espèces',
  date_depense date not null default current_date,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index depenses_boutique_date_idx on public.depenses (boutique_id, date_depense desc) where deleted_at is null;

alter table public.depenses enable row level security;
create policy "depenses : lecture" on public.depenses for select using (public.est_membre(boutique_id));
create policy "depenses : ajout" on public.depenses for insert with check (public.est_membre(boutique_id));
create policy "depenses : modification" on public.depenses for update using (public.est_membre(boutique_id));

-- =====================================================================
-- 7. Fonctions RPC (transactionnelles)
-- =====================================================================

-- Création d'une boutique + rôle propriétaire + catégories par défaut
create or replace function public.creer_boutique(p_nom text, p_adresse text default '', p_telephone text default '')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'Non connecté.'; end if;
  if coalesce(trim(p_nom), '') = '' then raise exception 'Le nom de la boutique est obligatoire.'; end if;

  insert into public.boutiques (nom, adresse, telephone)
  values (trim(p_nom), coalesce(p_adresse, ''), coalesce(p_telephone, ''))
  returning id into v_id;

  insert into public.membres (boutique_id, user_id, role) values (v_id, v_uid, 'proprietaire');

  insert into public.categories (boutique_id, nom)
  select v_id, c from unnest(array[
    'Briques et blocs', 'Carrelage et revêtements', 'Plomberie', 'Électricité',
    'Peinture', 'Matériaux de construction', 'Outillage', 'Divers'
  ]) as c;

  return v_id;
end $$;

-- Mouvement de stock manuel : Stock initial, Entrée, Inventaire (stock compté), Perte
create or replace function public.mouvement_stock(p_produit uuid, p_type text, p_quantite numeric, p_note text default '')
returns numeric language plpgsql security definer set search_path = '' as $$
declare
  v_p public.produits%rowtype;
  v_delta numeric(12,3);
  v_nouveau numeric(12,3);
begin
  select * into v_p from public.produits where id = p_produit and deleted_at is null for update;
  if not found then raise exception 'Produit introuvable.'; end if;
  if not public.est_membre(v_p.boutique_id) then raise exception 'Accès refusé.'; end if;
  if p_quantite is null or p_quantite < 0 then raise exception 'Quantité invalide.'; end if;

  case p_type
    when 'Stock initial', 'Entrée' then
      if p_quantite = 0 then raise exception 'La quantité doit être supérieure à 0.'; end if;
      v_delta := p_quantite;
    when 'Perte' then
      if p_quantite = 0 then raise exception 'La quantité doit être supérieure à 0.'; end if;
      if p_quantite > v_p.stock then raise exception 'Quantité supérieure au stock disponible (%).', v_p.stock; end if;
      v_delta := -p_quantite;
    when 'Inventaire' then
      v_delta := p_quantite - v_p.stock;  -- p_quantite = stock compté
    else
      raise exception 'Type de mouvement inconnu : %', p_type;
  end case;

  v_nouveau := v_p.stock + v_delta;
  perform set_config('quinc.autoriser_stock', 'oui', true);
  update public.produits set stock = v_nouveau where id = v_p.id;
  perform set_config('quinc.autoriser_stock', '', true);

  insert into public.mouvements_stock (boutique_id, produit_id, type, quantite, stock_apres, note, created_by)
  values (v_p.boutique_id, v_p.id, p_type, v_delta, v_nouveau, coalesce(p_note, ''), (select auth.uid()));

  return v_nouveau;
end $$;

-- Création d'une vente complète.
-- p_lignes : [{"produit_id": uuid, "quantite": number, "prix_unitaire": integer}, ...]
create or replace function public.creer_vente(
  p_boutique uuid,
  p_client uuid,
  p_lignes jsonb,
  p_remise integer default 0,
  p_montant_paye integer default 0,
  p_mode text default 'Espèces'
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_vente uuid;
  v_numero text;
  v_compteur integer;
  v_sous_total integer := 0;
  v_total integer;
  l record;
  v_p public.produits%rowtype;
  v_ligne_total integer;
begin
  if not public.est_membre(p_boutique) then raise exception 'Accès refusé.'; end if;
  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) = 0 then
    raise exception 'Le panier est vide.';
  end if;
  if p_client is not null and not exists (
    select 1 from public.clients where id = p_client and boutique_id = p_boutique and deleted_at is null
  ) then raise exception 'Client introuvable.'; end if;

  -- Verrouille les produits dans un ordre stable (évite les interblocages)
  perform 1 from public.produits
  where id in (select (e ->> 'produit_id')::uuid from jsonb_array_elements(p_lignes) e)
  order by id for update;

  -- Contrôles et calcul du sous-total
  for l in
    select (e ->> 'produit_id')::uuid as produit_id,
           sum((e ->> 'quantite')::numeric) as quantite,
           max((e ->> 'prix_unitaire')::integer) as prix_unitaire
    from jsonb_array_elements(p_lignes) e
    group by 1
  loop
    select * into v_p from public.produits
      where id = l.produit_id and boutique_id = p_boutique and deleted_at is null;
    if not found then raise exception 'Produit introuvable dans le panier.'; end if;
    if l.quantite is null or l.quantite <= 0 then raise exception 'Quantité invalide pour %.', v_p.nom; end if;
    if l.prix_unitaire is null or l.prix_unitaire < 0 then raise exception 'Prix invalide pour %.', v_p.nom; end if;
    if l.quantite > v_p.stock then
      raise exception 'Stock insuffisant pour % (disponible : % %).', v_p.nom, v_p.stock, v_p.unite;
    end if;
    v_sous_total := v_sous_total + round(l.quantite * l.prix_unitaire)::integer;
  end loop;

  p_remise := coalesce(p_remise, 0);
  p_montant_paye := coalesce(p_montant_paye, 0);
  if p_remise < 0 or p_remise > v_sous_total then raise exception 'Remise invalide.'; end if;
  v_total := v_sous_total - p_remise;
  if p_montant_paye < 0 or p_montant_paye > v_total then
    raise exception 'Le montant payé doit être compris entre 0 et %.', v_total;
  end if;
  if p_montant_paye < v_total and p_client is null then
    raise exception 'Choisissez un client pour une vente à crédit ou partiellement payée.';
  end if;
  if p_montant_paye > 0 and p_mode not in ('Espèces', 'Wave', 'Orange Money', 'Virement', 'Chèque') then
    raise exception 'Mode de paiement invalide.';
  end if;

  -- Numéro de facture séquentiel par boutique
  update public.boutiques set compteur_vente = compteur_vente + 1
    where id = p_boutique returning compteur_vente into v_compteur;
  v_numero := 'V-' || lpad(v_compteur::text, 4, '0');

  insert into public.ventes (boutique_id, numero, client_id, vendeur_id, sous_total, remise, total, montant_paye)
  values (p_boutique, v_numero, p_client, v_uid, v_sous_total, p_remise, v_total, p_montant_paye)
  returning id into v_vente;

  perform set_config('quinc.autoriser_stock', 'oui', true);
  for l in
    select (e ->> 'produit_id')::uuid as produit_id,
           sum((e ->> 'quantite')::numeric) as quantite,
           max((e ->> 'prix_unitaire')::integer) as prix_unitaire
    from jsonb_array_elements(p_lignes) e
    group by 1
  loop
    select * into v_p from public.produits where id = l.produit_id;
    v_ligne_total := round(l.quantite * l.prix_unitaire)::integer;

    insert into public.lignes_vente (boutique_id, vente_id, produit_id, designation, unite, quantite, prix_unitaire, cout_unitaire, total)
    values (p_boutique, v_vente, v_p.id, v_p.nom, v_p.unite, l.quantite, l.prix_unitaire, v_p.prix_achat, v_ligne_total);

    update public.produits set stock = stock - l.quantite where id = v_p.id;

    insert into public.mouvements_stock (boutique_id, produit_id, type, quantite, stock_apres, reference, created_by)
    values (p_boutique, v_p.id, 'Vente', -l.quantite, v_p.stock - l.quantite, v_numero, v_uid);
  end loop;
  perform set_config('quinc.autoriser_stock', '', true);

  if p_montant_paye > 0 then
    insert into public.paiements (boutique_id, vente_id, montant, mode, created_by)
    values (p_boutique, v_vente, p_montant_paye, p_mode, v_uid);
  end if;

  return v_vente;
end $$;

-- Encaissement d'un paiement sur une vente (crédit client)
create or replace function public.ajouter_paiement(p_vente uuid, p_montant integer, p_mode text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v public.ventes%rowtype;
begin
  select * into v from public.ventes where id = p_vente for update;
  if not found then raise exception 'Vente introuvable.'; end if;
  if not public.est_membre(v.boutique_id) then raise exception 'Accès refusé.'; end if;
  if v.annulee_le is not null then raise exception 'Cette vente est annulée.'; end if;
  if p_montant is null or p_montant <= 0 then raise exception 'Montant invalide.'; end if;
  if p_montant > v.total - v.montant_paye then
    raise exception 'Le montant dépasse le reste à payer (% FCFA).', v.total - v.montant_paye;
  end if;
  if p_mode not in ('Espèces', 'Wave', 'Orange Money', 'Virement', 'Chèque') then
    raise exception 'Mode de paiement invalide.';
  end if;

  insert into public.paiements (boutique_id, vente_id, montant, mode, created_by)
  values (v.boutique_id, v.id, p_montant, p_mode, (select auth.uid()));
  update public.ventes set montant_paye = montant_paye + p_montant where id = v.id;
  return v.montant_paye + p_montant;
end $$;

-- Annulation d'une vente : remise en stock (réservée au propriétaire)
create or replace function public.annuler_vente(p_vente uuid, p_motif text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare
  v public.ventes%rowtype;
  l record;
  v_stock numeric(12,3);
begin
  select * into v from public.ventes where id = p_vente for update;
  if not found then raise exception 'Vente introuvable.'; end if;
  if not public.est_proprietaire(v.boutique_id) then raise exception 'Seul le propriétaire peut annuler une vente.'; end if;
  if v.annulee_le is not null then raise exception 'Cette vente est déjà annulée.'; end if;

  perform set_config('quinc.autoriser_stock', 'oui', true);
  for l in select * from public.lignes_vente where vente_id = v.id and produit_id is not null order by produit_id loop
    update public.produits set stock = stock + l.quantite where id = l.produit_id returning stock into v_stock;
    insert into public.mouvements_stock (boutique_id, produit_id, type, quantite, stock_apres, reference, note, created_by)
    values (v.boutique_id, l.produit_id, 'Annulation vente', l.quantite, v_stock, v.numero, coalesce(p_motif, ''), (select auth.uid()));
  end loop;
  perform set_config('quinc.autoriser_stock', '', true);

  update public.ventes set annulee_le = now(), motif_annulation = coalesce(p_motif, '') where id = v.id;
end $$;

-- Chiffres du tableau de bord sur une période [p_debut, p_fin[
create or replace function public.tableau_de_bord(p_boutique uuid, p_debut timestamptz, p_fin timestamptz)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  r jsonb;
begin
  if not public.est_membre(p_boutique) then raise exception 'Accès refusé.'; end if;

  select jsonb_build_object(
    'total_ventes', coalesce((select sum(total) from public.ventes
        where boutique_id = p_boutique and annulee_le is null and created_at >= p_debut and created_at < p_fin), 0),
    'nombre_ventes', (select count(*) from public.ventes
        where boutique_id = p_boutique and annulee_le is null and created_at >= p_debut and created_at < p_fin),
    'total_encaisse', coalesce((select sum(p.montant) from public.paiements p
        join public.ventes v on v.id = p.vente_id
        where p.boutique_id = p_boutique and v.annulee_le is null and p.created_at >= p_debut and p.created_at < p_fin), 0),
    'marge_brute', coalesce((select sum(v.total) - sum(c.cout) from public.ventes v
        join lateral (select coalesce(sum(round(l.quantite * l.cout_unitaire)), 0) as cout
                      from public.lignes_vente l where l.vente_id = v.id) c on true
        where v.boutique_id = p_boutique and v.annulee_le is null and v.created_at >= p_debut and v.created_at < p_fin), 0),
    'total_depenses', coalesce((select sum(montant) from public.depenses
        where boutique_id = p_boutique and deleted_at is null
          and date_depense >= (p_debut at time zone 'UTC')::date and date_depense < (p_fin at time zone 'UTC')::date), 0),
    'reste_a_encaisser', coalesce((select sum(total - montant_paye) from public.ventes
        where boutique_id = p_boutique and annulee_le is null and montant_paye < total), 0),
    'valeur_stock', coalesce((select sum(round(stock * prix_achat)) from public.produits
        where boutique_id = p_boutique and deleted_at is null and stock > 0), 0),
    'produits_en_alerte', (select count(*) from public.produits
        where boutique_id = p_boutique and deleted_at is null and stock <= seuil_alerte)
  ) into r;

  return r;
end $$;

-- Droits d'exécution : seulement les utilisateurs connectés
revoke execute on function public.creer_boutique(text, text, text) from public, anon;
revoke execute on function public.mouvement_stock(uuid, text, numeric, text) from public, anon;
revoke execute on function public.creer_vente(uuid, uuid, jsonb, integer, integer, text) from public, anon;
revoke execute on function public.ajouter_paiement(uuid, integer, text) from public, anon;
revoke execute on function public.annuler_vente(uuid, text) from public, anon;
revoke execute on function public.tableau_de_bord(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.creer_boutique(text, text, text) to authenticated;
grant execute on function public.mouvement_stock(uuid, text, numeric, text) to authenticated;
grant execute on function public.creer_vente(uuid, uuid, jsonb, integer, integer, text) to authenticated;
grant execute on function public.ajouter_paiement(uuid, integer, text) to authenticated;
grant execute on function public.annuler_vente(uuid, text) to authenticated;
grant execute on function public.tableau_de_bord(uuid, timestamptz, timestamptz) to authenticated;

-- ---------------------------------------------------------------------
-- 8. Vue : produits à surveiller (stock <= seuil d'alerte)
--    security_invoker : la vue applique la RLS de l'utilisateur.
-- ---------------------------------------------------------------------
create view public.produits_alerte with (security_invoker = true) as
  select id, boutique_id, nom, reference, unite, stock, seuil_alerte
  from public.produits
  where deleted_at is null and stock <= seuil_alerte;

grant select on public.produits_alerte to authenticated;
