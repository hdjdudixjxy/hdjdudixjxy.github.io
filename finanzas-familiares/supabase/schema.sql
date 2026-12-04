begin;

create table if not exists public.sc_households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  owner_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.sc_households add column if not exists partner_name text
  check (char_length(btrim(partner_name)) between 1 and 60);

create table if not exists public.sc_setup (
  singleton boolean primary key default true check (singleton),
  owner_email text not null check (owner_email = lower(btrim(owner_email)) and char_length(owner_email) between 3 and 254),
  owner_name text not null check (char_length(btrim(owner_name)) between 1 and 60),
  partner_name text not null check (char_length(btrim(partner_name)) between 1 and 60),
  household_name text not null check (char_length(btrim(household_name)) between 1 and 100),
  initial_history jsonb,
  household_id uuid unique references public.sc_households(id)
);

alter table public.sc_setup add column if not exists partner_email text
  check (partner_email = lower(btrim(partner_email)) and partner_email <> owner_email
    and char_length(partner_email) <= 254 and partner_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$');

create table if not exists public.sc_members (
  user_id uuid primary key references auth.users(id),
  household_id uuid not null references public.sc_households(id),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  joined_at timestamptz not null default now(),
  unique (household_id, user_id)
);

create table if not exists public.sc_invites (
  household_id uuid primary key references public.sc_households(id),
  token_digest text not null unique,
  invited_email text not null,
  expires_at timestamptz not null
);

create table if not exists public.sc_goals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.sc_households(id),
  source_key text not null default ('app:' || gen_random_uuid()::text) check (char_length(source_key) between 1 and 160),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  target_cents bigint not null check (target_cents between 1 and 99999999999),
  starts_on date not null,
  target_on date not null check (target_on >= starts_on),
  note text check (char_length(note) <= 2500),
  unique (household_id, id),
  unique (household_id, source_key)
);

create table if not exists public.sc_projects (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.sc_households(id),
  source_key text not null default ('app:' || gen_random_uuid()::text) check (char_length(source_key) between 1 and 160),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  note text check (char_length(note) <= 2500),
  unique (household_id, id),
  unique (household_id, source_key)
);

create table if not exists public.sc_budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.sc_households(id),
  month date not null check (extract(day from month) = 1),
  category text not null check (category ~ '^[a-z_]{1,60}$'),
  limit_cents bigint not null check (limit_cents between 1 and 99999999999),
  unique (household_id, month, category)
);

create table if not exists public.sc_moves (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.sc_households(id),
  source_key text not null default ('app:' || gen_random_uuid()::text) check (char_length(source_key) between 1 and 160),
  happened_on date,
  kind text not null check (kind in ('expense','income','transfer','saving_in','saving_out','investment_capital','investment_income','investment_cost')),
  category text not null check (category ~ '^[a-z_]{1,60}$'),
  subcategory text check (char_length(subcategory) <= 100),
  concept text check (char_length(concept) <= 240),
  merchant text check (char_length(merchant) <= 160),
  note text check (char_length(note) <= 2500),
  amount_cents bigint not null check (amount_cents between 1 and 99999999999),
  method text not null default 'unknown' check (method in ('cash','card','wallet','bank','other','unknown')),
  instrument text check (char_length(instrument) <= 100),
  destination text check (char_length(destination) <= 100),
  person_id uuid,
  recorded_by uuid not null default auth.uid(),
  goal_id uuid,
  project_id uuid,
  is_aggregate boolean not null default false,
  review_state text not null default 'normal' check (review_state in ('normal','pending')),
  source_meta jsonb not null default '{}'::jsonb check (jsonb_typeof(source_meta) = 'object' and octet_length(source_meta::text) <= 7500),
  voided boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, source_key),
  foreign key (household_id, person_id) references public.sc_members(household_id, user_id),
  foreign key (household_id, recorded_by) references public.sc_members(household_id, user_id),
  foreign key (household_id, goal_id) references public.sc_goals(household_id, id),
  foreign key (household_id, project_id) references public.sc_projects(household_id, id),
  check (category = 'otros' or nullif(btrim(concept), '') is not null),
  check ((kind in ('saving_in','saving_out')) = (goal_id is not null)),
  check ((kind in ('investment_capital','investment_income','investment_cost')) = (project_id is not null)),
  check (kind <> 'transfer' or (nullif(btrim(instrument), '') is not null and nullif(btrim(destination), '') is not null and instrument <> destination)),
  check (case kind
    when 'income' then category = 'ingresos'
    when 'transfer' then category = 'transferencia'
    when 'saving_in' then category = 'ahorro'
    when 'saving_out' then category = 'ahorro'
    when 'expense' then category not in ('ingresos','transferencia','ahorro','inversion')
    else category = 'inversion' end)
);

