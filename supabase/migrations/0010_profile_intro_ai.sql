-- Kennzeichnung des Intro-Videos als KI-generiert (EU AI Act Art. 50)
alter table public.profile add column if not exists intro_video_ai boolean not null default false;
