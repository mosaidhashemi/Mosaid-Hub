-- mosaid-hub: Grundschema
-- Einträge (Prompts, Bilder, Videos, Daten), Profil, Admins, API-Schlüssel, Dateispeicher

create type public.item_type as enum ('prompt', 'image', 'video', 'data');

-- ---------------------------------------------------------------------------
-- Admins: der erste registrierte Nutzer wird automatisch Admin
-- ---------------------------------------------------------------------------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

create policy "admins: eigene Zeile lesen" on public.admins
  for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a where a.user_id = (select auth.uid())
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  lock table public.admins in exclusive mode;
  if not exists (select 1 from public.admins) then
    insert into public.admins (user_id) values (new.id);
  end if;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Einträge
-- ---------------------------------------------------------------------------
create table public.items (
  id uuid primary key default gen_random_uuid(),
  type public.item_type not null,
  title text not null check (char_length(title) between 1 and 300),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  prompt text,
  negative_prompt text,
  model text,
  params jsonb not null default '{}'::jsonb,
  data jsonb,
  file_path text,
  file_mime text,
  thumb_path text,
  external_url text,
  tags text[] not null default '{}',
  is_public boolean not null default false,
  is_featured boolean not null default false,
  search tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.items_before_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.tags := coalesce(new.tags, '{}');
  new.search :=
    setweight(to_tsvector('simple', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('simple', array_to_string(new.tags, ' ')), 'A') ||
    setweight(to_tsvector('simple', coalesce(new.description, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(new.prompt, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(new.model, '')), 'C');
  return new;
end;
$$;

create trigger items_before_write
  before insert or update on public.items
  for each row execute function public.items_before_write();

create index items_search_idx on public.items using gin (search);
create index items_tags_idx on public.items using gin (tags);
create index items_public_created_idx on public.items (is_public, created_at desc);
create index items_type_idx on public.items (type);
create index items_file_path_idx on public.items (file_path);
create index items_thumb_path_idx on public.items (thumb_path);

alter table public.items enable row level security;

create policy "items: öffentliche lesen" on public.items
  for select to anon
  using (is_public);

create policy "items: lesen (öffentlich oder Admin)" on public.items
  for select to authenticated
  using (is_public or (select public.is_admin()));

create policy "items: Admin anlegen" on public.items
  for insert to authenticated
  with check ((select public.is_admin()));

create policy "items: Admin ändern" on public.items
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "items: Admin löschen" on public.items
  for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Profil (genau eine Zeile)
-- ---------------------------------------------------------------------------
create table public.profile (
  id smallint primary key default 1 check (id = 1),
  name text not null default 'Mosaid',
  tagline text default 'Prompts, Bilder, Videos & Daten – meine persönliche Bibliothek',
  bio text,
  avatar_path text,
  intro_video_path text,
  intro_video_url text,
  links jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.profile (id) values (1);

alter table public.profile enable row level security;

create policy "profil: alle lesen" on public.profile
  for select to anon, authenticated
  using (true);

create policy "profil: Admin ändern" on public.profile
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- API-Schlüssel (nur Hash gespeichert)
-- ---------------------------------------------------------------------------
create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  prefix text not null,
  key_hash text not null unique,
  scope text not null check (scope in ('read', 'write')),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

alter table public.api_keys enable row level security;

create policy "api_keys: Admin" on public.api_keys
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Dateispeicher: privater Bucket "media" (max. 50 MB pro Datei)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 52428800)
on conflict (id) do nothing;

create policy "media: öffentliche Dateien lesen" on storage.objects
  for select to anon
  using (
    bucket_id = 'media'
    and (
      objects.name like 'profile/%'
      or exists (
        select 1 from public.items i
        where i.is_public
          and (i.file_path = objects.name or i.thumb_path = objects.name)
      )
    )
  );

create policy "media: lesen (öffentlich oder Admin)" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'media'
    and (
      (select public.is_admin())
      or objects.name like 'profile/%'
      or exists (
        select 1 from public.items i
        where i.is_public
          and (i.file_path = objects.name or i.thumb_path = objects.name)
      )
    )
  );

create policy "media: Admin hochladen" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));

create policy "media: Admin ändern" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin()))
  with check (bucket_id = 'media' and (select public.is_admin()));

create policy "media: Admin löschen" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
