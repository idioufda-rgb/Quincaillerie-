-- =====================================================================
-- Migration 2 : modes de paiement, équipe (caissiers), logo de la boutique
-- À exécuter APRÈS 20261220230000_schema_initial.sql (SQL Editor).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Modes de paiement : Espèces, Wave, Orange Money, Chèque
--    (NOT VALID : les anciens paiements « Virement » restent lisibles,
--     les nouveaux sont refusés)
-- ---------------------------------------------------------------------
alter table public.paiements drop constraint if exists paiements_mode_check;
alter table public.paiements add constraint paiements_mode_check
  check (mode in ('Espèces', 'Wave', 'Orange Money', 'Chèque')) not valid;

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
  if p_montant_paye > 0 and p_mode not in ('Espèces', 'Wave', 'Orange Money', 'Chèque') then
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
  if p_mode not in ('Espèces', 'Wave', 'Orange Money', 'Chèque') then
    raise exception 'Mode de paiement invalide.';
  end if;

  insert into public.paiements (boutique_id, vente_id, montant, mode, created_by)
  values (v.boutique_id, v.id, p_montant, p_mode, (select auth.uid()));
  update public.ventes set montant_paye = montant_paye + p_montant where id = v.id;
  return v.montant_paye + p_montant;
end $$;

-- ---------------------------------------------------------------------
-- 2. Équipe : profils lisibles entre collègues + ajout de caissiers
-- ---------------------------------------------------------------------
alter table public.profils add column if not exists email text not null default '';
update public.profils p set email = coalesce(u.email, '') from auth.users u where u.id = p.id;

create or replace function public.creer_profil()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profils (id, nom_complet, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nom_complet', ''), coalesce(new.email, ''));
  return new;
end $$;

-- Vrai si l'utilisateur p_user travaille (ou a travaillé) dans une de mes
-- boutiques : collègue actuel, ou ancien caissier qui a fait des ventes.
create index if not exists ventes_vendeur_id_idx on public.ventes (vendeur_id);
create index if not exists paiements_created_by_idx on public.paiements (created_by);

create or replace function public.partage_boutique(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membres a
    join public.membres b on b.boutique_id = a.boutique_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user
  ) or exists (
    select 1 from public.ventes v
    join public.membres a on a.boutique_id = v.boutique_id
    where v.vendeur_id = p_user and a.user_id = (select auth.uid())
  ) or exists (
    select 1 from public.paiements pa
    join public.membres a on a.boutique_id = pa.boutique_id
    where pa.created_by = p_user and a.user_id = (select auth.uid())
  );
$$;

drop policy if exists "profil : lecture par les collègues" on public.profils;
create policy "profil : lecture par les collègues" on public.profils
  for select using (public.partage_boutique(id));

-- Le propriétaire ajoute un caissier qui a déjà créé et confirmé son compte
create or replace function public.ajouter_membre(p_boutique uuid, p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_id uuid;
begin
  if not public.est_proprietaire(p_boutique) then
    raise exception 'Seul le propriétaire peut ajouter un caissier.';
  end if;
  select id into v_user from auth.users
    where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null;
  if v_user is null then
    raise exception 'Aucun compte confirmé avec cette adresse. Le caissier doit d''abord créer son compte et confirmer son e-mail.';
  end if;
  if exists (select 1 from public.membres where boutique_id = p_boutique and user_id = v_user) then
    raise exception 'Cette personne fait déjà partie de l''équipe.';
  end if;
  insert into public.membres (boutique_id, user_id, role)
  values (p_boutique, v_user, 'vendeur') returning id into v_id;
  return v_id;
end $$;

-- Seul ajouter_membre() ajoute des membres (plus d'insertion directe)
drop policy if exists "membres : ajout par le propriétaire" on public.membres;

revoke execute on function public.ajouter_membre(uuid, text) from public, anon;
grant execute on function public.ajouter_membre(uuid, text) to authenticated;
revoke execute on function public.partage_boutique(uuid) from public, anon;
grant execute on function public.partage_boutique(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Logo de la boutique (Storage, bucket public « logos »)
--    Chemin des fichiers : <boutique_id>/logo-<horodatage>.png
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "logos : lecture par le propriétaire" on storage.objects;
drop policy if exists "logos : ajout par le propriétaire" on storage.objects;
drop policy if exists "logos : modification par le propriétaire" on storage.objects;
drop policy if exists "logos : suppression par le propriétaire" on storage.objects;

create policy "logos : lecture par le propriétaire" on storage.objects
  for select to authenticated using (
    bucket_id = 'logos' and (storage.foldername(name))[1] in (
      select m.boutique_id::text from public.membres m
      where m.user_id = (select auth.uid()) and m.role = 'proprietaire'));
create policy "logos : ajout par le propriétaire" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'logos' and (storage.foldername(name))[1] in (
      select m.boutique_id::text from public.membres m
      where m.user_id = (select auth.uid()) and m.role = 'proprietaire'));
create policy "logos : modification par le propriétaire" on storage.objects
  for update to authenticated using (
    bucket_id = 'logos' and (storage.foldername(name))[1] in (
      select m.boutique_id::text from public.membres m
      where m.user_id = (select auth.uid()) and m.role = 'proprietaire'));
create policy "logos : suppression par le propriétaire" on storage.objects
  for delete to authenticated using (
    bucket_id = 'logos' and (storage.foldername(name))[1] in (
      select m.boutique_id::text from public.membres m
      where m.user_id = (select auth.uid()) and m.role = 'proprietaire'));
