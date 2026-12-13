-- Immutable names give social crawlers distinct URLs. All variants resolve
-- to the same verified snapshot and the same attempt and win counts.
create table skyhold.invite_names (
  code text primary key check (code ~ '^[a-zA-Z0-9_-]{16}$'),
  invite text not null references skyhold.invites(code) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 20),
  unique (invite, display_name)
);
alter table skyhold.invite_names enable row level security;
create policy names_server on skyhold.invite_names to skyhold_service using (true) with check (true);
grant select, insert on skyhold.invite_names to skyhold_service;
