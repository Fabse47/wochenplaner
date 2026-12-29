-- Garmin-Zugang. Wie bei Apple: kein Zugriff aus der App, nur die Edge Function liest hier.
create table public.garmin_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  secret text not null,
  token text,
  token_exp bigint,
  last_sync timestamptz
);
alter table public.garmin_accounts enable row level security;
revoke all on public.garmin_accounts from anon, authenticated;
grant select, insert, update, delete on public.garmin_accounts to service_role;

-- Die Funktion schreibt die Tageswerte als private Einträge der jeweiligen Person.
grant select, insert, update on public.items to service_role;
