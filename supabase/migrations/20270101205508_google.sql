-- Google-Kalender: nur die geheime iCal-Adresse, verschlüsselt. Kein Zugriff aus der App, nur die Edge Function "google" liest hier.
create table public.google_feeds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  secret text not null,
  hash text not null,
  created_at timestamptz not null default now(),
  unique (user_id, hash)
);
alter table public.google_feeds enable row level security;
revoke all on public.google_feeds from anon, authenticated;
grant select, insert, update, delete on public.google_feeds to service_role;
