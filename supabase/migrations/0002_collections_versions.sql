-- Creative Hub: Remix-Versionen und Sammlungen
-- Rein additiv: bestehende Daten und die aktuelle Version der Website bleiben unverändert.

-- ---------------------------------------------------------------------------
-- Remix / Versionsverlauf: jeder Eintrag kann von einem anderen abstammen
-- ---------------------------------------------------------------------------
alter table public.items
  add column parent_id uuid references public.items (id) on delete set null;

create index items_parent_idx on public.items (parent_id);

-- Ganze Familie eines Eintrags (Wurzel + alle Nachfahren), RLS gilt weiterhin
create or replace function public.item_family(p_id uuid)
returns setof public.items
language sql
stable
security invoker
set search_path = ''
as $$
  with recursive up (id, parent_id, depth) as (
    select i.id, i.parent_id, 0 from public.items i where i.id = p_id
    union all
    select p.id, p.parent_id, up.depth + 1
    from public.items p
    join up on p.id = up.parent_id
    where up.depth < 25
  ),
  root as (
    select id from up order by depth desc limit 1
  ),
  down (id, depth) as (
    select id, 0 from root
    union all
    select c.id, down.depth + 1
    from public.items c
    join down on c.parent_id = down.id
    where down.depth < 25
  )
  select i.* from public.items i
  where i.id in (select id from down)
  order by i.created_at;
$$;

-- ---------------------------------------------------------------------------
-- Sammlungen
-- ---------------------------------------------------------------------------
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger collections_touch
  before update on public.collections
  for each row execute function public.touch_updated_at();

alter table public.collections enable row level security;

create policy "collections: öffentliche lesen" on public.collections
  for select to anon
  using (is_public);

create policy "collections: lesen (öffentlich oder Admin)" on public.collections
  for select to authenticated
  using (is_public or (select public.is_admin()));

create policy "collections: Admin anlegen" on public.collections
  for insert to authenticated
  with check ((select public.is_admin()));

create policy "collections: Admin ändern" on public.collections
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "collections: Admin löschen" on public.collections
  for delete to authenticated
  using ((select public.is_admin()));

create table public.collection_items (
  collection_id uuid not null references public.collections (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (collection_id, item_id)
);

create index collection_items_item_idx on public.collection_items (item_id);

alter table public.collection_items enable row level security;

create policy "collection_items: öffentliche lesen" on public.collection_items
  for select to anon
  using (
    exists (select 1 from public.collections c where c.id = collection_id and c.is_public)
  );

create policy "collection_items: lesen (öffentlich oder Admin)" on public.collection_items
  for select to authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.collections c where c.id = collection_id and c.is_public)
  );

create policy "collection_items: Admin anlegen" on public.collection_items
  for insert to authenticated
  with check ((select public.is_admin()));

create policy "collection_items: Admin löschen" on public.collection_items
  for delete to authenticated
  using ((select public.is_admin()));
