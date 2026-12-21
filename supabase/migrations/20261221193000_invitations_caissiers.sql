-- =====================================================================
-- Migration 3 : invitations de caissiers
-- Le propriétaire ajoute l'e-mail du caissier AVANT que celui-ci crée son
-- compte. À la première connexion, le caissier rejoint automatiquement la
-- boutique : il ne voit jamais l'écran « Créer ma boutique ».
-- À exécuter APRÈS 20261221080000_equipe_logo_paiements.sql (SQL Editor).
-- =====================================================================

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  boutique_id uuid not null references public.boutiques (id) on delete cascade,
  email text not null check (email = lower(trim(email)) and email like '%@%'),
  invite_par uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (boutique_id, email)
);
create index if not exists invitations_email_idx on public.invitations (email);

alter table public.invitations enable row level security;

drop policy if exists "invitations : lecture par le propriétaire" on public.invitations;
drop policy if exists "invitations : suppression par le propriétaire" on public.invitations;
create policy "invitations : lecture par le propriétaire" on public.invitations
  for select using (public.est_proprietaire(boutique_id));
create policy "invitations : suppression par le propriétaire" on public.invitations
  for delete using (public.est_proprietaire(boutique_id));
-- Pas d'insertion directe : tout passe par ajouter_membre().

-- ---------------------------------------------------------------------
-- ajouter_membre : ajoute tout de suite si le compte existe,
-- sinon garde une invitation en attente. Renvoie 'ajoute' ou 'invite'.
-- ---------------------------------------------------------------------
drop function if exists public.ajouter_membre(uuid, text);

create function public.ajouter_membre(p_boutique uuid, p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(p_email));
  v_user uuid;
begin
  if not public.est_proprietaire(p_boutique) then
    raise exception 'Seul le propriétaire peut ajouter un caissier.';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Adresse e-mail invalide.';
  end if;

  select id into v_user from auth.users
    where lower(email) = v_email and email_confirmed_at is not null;

  if v_user is not null then
    if exists (select 1 from public.membres where boutique_id = p_boutique and user_id = v_user) then
      raise exception 'Cette personne fait déjà partie de l''équipe.';
    end if;
    insert into public.membres (boutique_id, user_id, role) values (p_boutique, v_user, 'vendeur');
    delete from public.invitations where boutique_id = p_boutique and email = v_email;
    return 'ajoute';
  end if;

  if exists (select 1 from public.invitations where boutique_id = p_boutique and email = v_email) then
    raise exception 'Une invitation est déjà en attente pour cette adresse.';
  end if;
  insert into public.invitations (boutique_id, email) values (p_boutique, v_email);
  return 'invite';
end $$;

-- ---------------------------------------------------------------------
-- accepter_invitations : appelée à la connexion d'un utilisateur sans
-- boutique. Le rattache aux boutiques qui ont invité son e-mail confirmé.
-- ---------------------------------------------------------------------
create or replace function public.accepter_invitations()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_nb integer;
begin
  select lower(email) into v_email from auth.users
    where id = (select auth.uid()) and email_confirmed_at is not null;
  if v_email is null then return 0; end if;

  insert into public.membres (boutique_id, user_id, role)
    select i.boutique_id, (select auth.uid()), 'vendeur'
    from public.invitations i
    where i.email = v_email
    on conflict do nothing;
  get diagnostics v_nb = row_count;

  delete from public.invitations where email = v_email;
  return v_nb;
end $$;

revoke execute on function public.ajouter_membre(uuid, text) from public, anon;
grant execute on function public.ajouter_membre(uuid, text) to authenticated;
revoke execute on function public.accepter_invitations() from public, anon;
grant execute on function public.accepter_invitations() to authenticated;
