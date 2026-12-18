-- Redeem only via the test Edge Function. No purchase rows are created.
create table public.story_test_access (
  code_hash text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
alter table public.story_test_access enable row level security;
revoke all on public.story_test_access from public, anon, authenticated, service_role;
grant select on public.story_test_access to service_role;
create policy test_server_only on public.story_test_access for select to service_role using (true);
