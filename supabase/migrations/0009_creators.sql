-- Stimmen, Influencer und YouTube-Links – nach Nischen (farbig) geordnet. Nur für den Admin.
create table if not exists public.niches (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  color text not null default '#38bdf8' check (color ~ '^#[0-9a-fA-F]{6}$'),
  emoji text check (emoji is null or char_length(emoji) <= 8),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

do $$ begin
  create type public.creator_kind as enum ('stimme', 'influencer', 'youtube');
exception when duplicate_object then null;
end $$;

create table if not exists public.creators (
  id uuid primary key default gen_random_uuid(),
  kind public.creator_kind not null,
  name text not null check (char_length(name) between 1 and 150),
  url text check (url is null or url ~ '^https?://'),
  platform text,
  niche_id uuid references public.niches (id) on delete set null,
  note text,
  thumb_url text check (thumb_url is null or thumb_url ~ '^https?://'),
  audio_path text,
  audio_mime text,
  is_favorite boolean not null default false,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists creators_kind_idx on public.creators (kind, niche_id);

alter table public.niches enable row level security;
alter table public.creators enable row level security;

create policy "niches: Admin" on public.niches
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "creators: Admin" on public.creators
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
