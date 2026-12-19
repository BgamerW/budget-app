-- Executez ce script dans Supabase SQL Editor.

create table if not exists public.app_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  revision bigint not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.app_state
  add column if not exists revision bigint not null default 0;

alter table public.app_state enable row level security;

drop policy if exists "Users can read own app state" on public.app_state;
create policy "Users can read own app state"
  on public.app_state for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own app state" on public.app_state;
create policy "Users can insert own app state"
  on public.app_state for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own app state" on public.app_state;
create policy "Users can update own app state"
  on public.app_state for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own app state" on public.app_state;
create policy "Users can delete own app state"
  on public.app_state for delete
  using (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('budget-images', 'budget-images', false)
on conflict (id) do nothing;

drop policy if exists "Users manage own budget images" on storage.objects;
create policy "Users manage own budget images"
  on storage.objects for all
  using (bucket_id = 'budget-images' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'budget-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- Schéma relationnel évolutif (optionnel pour les intégrations futures).
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  cover text,
  archived boolean not null default false,
  shipping numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  extra_fees numeric(12,2) not null default 0,
  custom_order text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  project_id text not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  image text,
  price numeric(12,2) not null default 0,
  quantity integer not null default 1,
  category text not null default '',
  url text,
  favorite boolean not null default false,
  target_price numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.offers (
  id bigint generated always as identity primary key,
  product_id text not null references public.products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  seller text not null,
  price numeric(12,2) not null,
  shipping numeric(12,2) not null default 0,
  url text,
  category text not null default 'Neuf',
  checked_at timestamptz not null default now()
);

create table if not exists public.price_history (
  id bigint generated always as identity primary key,
  product_id text not null references public.products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  price numeric(12,2) not null,
  source text,
  checked_at timestamptz not null default now()
);

create table if not exists public.sync_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null,
  message text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.products enable row level security;
alter table public.offers enable row level security;
alter table public.price_history enable row level security;
alter table public.sync_log enable row level security;

-- Politiques communes basées sur l'utilisateur authentifié.
drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile" on public.profiles for all
  using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users manage own projects" on public.projects;
create policy "Users manage own projects" on public.projects for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own products" on public.products;
create policy "Users manage own products" on public.products for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own offers" on public.offers;
create policy "Users manage own offers" on public.offers for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own history" on public.price_history;
create policy "Users manage own history" on public.price_history for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own sync log" on public.sync_log;
create policy "Users manage own sync log" on public.sync_log for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do update set
    display_name = excluded.display_name,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table if not exists public.price_watch (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  product_name text not null,
  target_price numeric(12,2) not null,
  active boolean not null default true,
  last_checked_at timestamptz,
  last_price numeric(12,2),
  created_at timestamptz not null default now()
);

alter table public.price_watch enable row level security;

drop policy if exists "Users manage own price watch" on public.price_watch;
create policy "Users manage own price watch" on public.price_watch for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
