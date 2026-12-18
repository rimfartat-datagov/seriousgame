-- Data office leaderboard schema. Run once in Supabase > SQL editor.

create table if not exists public.scores (
  id          uuid primary key default gen_random_uuid(),
  nickname    text not null check (char_length(nickname) between 2 and 24),
  persona     text not null check (char_length(persona) <= 40),
  role        text not null check (char_length(role) <= 40),
  score       numeric(4,1) not null check (score between 0 and 100),
  stage       text not null check (stage in ('Data chaos','Reactive','Governed','Insight-driven','AI-native')),
  rank        smallint check (rank between 1 and 5),
  decisions   smallint check (decisions between 0 and 12),
  incidents   smallint check (incidents between 0 and 30),
  created_at  timestamptz not null default now()
);
create index if not exists scores_score_idx on public.scores (score desc, created_at);

alter table public.scores enable row level security;
drop policy if exists "anyone can read scores" on public.scores;
create policy "anyone can read scores" on public.scores for select to anon, authenticated using (true);
drop policy if exists "anyone can add a score" on public.scores;
create policy "anyone can add a score" on public.scores for insert to anon, authenticated with check (true);

-- Players may only write the game columns, never id or created_at, and can never update or delete.
revoke all on public.scores from anon, authenticated;
grant select on public.scores to anon, authenticated;
grant insert (nickname, persona, role, score, stage, rank, decisions, incidents) on public.scores to anon, authenticated;

-- Emails live in a separate table with RLS on and no policies:
-- only the send-results edge function (service role) can read or write it.
create table if not exists public.subscribers (
  id          bigint generated always as identity primary key,
  email       text not null check (char_length(email) <= 254),
  nickname    text,
  score_id    uuid unique references public.scores(id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.subscribers enable row level security;
revoke all on public.subscribers from anon, authenticated;
