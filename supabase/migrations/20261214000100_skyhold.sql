-- Apply as migration owner. Grant membership only to a dedicated server login.
create schema skyhold;
revoke all on schema skyhold from public;
create role skyhold_service nologin;
grant usage on schema skyhold to skyhold_service;

create table skyhold.quota (
  route text not null,
  subject text not null,
  bucket timestamptz not null,
  hits integer not null,
  primary key (route,subject,bucket)
);
create index on skyhold.quota (bucket);

create table skyhold.invites (
  code text primary key check (code ~ '^[a-zA-Z0-9_-]{16}$'),
  island text not null,
  revision text not null,
  seed bigint not null check(seed between 0 and 4294967295),
  handoff jsonb not null,
  scene jsonb not null,
  seconds integer not null check(seconds in (15,20,25,30)),
  locale text not null check(locale in ('tr','en')),
  display_name text not null check(char_length(display_name) between 1 and 20),
  wave integer not null,
  created_at timestamptz not null default now()
);

create table skyhold.attempts (
  id uuid primary key,
  player text not null,
  locale text not null check(locale in ('tr','en')),
  display_name text not null check(char_length(display_name) between 1 and 20),
  island text not null,
  revision text not null,
  seed bigint not null check(seed between 0 and 4294967295),
  invite text references skyhold.invites(code),
  created_at timestamptz not null default now()
);
create index on skyhold.attempts (invite, player);
create index on skyhold.attempts (created_at);

create table skyhold.scores (
  attempt uuid primary key references skyhold.attempts(id),
  digest text not null,
  outcome text not null check (outcome in ('won','lost')),
  points integer not null check(points >= 0),
  summary jsonb not null,
  inputs jsonb not null,
  rescue text references skyhold.invites(code),
  rescue_tick integer,
  check ((rescue is null) = (rescue_tick is null)),
  created_at timestamptz not null default now()
);
create index on skyhold.scores (rescue) where rescue is not null;
grant select,insert on all tables in schema skyhold to skyhold_service;
grant update,delete on skyhold.quota to skyhold_service;

alter table skyhold.quota enable row level security;
alter table skyhold.invites enable row level security;
alter table skyhold.attempts enable row level security;
alter table skyhold.scores enable row level security;
create policy quota_server on skyhold.quota to skyhold_service using (true) with check (true);
create policy invite_server on skyhold.invites to skyhold_service using (true) with check (true);
create policy attempts_server on skyhold.attempts to skyhold_service using (true) with check (true);
create policy scores_server on skyhold.scores to skyhold_service using (true) with check (true);