create index if not exists sc_moves_household_date on public.sc_moves(household_id, happened_on desc, id);
create index if not exists sc_moves_household_goal on public.sc_moves(household_id, goal_id) where goal_id is not null;
create index if not exists sc_moves_household_project on public.sc_moves(household_id, project_id) where project_id is not null;

create table if not exists public.sc_revisions (
  id bigint generated always as identity primary key,
  household_id uuid not null references public.sc_households(id),
  move_id uuid not null references public.sc_moves(id),
  changed_by uuid not null references public.sc_members(user_id),
  changed_at timestamptz not null default now(),
  action text not null check (action in ('created','edited','voided','restored')),
  previous jsonb,
  current jsonb not null
);

create index if not exists sc_revisions_move on public.sc_revisions(household_id, move_id, id desc);

create or replace function public.sc_my_household() returns uuid
language sql stable security definer set search_path = ''
as $$ select household_id from public.sc_members where user_id = (select auth.uid()) $$;

create or replace function public.sc_create_invite(recipient_email text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  space_id uuid := public.sc_my_household();
  actor uuid := auth.uid();
  token text := replace(gen_random_uuid()::text, '-', '');
  address text := lower(btrim(recipient_email));
begin
  perform 1 from public.sc_households where id = space_id and owner_id = actor for update;
  if not found then raise exception 'Solo la persona propietaria puede invitar.'; end if;
  if exists (select 1 from public.sc_setup where household_id = space_id and partner_email is not null) then
    raise exception 'El segundo perfil ya tiene una cuenta asignada.';
  end if;
  if (select count(*) from public.sc_members where household_id = space_id) >= 2 then raise exception 'El hogar ya tiene dos perfiles.'; end if;
  if address is null or char_length(address) > 254 or address !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Escribe un correo válido.';
  end if;
  if address = (select lower(email) from auth.users where id = actor) then
    raise exception 'Usa el correo de la segunda cuenta.';
  end if;
  insert into public.sc_invites(household_id, token_digest, invited_email, expires_at)
  values (space_id, encode(sha256(convert_to(token, 'UTF8')), 'hex'), address, now() + interval '48 hours')
  on conflict (household_id) do update
  set token_digest = excluded.token_digest, invited_email = excluded.invited_email, expires_at = excluded.expires_at;
  return token;
end $$;

create or replace function public.sc_join_household(invite_code text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid(); space_id uuid; address text; key_hash text; partner text;
begin
  if actor is null then raise exception 'Inicia sesión.'; end if;
  if public.sc_my_household() is not null then raise exception 'Ya formas parte de un hogar.'; end if;
  select lower(email) into address from auth.users where id = actor and email_confirmed_at is not null;
  if address is null or invite_code is null or lower(btrim(invite_code)) !~ '^[a-f0-9]{32}$' then
    raise exception 'El código no está disponible para esta cuenta.';
  end if;
  key_hash := encode(sha256(convert_to(lower(btrim(invite_code)), 'UTF8')), 'hex');
  select household_id into space_id from public.sc_invites where token_digest = key_hash and invited_email = address and expires_at > now();
  if space_id is null then raise exception 'El código no está disponible para esta cuenta.'; end if;
  select partner_name into partner from public.sc_households where id = space_id for update;
  if partner is null then raise exception 'El segundo perfil aún no está preparado.'; end if;
  if exists (select 1 from public.sc_setup where household_id = space_id and partner_email is not null) then
    raise exception 'Este perfil se vincula al iniciar sesión con su propia cuenta.';
  end if;
  update public.sc_invites set expires_at = now()
  where household_id = space_id and token_digest = key_hash and invited_email = address and expires_at > now();
  if not found then raise exception 'El código no está disponible para esta cuenta.'; end if;
  if (select count(*) from public.sc_members where household_id = space_id) >= 2 then raise exception 'El hogar ya tiene dos perfiles.'; end if;
  insert into public.sc_members(user_id, household_id, display_name) values (actor, space_id, partner);
  return space_id;
end $$;

create or replace function public.sc_move_version() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end $$;

create or replace function public.sc_audit_move() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare action_name text; before_row jsonb;
begin
  if tg_op = 'INSERT' then
    action_name := 'created';
  else
    before_row := to_jsonb(old);
    action_name := case when old.voided = new.voided then 'edited' when new.voided then 'voided' else 'restored' end;
  end if;
  insert into public.sc_revisions(household_id, move_id, changed_by, action, previous, current)
  values(new.household_id, new.id, coalesce(auth.uid(), new.recorded_by), action_name, before_row, to_jsonb(new));
  return null;
end $$;

drop trigger if exists sc_move_version on public.sc_moves;
create trigger sc_move_version before update on public.sc_moves for each row execute function public.sc_move_version();
drop trigger if exists sc_audit_move on public.sc_moves;
create trigger sc_audit_move after insert or update on public.sc_moves for each row execute function public.sc_audit_move();

-- The import runs within one transaction and never replaces a record with the same source key.
create or replace function public.sc_import_history(payload jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  space_id uuid := public.sc_my_household();
  movement_count integer;
  new_moves integer;
begin
  if space_id is null then raise exception 'Abre un hogar antes de importar.'; end if;
  if payload->>'format' is distinct from 'saldo-claro/1'
     or jsonb_typeof(payload->'moves') is distinct from 'array'
     or jsonb_typeof(payload->'projects') is distinct from 'array'
     or jsonb_typeof(payload->'goals') is distinct from 'array'
     or jsonb_typeof(payload->'budgets') is distinct from 'array' then
    raise exception 'Formato de importación inválido.';
  end if;
  movement_count := jsonb_array_length(payload->'moves');
  if movement_count > 50000 then raise exception 'El archivo contiene más de 50 000 movimientos.'; end if;

  insert into public.sc_goals(household_id, source_key, name, target_cents, starts_on, target_on, note)
  select space_id, g.source_key, g.name, g.target_cents, g.starts_on, g.target_on, g.note
  from jsonb_to_recordset(payload->'goals') g(source_key text, name text, target_cents bigint, starts_on date, target_on date, note text)
  on conflict (household_id, source_key) do nothing;

  insert into public.sc_projects(household_id, source_key, name, note)
  select space_id, p.source_key, p.name, p.note
  from jsonb_to_recordset(payload->'projects') p(source_key text, name text, note text)
  on conflict (household_id, source_key) do nothing;

  insert into public.sc_budgets(household_id, month, category, limit_cents)
  select space_id, b.month, b.category, b.limit_cents
  from jsonb_to_recordset(payload->'budgets') b(month date, category text, limit_cents bigint)
  on conflict (household_id, month, category) do nothing;

  insert into public.sc_moves(household_id, source_key, happened_on, kind, category, subcategory,
    concept, merchant, note, amount_cents, method, instrument, destination, person_id, goal_id,
    project_id, is_aggregate, review_state, source_meta, voided)
  select space_id, m.source_key, m.happened_on, m.kind, m.category, m.subcategory, m.concept, m.merchant,
    m.note, m.amount_cents, coalesce(m.method, 'unknown'), m.instrument, m.destination, member.user_id,
    g.id, p.id, coalesce(m.is_aggregate, false), coalesce(m.review_state, 'normal'), coalesce(m.source_meta, '{}'::jsonb), coalesce(m.voided, false)
  from jsonb_to_recordset(payload->'moves') m(source_key text, happened_on date, kind text, category text,
    subcategory text, concept text, merchant text, note text, amount_cents bigint, method text, instrument text,
    destination text, person_id uuid, goal_key text, project_key text, is_aggregate boolean, review_state text,
    source_meta jsonb, voided boolean)
  left join public.sc_members member on member.household_id = space_id and member.user_id = m.person_id
  left join public.sc_goals g on g.household_id = space_id and g.source_key = m.goal_key
  left join public.sc_projects p on p.household_id = space_id and p.source_key = m.project_key
  on conflict (household_id, source_key) do nothing;

  get diagnostics new_moves = row_count;
  return jsonb_build_object('inserted', new_moves, 'skipped', movement_count - new_moves);
end $$;

create or replace function public.sc_activate_household() returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  address text;
  setup public.sc_setup%rowtype;
  space_id uuid := public.sc_my_household();
begin
  if actor is null or space_id is not null then return space_id; end if;
  select lower(email) into address from auth.users where id = actor and email_confirmed_at is not null;
  if address is null then return null; end if;

  select * into setup from public.sc_setup where singleton and address in (owner_email, partner_email) for update;
  if not found then return null; end if;
  space_id := public.sc_my_household();
  if space_id is not null then return space_id; end if;

  if address = setup.partner_email then
    if setup.household_id is null then raise exception 'La cuenta principal debe abrir el hogar primero.'; end if;
    perform 1 from public.sc_households where id = setup.household_id for update;
    if (select count(*) from public.sc_members where household_id = setup.household_id) >= 2 then
      raise exception 'El hogar ya tiene dos perfiles.';
    end if;
    insert into public.sc_members(user_id, household_id, display_name)
    values (actor, setup.household_id, setup.partner_name)
    on conflict (user_id) do nothing;
    return public.sc_my_household();
  end if;

  if setup.household_id is not null then return public.sc_my_household(); end if;

  insert into public.sc_households(name, owner_id, partner_name)
  values (setup.household_name, actor, setup.partner_name) returning id into space_id;
  insert into public.sc_members(user_id, household_id, display_name) values (actor, space_id, setup.owner_name);
  if setup.initial_history is not null then
    perform public.sc_import_history(setup.initial_history);
  end if;
  update public.sc_setup set household_id = space_id, initial_history = null where singleton;
  return space_id;
end $$;

create or replace function public.sc_guard_signup(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare address text := lower(btrim(event->'user'->>'email'));
begin
  if address is not null and (
    exists (select 1 from public.sc_setup where singleton and address in (owner_email, partner_email))
    or exists (select 1 from public.sc_invites i where i.invited_email = address and i.expires_at > now()
      and not exists (select 1 from public.sc_setup s where s.household_id = i.household_id and s.partner_email is not null)
      and (select count(*) from public.sc_members m where m.household_id = i.household_id) < 2)
  ) then return '{}'::jsonb; end if;
  return jsonb_build_object('error',jsonb_build_object('http_code',403,'message','Este hogar admite solo sus dos cuentas autorizadas.'));
end $$;
revoke execute on function public.sc_guard_signup(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.sc_guard_signup(jsonb) to supabase_auth_admin;

alter table public.sc_households enable row level security;
alter table public.sc_setup enable row level security;
alter table public.sc_members enable row level security;
alter table public.sc_invites enable row level security;
alter table public.sc_goals enable row level security;
alter table public.sc_projects enable row level security;
alter table public.sc_budgets enable row level security;
alter table public.sc_moves enable row level security;
alter table public.sc_revisions enable row level security;

revoke all on public.sc_households, public.sc_setup, public.sc_members, public.sc_invites, public.sc_goals,
  public.sc_projects, public.sc_budgets, public.sc_moves, public.sc_revisions from public, anon, authenticated;
grant select on public.sc_households, public.sc_members, public.sc_goals, public.sc_projects, public.sc_budgets,
  public.sc_moves, public.sc_revisions to authenticated;
grant insert (household_id, source_key, name, target_cents, starts_on, target_on, note) on public.sc_goals to authenticated;
grant update (name, target_cents, starts_on, target_on, note) on public.sc_goals to authenticated;
grant insert (household_id, source_key, name, note) on public.sc_projects to authenticated;
grant update (name, note) on public.sc_projects to authenticated;
grant insert (household_id, month, category, limit_cents) on public.sc_budgets to authenticated;
grant update (limit_cents) on public.sc_budgets to authenticated;
grant insert (household_id, source_key, happened_on, kind, category, subcategory, concept, merchant, note, amount_cents, method,
  instrument, destination, person_id, goal_id, project_id, is_aggregate, review_state, source_meta, voided) on public.sc_moves to authenticated;
grant update (happened_on, kind, category, subcategory, concept, merchant, note, amount_cents, method, instrument, destination,
  person_id, goal_id, project_id, is_aggregate, review_state, voided) on public.sc_moves to authenticated;

drop policy if exists sc_read_house on public.sc_households;
create policy sc_read_house on public.sc_households for select to authenticated using (id = (select public.sc_my_household()));
drop policy if exists sc_read_members on public.sc_members;
create policy sc_read_members on public.sc_members for select to authenticated using (household_id = (select public.sc_my_household()));
drop policy if exists sc_edit_own_profile on public.sc_members;
drop policy if exists sc_read_revisions on public.sc_revisions;
create policy sc_read_revisions on public.sc_revisions for select to authenticated using (household_id = (select public.sc_my_household()));

do $$
declare name text;
begin
  foreach name in array array['sc_goals','sc_projects','sc_budgets','sc_moves'] loop
    execute format('drop policy if exists sc_member_data on public.%I', name);
    execute format('create policy sc_member_data on public.%I for all to authenticated using (household_id = (select public.sc_my_household())) with check (household_id = (select public.sc_my_household()))', name);
  end loop;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach name in array array['sc_moves','sc_goals','sc_projects','sc_budgets','sc_members'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = name) then
        execute format('alter publication supabase_realtime add table public.%I', name);
      end if;
    end loop;
  end if;
end $$;

drop function if exists public.sc_create_household(text, text);
drop function if exists public.sc_join_household(text, text);
drop function if exists public.sc_update_profile(text);
revoke execute on function public.sc_my_household(), public.sc_activate_household(), public.sc_create_invite(text),
  public.sc_join_household(text), public.sc_import_history(jsonb),
  public.sc_move_version(), public.sc_audit_move() from public, anon, authenticated;
grant execute on function public.sc_my_household(), public.sc_activate_household(), public.sc_create_invite(text),
  public.sc_join_household(text), public.sc_import_history(jsonb) to authenticated;

commit;
