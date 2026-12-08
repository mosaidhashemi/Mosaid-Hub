-- Fix: Vergleich von Embeddings im Trigger. Mit leerem search_path findet Postgres den
-- Gleichheitsoperator von pgvector nicht – daher als Text vergleichen.
create or replace function public.items_before_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.updated_at := coalesce(new.created_at, now());
  elsif new.embedding::text is distinct from old.embedding::text then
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
