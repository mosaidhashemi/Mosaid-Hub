-- Ähnliche Einträge zu einem Eintrag (nutzt dessen gespeichertes Embedding).
-- security invoker: Besucher sehen nur öffentliche Treffer.
create or replace function public.similar_items(p_id uuid, match_count int default 6)
returns table (id uuid, similarity double precision)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.id, 1 - (i.embedding operator(extensions.<=>) s.embedding) as similarity
  from public.items s
  join public.items i on i.id <> s.id and i.embedding is not null
  where s.id = p_id and s.embedding is not null
  order by i.embedding operator(extensions.<=>) s.embedding
  limit least(greatest(match_count, 1), 24);
$$;
