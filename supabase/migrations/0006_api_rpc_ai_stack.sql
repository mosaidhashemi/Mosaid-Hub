-- Sprint 2: API-Schlüssel ohne Secret Key, Suche nach Bedeutung (pgvector), KI-Stack mit Klickzähler

-- ---------------------------------------------------------------------------
-- 1. Suche nach Bedeutung: Embeddings (OpenAI text-embedding-3-small, 1536 Dimensionen)
-- ---------------------------------------------------------------------------
create extension if not exists vector with schema extensions;

alter table public.items add column if not exists embedding extensions.vector(1536);

create index if not exists items_embedding_idx on public.items
  using hnsw (embedding extensions.vector_cosine_ops);

-- Trigger: Inhalt geändert → Embedding verwerfen (wird neu berechnet).
-- Ein reines Embedding-Update ändert updated_at nicht (Reihenfolge „Aktivität“ bleibt).
create or replace function public.items_before_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.updated_at := coalesce(new.created_at, now());
  elsif new.embedding is distinct from old.embedding then
    null;
  else
    if (new.type, new.title, new.description, new.prompt, new.negative_prompt, new.model, new.tags, new.lyrics, new.body_md)
       is distinct from
       (old.type, old.title, old.description, old.prompt, old.negative_prompt, old.model, old.tags, old.lyrics, old.body_md) then
      new.embedding := null;
    end if;
    if new.updated_at is not distinct from old.updated_at then
      new.updated_at := now();
    end if;
  end if;
  new.tags := coalesce(new.tags, '{}');
  new.search :=
    setweight(to_tsvector('simple', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('simple', array_to_string(new.tags, ' ')), 'A') ||
    setweight(to_tsvector('simple', coalesce(new.description, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(new.prompt, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(new.model, '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(new.lyrics, '')), 'C') ||
    setweight(to_tsvector('simple', left(coalesce(new.body_md, ''), 20000)), 'D');
  return new;
end;
$$;

-- Ähnliche Einträge (Sichtbarkeitsregeln gelten: Besucher sehen nur öffentliche)
create or replace function public.match_items(
  query_embedding extensions.vector(1536),
  match_count int default 8,
  exclude_id uuid default null
)
returns table (id uuid, similarity double precision)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.id, 1 - (i.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.items i
  where i.embedding is not null
    and (exclude_id is null or i.id <> exclude_id)
  order by i.embedding operator(extensions.<=>) query_embedding
  limit least(greatest(match_count, 1), 50);
$$;

-- ---------------------------------------------------------------------------
-- 2. API-Schlüssel: geschützte Funktionen statt Secret Key
--    Ohne gültigen Schlüssel (SHA-256-Hash in api_keys) liefern sie nichts.
-- ---------------------------------------------------------------------------
create or replace function public.api_key_scope(p_key text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_scope text;
begin
  if p_key is null or length(p_key) < 20 then
    return null;
  end if;
  update public.api_keys
     set last_used_at = now()
   where key_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
  returning scope into v_scope;
  return v_scope;
end;
$$;

-- Suchbegriff → Präfix-Suche („kat hund“ → kat:* & hund:*), wie in lib/items.ts
create or replace function public.prefix_tsquery(p_q text)
returns tsquery
language sql
immutable
set search_path = ''
as $$
  select case when count(*) = 0 then null
              else to_tsquery('simple', string_agg(w || ':*', ' & ')) end
  from (
    select (regexp_matches(lower(coalesce(p_q, '')), '[[:alnum:]]+', 'g'))[1] as w
    limit 8
  ) words;
$$;

create or replace function public.api_items(
  p_key text,
  p_type text default null,
  p_tag text default null,
  p_q text default null,
  p_collection text default null,
  p_featured boolean default false,
  p_limit int default 24,
  p_offset int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int := least(greatest(coalesce(p_limit, 24), 1), 100);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
  v_tsq tsquery := public.prefix_tsquery(p_q);
  v_result jsonb;
begin
  if public.api_key_scope(p_key) is null then
    return null;
  end if;
  with filtered as (
    select i.*
    from public.items i
    where (p_type is null or i.type::text = p_type)
      and (p_tag is null or i.tags @> array[lower(p_tag)])
      and (not coalesce(p_featured, false) or i.is_featured)
      and (v_tsq is null or i.search @@ v_tsq)
      and (p_collection is null or exists (
        select 1 from public.collection_items ci
        join public.collections c on c.id = ci.collection_id
        where ci.item_id = i.id and c.slug = p_collection))
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'items', coalesce((
      select jsonb_agg(to_jsonb(p) - 'search' - 'embedding' order by p.created_at desc)
      from (select * from filtered order by created_at desc limit v_limit offset v_offset) p
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.api_item(p_key text, p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.api_key_scope(p_key) is null then
    return null;
  end if;
  return (select to_jsonb(i) - 'search' - 'embedding' from public.items i where i.slug = p_slug);
end;
$$;

create or replace function public.api_collections(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.api_key_scope(p_key) is null then
    return null;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', c.name, 'slug', c.slug, 'description', c.description, 'is_public', c.is_public,
      'items', (select count(*) from public.collection_items ci where ci.collection_id = c.id)
    ) order by c.name)
    from public.collections c
  ), '[]'::jsonb);
end;
$$;

-- Neuer Eintrag (nur Schlüssel mit Schreibrecht). Slug-Konflikte bekommen eine Endung.
create or replace function public.api_create_item(p_key text, p_item jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := coalesce((p_item ->> 'id')::uuid, gen_random_uuid());
  v_base text := coalesce(nullif(p_item ->> 'slug', ''), 'eintrag');
  v_slug text;
  v_parent uuid;
  v_row public.items;
begin
  if public.api_key_scope(p_key) is distinct from 'write' then
    raise exception 'Dafür ist ein API-Schlüssel mit Schreibrecht nötig.' using errcode = '42501';
  end if;
  if nullif(p_item ->> 'parent_slug', '') is not null then
    select id into v_parent from public.items where slug = p_item ->> 'parent_slug';
  elsif nullif(p_item ->> 'parent_id', '') is not null then
    v_parent := (p_item ->> 'parent_id')::uuid;
  end if;

  for attempt in 0..4 loop
    v_slug := case when attempt = 0 then v_base
                   else left(v_base, 54) || '-' || substr(md5(random()::text), 1, 5) end;
    begin
      insert into public.items (
        id, type, title, slug, description, prompt, negative_prompt, model, params, data, lyrics,
        body_md, ai_generated, tags, parent_id, external_url, file_path, file_mime, thumb_path,
        is_public, is_featured
      ) values (
        v_id,
        (p_item ->> 'type')::public.item_type,
        p_item ->> 'title',
        v_slug,
        p_item ->> 'description',
        p_item ->> 'prompt',
        p_item ->> 'negative_prompt',
        p_item ->> 'model',
        coalesce(p_item -> 'params', '{}'::jsonb),
        p_item -> 'data',
        p_item ->> 'lyrics',
        p_item ->> 'body_md',
        coalesce((p_item ->> 'ai_generated')::boolean, false),
        coalesce(array(select lower(jsonb_array_elements_text(p_item -> 'tags'))), '{}'),
        v_parent,
        p_item ->> 'external_url',
        p_item ->> 'file_path',
        p_item ->> 'file_mime',
        p_item ->> 'thumb_path',
        coalesce((p_item ->> 'is_public')::boolean, false),
        coalesce((p_item ->> 'is_featured')::boolean, false)
      )
      returning * into v_row;
      return to_jsonb(v_row) - 'search' - 'embedding';
    exception when unique_violation then
      if attempt = 4 then
        raise;
      end if;
    end;
  end loop;
  return null;
end;
$$;

-- Embedding für einen Eintrag speichern (MCP-Server nach „save_prompt“)
create or replace function public.api_set_embedding(p_key text, p_id uuid, p_embedding extensions.vector(1536))
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.api_key_scope(p_key) is distinct from 'write' then
    return false;
  end if;
  update public.items set embedding = p_embedding where id = p_id;
  return found;
end;
$$;

-- Ähnlichkeitssuche mit Schlüssel (auch private Einträge)
create or replace function public.api_match_items(p_key text, p_embedding extensions.vector(1536), p_count int default 8)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.api_key_scope(p_key) is null then
    return null;
  end if;
  return coalesce((
    select jsonb_agg((to_jsonb(i) - 'search' - 'embedding') || jsonb_build_object('similarity', m.similarity)
                     order by m.similarity desc)
    from (
      select x.id, 1 - (x.embedding operator(extensions.<=>) p_embedding) as similarity
      from public.items x
      where x.embedding is not null
      order by x.embedding operator(extensions.<=>) p_embedding
      limit least(greatest(coalesce(p_count, 8), 1), 50)
    ) m
    join public.items i on i.id = m.id
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. KI-Stack: Werkzeuge mit Einsatzzweck, Bewertung und (gekennzeichneten) Affiliate-Links
-- ---------------------------------------------------------------------------
create table if not exists public.tools (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 100),
  category text not null default 'Sonstiges',
  description text,
  use_case text,
  website_url text not null check (website_url ~ '^https?://'),
  affiliate_url text check (affiliate_url is null or affiliate_url ~ '^https?://'),
  pricing text,
  rating smallint check (rating between 1 and 5),
  logo_url text,
  is_public boolean not null default true,
  sort integer not null default 0,
  clicks integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tools enable row level security;

create policy "tools: lesen (öffentlich oder Admin)" on public.tools
  for select to anon, authenticated
  using (is_public or (select public.is_admin()));

create policy "tools: Admin schreibt" on public.tools
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create index if not exists tools_category_sort_idx on public.tools (category, sort);

-- Klick zählen und Ziel-Link liefern (für /go/<slug>)
create or replace function public.track_tool_click(p_slug text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
begin
  update public.tools
     set clicks = clicks + 1
   where slug = p_slug and is_public
  returning coalesce(affiliate_url, website_url) into v_url;
  return v_url;
end;
$$;
