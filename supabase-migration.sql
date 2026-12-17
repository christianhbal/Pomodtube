-- Migraciones necesarias en Supabase (SQL Editor) para estas features.
-- Es idempotente: se puede correr más de una vez sin romper datos.

-- 1) Fondo de foco por usuario (sincroniza entre dispositivos).
create table if not exists public.focus_backgrounds (
  user_id uuid primary key references auth.users(id) on delete cascade,
  image_data text not null,
  updated_at timestamptz not null default now()
);

alter table public.focus_backgrounds enable row level security;

grant select, insert, update, delete on public.focus_backgrounds to authenticated;
grant all on public.focus_backgrounds to service_role;

drop policy if exists "focus_backgrounds_own" on public.focus_backgrounds;
create policy "focus_backgrounds_own"
  on public.focus_backgrounds for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2) Objetivos marcables (hecho / no hecho).
create table if not exists public.goals (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('goal', 'exam')),
  title text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.goals add column if not exists done boolean not null default false;
alter table public.goals enable row level security;

grant select, insert, update, delete on public.goals to authenticated;

drop policy if exists "goals_own" on public.goals;
create policy "goals_own"
  on public.goals for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3) Historial de videos reproducidos por usuario (para sugerencias).
create table if not exists public.youtube_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  video_id text not null,
  watched_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

alter table public.youtube_history enable row level security;

grant select, insert, update, delete on public.youtube_history to authenticated;
grant all on public.youtube_history to service_role;

drop policy if exists "youtube_history_own" on public.youtube_history;
create policy "youtube_history_own"
  on public.youtube_history for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4) Caché de subidas de canales de YouTube (solo backend con service_role).
create table if not exists public.youtube_related_cache (
  video_id text primary key,
  items jsonb not null,
  channel text,
  fetched_at timestamptz not null default now()
);

alter table public.youtube_related_cache enable row level security;
revoke all on public.youtube_related_cache from anon, authenticated;
grant select, insert, update, delete on public.youtube_related_cache to service_role;
