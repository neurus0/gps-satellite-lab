-- Everything is reached only through our API. Row-level security is on with no policies,
-- so Supabase's public keys can read nothing.

create table workshops (
  id text primary key check (id in ('test', 'live')),
  name text not null,
  is_test boolean not null,
  event_code text not null unique,
  registration_open boolean not null default true,
  status text not null default 'waiting' check (status in ('waiting', 'running', 'ended')),
  -- Lab id to 'open' or 'closed'. A lab that isn't listed is locked.
  labs jsonb not null default '{}',
  -- Labs that have been open at some time. Late work is accepted only for these.
  opened text[] not null default '{}',
  -- Goes up with every change students need to see.
  version integer not null default 1,
  last_number integer not null default 0
);

create table participants (
  id uuid primary key default gen_random_uuid(),
  workshop_id text not null references workshops (id),
  number integer not null,
  name text not null,
  branch text not null,
  year text not null,
  seed text not null,
  rejoin_hash text not null unique,
  register_key_hash text not null unique,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (workshop_id, number)
);

create table participant_sessions (
  token_hash text primary key,
  participant_id uuid not null references participants (id) on delete cascade,
  expires_at timestamptz not null
);
create index on participant_sessions (participant_id);

create table admin_sessions (
  token_hash text primary key,
  expires_at timestamptz not null
);

create table submissions (
  id uuid primary key, -- made by the browser, so sending twice is harmless
  participant_id uuid not null references participants (id) on delete cascade,
  lab text not null,
  mission integer not null,
  attempt integer not null,
  inputs jsonb not null,
  passed boolean not null,
  hints integer not null,
  late boolean not null,
  made_at timestamptz not null,
  received_at timestamptz not null default now(),
  unique (participant_id, lab, mission, attempt)
);

create table announcements (
  id bigint generated always as identity primary key,
  workshop_id text not null references workshops (id),
  text text not null,
  created_at timestamptz not null default now()
);
create index on announcements (workshop_id, id);

-- Wrong codes and passwords, counted per network address (stored hashed).
create table wrong_tries (
  key text primary key,
  count integer not null,
  resets_at timestamptz not null
);

alter table workshops enable row level security;
alter table participants enable row level security;
alter table participant_sessions enable row level security;
alter table admin_sessions enable row level security;
alter table submissions enable row level security;
alter table announcements enable row level security;
alter table wrong_tries enable row level security;
