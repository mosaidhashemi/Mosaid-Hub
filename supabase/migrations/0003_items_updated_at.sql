-- updated_at: beim Anlegen = created_at, beim Ändern = jetzt (außer es wird ausdrücklich gesetzt)
create or replace function public.items_before_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.updated_at := coalesce(new.created_at, now());
  elsif new.updated_at is not distinct from old.updated_at then
    new.updated_at := now();
  end if;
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
