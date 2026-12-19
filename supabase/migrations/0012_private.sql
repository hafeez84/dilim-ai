-- 0012_private: move blocked_between out of the API-exposed public schema (D93). The function
-- tells the caller whether they blocked a user or were blocked by them; the posts/comments RLS
-- policies call it, so authenticated must be able to execute it, but it must not be callable as an
-- RPC (a blocked person could learn they are blocked, which board 97 forbids). The API serves only
-- public and graphql_public (config.toml), so a private schema is invisible to it. The policies
-- reference the function by OID, not by name, so they keep working after the move.

create schema private;

revoke all on schema private from public;
revoke all on schema private from anon;
grant usage on schema private to authenticated;
grant usage on schema private to service_role;

alter function public.blocked_between(uuid) set schema private;
