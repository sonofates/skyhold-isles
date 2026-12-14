-- Apply after 20261214000200 as the migration owner. Only aggregate readers
-- get the dedicated analyst role. No FK or join to invitations or players.
create role skyhold_analyst nologin;
grant usage on schema skyhold to skyhold_analyst;

create table skyhold.battle_events (
  id uuid primary key,
  session_id uuid not null,
  edition text not null check (edition in ('demo','full')),
  island text not null check (island ~ '^(l1c|i(0[1-9]|[1-4][0-9]|5[0-4]))$'),
  mode text not null check (mode in ('normal','easy','hard','daily','challenge','endless','voyage','rescue')),
  revision text not null check (revision ~ '^skyhold-demo-[0-9]{1,6}$'),
  outcome text not null check (outcome in ('won','lost')),
  wave integer not null check (wave between 1 and 1000000),
  lives integer not null check (lives between 0 and 10000),
  towers jsonb not null check (jsonb_typeof(towers) = 'array' and jsonb_array_length(towers) <= 128),
  first_leak text,
  leaks jsonb not null check (jsonb_typeof(leaks) = 'object'),
  seconds integer not null check (seconds between 0 and 604800),
  device text not null check (device in ('mobile','desktop')),
  received_on date not null default (now() at time zone 'UTC')::date
);
create index battle_events_by_revision on skyhold.battle_events (revision, edition, mode, island);
alter table skyhold.battle_events enable row level security;
revoke all on skyhold.battle_events from public;
grant insert on skyhold.battle_events to skyhold_service;
create policy event_ingest on skyhold.battle_events for insert to skyhold_service with check (true);
grant select (edition, island, mode, revision, outcome, wave, first_leak, leaks, device, received_on)
  on skyhold.battle_events to skyhold_analyst;
create policy event_report on skyhold.battle_events for select to skyhold_analyst using (true);
