-- Wochenplaner: Tabellen, Zugriffsregeln, Funktionen
-- Einmal komplett im Supabase SQL Editor ausführen.

create table public.households (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 40),
  color text not null default '#f4a3bf' check (color ~ '^#[0-9a-fA-F]{6}$'),
  household_id uuid references public.households(id) on delete set null
);

-- Alle Inhalte (Aufgaben, Termine, Notizen, Visionen ...) liegen in einer Tabelle.
create table public.items (
  id text primary key check (char_length(id) between 8 and 200),
  kind text not null check (char_length(kind) <= 20),
  scope text not null default 'private' check (scope in ('private','shared')),
  created_by uuid not null references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete set null,
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 900000),
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index items_owner on public.items (created_by);
create index items_household on public.items (household_id);

-- Apple-Zugang. Kein Zugriff aus der App, nur die Edge Function liest hier.
create table public.apple_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  secret text not null,
  private_url text,
  shared_url text,
  updated_at timestamptz not null default now()
);

create function public.my_household() returns uuid
language sql stable security definer set search_path = '' as
$$ select household_id from public.profiles where id = (select auth.uid()) $$;

-- Autor und Haushalt setzt immer die Datenbank, nie die App.
create function public.items_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.created_by := auth.uid(); end if;
    new.created_at := now();
  else
    new.id := old.id;
    new.kind := old.kind;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    -- Nur der Autor darf zwischen privat und gemeinsam wechseln.
    if auth.uid() is not null and auth.uid() <> old.created_by then new.scope := old.scope; end if;
  end if;
  new.household_id := case when new.scope = 'shared'
    then (select p.household_id from public.profiles p where p.id = new.created_by) end;
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger items_guard before insert or update on public.items
  for each row execute function public.items_guard();

alter table public.households enable row level security;
alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.apple_accounts enable row level security;

create policy "eigener Haushalt" on public.households for select to authenticated
  using (id = (select public.my_household()));
create policy "eigenes Profil und Partner" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or household_id = (select public.my_household()));
create policy "lesen" on public.items for select to authenticated
  using (created_by = (select auth.uid()) or (scope = 'shared' and household_id = (select public.my_household())));
create policy "anlegen" on public.items for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "ändern" on public.items for update to authenticated
  using (created_by = (select auth.uid()) or (scope = 'shared' and household_id = (select public.my_household())))
  with check (created_by = (select auth.uid()) or (scope = 'shared' and household_id = (select public.my_household())));

create function public.save_profile(p_name text, p_color text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into public.profiles (id, name, color) values (auth.uid(), left(p_name, 40), p_color)
  on conflict (id) do update set name = excluded.name, color = excluded.color;
end $$;

create function public.link_my_items() returns void
language sql security definer set search_path = '' as
$$ update public.items set scope = scope where created_by = auth.uid() and scope = 'shared' $$;

create function public.create_household() returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text; v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if public.my_household() is not null then raise exception 'already_linked'; end if;
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.households (code) values (v_code) returning id into v_id;
  insert into public.profiles (id, household_id) values (auth.uid(), v_id)
  on conflict (id) do update set household_id = excluded.household_id;
  perform public.link_my_items();
  return v_code;
end $$;

create function public.join_household(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if public.my_household() is not null then raise exception 'already_linked'; end if;
  select id into v_id from public.households
    where code = upper(regexp_replace(p_code, '[^0-9a-zA-Z]', '', 'g')) for update;
  if v_id is null then raise exception 'code_unknown'; end if;
  select count(*) into v_n from public.profiles where household_id = v_id;
  if v_n >= 2 then raise exception 'household_full'; end if;
  insert into public.profiles (id, household_id) values (auth.uid(), v_id)
  on conflict (id) do update set household_id = excluded.household_id;
  perform public.link_my_items();
end $$;

create function public.leave_household() returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := public.my_household();
begin
  if v_id is null then return; end if;
  update public.profiles set household_id = null where id = auth.uid();
  perform public.link_my_items();
  delete from public.households h where h.id = v_id
    and not exists (select 1 from public.profiles p where p.household_id = v_id);
end $$;

-- Rechte ausdrücklich vergeben (neue Supabase-Projekte geben Tabellen nicht mehr automatisch frei).
revoke all on public.households, public.profiles, public.items, public.apple_accounts from anon, authenticated;
grant select on public.households, public.profiles to authenticated;
grant select, insert, update on public.items to authenticated;
grant select, insert, update, delete on public.apple_accounts to service_role;
grant select on public.profiles, public.households to service_role;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.my_household(), public.save_profile(text, text), public.create_household(),
  public.join_household(text), public.leave_household() to authenticated;

-- Live-Aktualisierung zwischen euren Handys
alter publication supabase_realtime add table public.items;
alter publication supabase_realtime add table public.profiles;
