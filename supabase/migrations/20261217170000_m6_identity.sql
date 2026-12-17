-- Milestone 6 identity and dashboard tables.
-- No brokerage password column. Live trading is not granted here.
-- Service role bypasses RLS in Supabase; the policies below bind authenticated users.

create table profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table licenses (
  license_id text primary key check (char_length(license_id) between 1 and 128),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan text not null check (char_length(plan) between 1 and 64),
  exp bigint not null check (exp >= 0),
  modes text not null check (modes in ('demo', 'live', 'demo_and_live')),
  max_accounts integer not null check (max_accounts between 1 and 20),
  grace_hours integer not null check (grace_hours = 72),
  key_id text not null check (char_length(key_id) between 1 and 64),
  status text not null check (status in ('active', 'suspended')),
  created_at timestamptz not null default now()
);

create table mt5_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_login text not null check (account_login ~ '^[0-9]{1,20}$'),
  broker_name text not null check (char_length(broker_name) between 1 and 80),
  reported_mode text not null check (reported_mode in ('demo', 'real')),
  created_at timestamptz not null default now(),
  unique (user_id, account_login)
);

create table config_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  strategy_profile text not null check (strategy_profile in ('forex', 'gold')),
  risk jsonb not null,
  updated_at timestamptz not null default now(),
  constraint risk_live_off check ((risk ->> 'liveTradingEnabled') = 'false'),
  constraint risk_stop_required check ((risk ->> 'stopLossRequired') = 'true'),
  constraint risk_no_recovery check (
    (risk ->> 'martingaleEnabled') = 'false'
    and (risk ->> 'gridEnabled') = 'false'
  ),
  constraint risk_per_trade_ceiling check (
    (risk ->> 'riskPerTradePct')::numeric between 0.1 and 1
  ),
  constraint daily_loss_ceiling check (
    (risk ->> 'dailyLossLimitPct')::numeric between 0.5 and 5
  ),
  constraint drawdown_ceiling check (
    (risk ->> 'maxDrawdownPct')::numeric between 5 and 20
  )
);

create table diagnostic_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  ts timestamptz not null default now(),
  level text not null check (level in ('info', 'warn', 'error')),
  event text not null check (char_length(event) between 1 and 64),
  detail text not null check (char_length(detail) between 1 and 500)
);

create table audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  ts timestamptz not null default now(),
  action text not null,
  detail text not null
);

alter table profiles enable row level security;
alter table licenses enable row level security;
alter table mt5_accounts enable row level security;
alter table config_profiles enable row level security;
alter table diagnostic_events enable row level security;
alter table audit_log enable row level security;

alter table profiles force row level security;
alter table licenses force row level security;
alter table mt5_accounts force row level security;
alter table config_profiles force row level security;
alter table diagnostic_events force row level security;
alter table audit_log force row level security;

create policy profiles_own on profiles
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy licenses_read_own on licenses
  for select to authenticated
  using (user_id = auth.uid());

create policy mt5_accounts_own on mt5_accounts
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy config_own on config_profiles
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy diagnostics_own on diagnostic_events
  for select to authenticated
  using (user_id = auth.uid());

create policy audit_read_own on audit_log
  for select to authenticated
  using (
    user_id = auth.uid()
    or coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'operator'
  );

revoke all on profiles, licenses, mt5_accounts, config_profiles, diagnostic_events, audit_log from anon;
grant select, insert, update, delete on profiles to authenticated;
grant select on licenses to authenticated;
grant select, insert, update, delete on mt5_accounts to authenticated;
grant select, insert, update, delete on config_profiles to authenticated;
grant select on diagnostic_events to authenticated;
grant select on audit_log to authenticated;
