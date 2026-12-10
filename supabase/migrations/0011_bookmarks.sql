-- Link-Bibliothek: Websites, Tools und Wissen in farbigen Kategorien. Nur für den Admin.
create table if not exists public.link_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  color text not null default '#38bdf8' check (color ~ '^#[0-9a-fA-F]{6}$'),
  emoji text check (emoji is null or char_length(emoji) <= 8),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

do $$ begin
  create type public.bookmark_kind as enum ('website', 'tool', 'wissen');
exception when duplicate_object then null;
end $$;

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  kind public.bookmark_kind not null default 'website',
  url text not null check (url ~ '^https?://'),
  title text not null check (char_length(title) between 1 and 200),
  description text,
  note text,
  image_url text check (image_url is null or image_url ~ '^https://'),
  favicon_url text check (favicon_url is null or favicon_url ~ '^https?://'),
  category_id uuid references public.link_categories (id) on delete set null,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookmarks_kind_category_idx on public.bookmarks (kind, category_id);

alter table public.link_categories enable row level security;
alter table public.bookmarks enable row level security;

create policy "link_categories: Admin" on public.link_categories
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "bookmarks: Admin" on public.bookmarks
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
