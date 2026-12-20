-- The model of each AI route, changed in the Table Editor without a deploy (decisions.md D120).
-- The server reads a route's row on every model call (_shared/claude.ts) and, unless AI_TIER is
-- `paid`, ignores an id that does not end in `:free`. Server only: row-level security without a
-- policy, and no privilege for the app's roles.
create table public.ai_models (
  route text primary key check (route in ('plate', 'text', 'label', 'chat', 'menu', 'review')),
  model text not null check (length(trim(model)) > 0),
  updated_at timestamptz not null default now()
);

alter table public.ai_models enable row level security; -- no policy: server only
revoke all on public.ai_models from anon, authenticated;

insert into public.ai_models (route, model) values
  ('plate', 'nvidia/nemotron-3.5-super-vl:free'),
  ('text', 'nvidia/nemotron-3.5-super-vl:free'),
  ('label', 'nvidia/nemotron-3.5-super-vl:free'),
  ('chat', 'nvidia/nemotron-3.5-super-vl:free'),
  ('menu', 'nvidia/nemotron-3.5-super-vl:free'),
  ('review', 'nvidia/nemotron-3.5-super-vl:free');
