-- Repos, Skills, KI-Kennzeichnung und Rechtsangaben
alter type public.item_type add value if not exists 'repo';
alter type public.item_type add value if not exists 'skill';

-- KI-Kennzeichnung (EU AI Act Art. 50) und Markdown-Inhalt (SKILL.md / README)
alter table public.items add column if not exists ai_generated boolean not null default false;
alter table public.items add column if not exists body_md text;

-- Angaben für Impressum und GitHub-Nutzername
alter table public.profile add column if not exists legal jsonb not null default '{}'::jsonb;
alter table public.profile add column if not exists github_username text;

-- Suche berücksichtigt jetzt auch Markdown-Inhalt (gekürzt, damit der Index klein bleibt)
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
    setweight(to_tsvector('simple', coalesce(new.model, '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(new.lyrics, '')), 'C') ||
    setweight(to_tsvector('simple', left(coalesce(new.body_md, ''), 20000)), 'D');
  return new;
end;
$$;
