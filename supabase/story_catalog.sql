create table public.authors (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  display_name text not null check (length(btrim(display_name)) between 1 and 80),
  bio text not null default ''
);
create index authors_name_idx on public.authors (display_name);
create table public.stories (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{1,96}$'),
  author_id uuid references public.authors(id),
  version integer not null check (version > 0),
  listing jsonb not null,
  preview jsonb not null,
  published boolean not null default false,
  unique (id, version),
  check ((listing->>'id' = id and (listing->>'version')::integer = version
    and preview - 'book' - 'cues' - 'assets' = listing - 'assets'
    and preview #> '{book,endings}' = '{}'::jsonb) is true)
);
create index stories_author_idx on public.stories(author_id);
create unique index stories_sku_idx on public.stories ((listing #>> '{store,sku}'));
create table public.story_packs (
  id text primary key,
  version integer not null,
  payload jsonb not null,
  foreign key (id, version) references public.stories(id, version) deferrable initially deferred,
  check ((payload->>'id' = id and (payload->>'version')::integer = version) is true)
);
alter table public.authors enable row level security;
alter table public.stories enable row level security;
alter table public.story_packs enable row level security;
revoke all on public.authors, public.stories, public.story_packs from public, anon, authenticated, service_role;
grant select on public.authors, public.stories to anon, authenticated;
grant select on public.stories, public.story_packs to service_role;
create policy published_stories on public.stories for select to anon, authenticated using (published);
create policy credited_authors on public.authors for select to anon, authenticated
  using (exists (select 1 from public.stories s where s.author_id = authors.id and s.published));
create policy server_download_only on public.story_packs for select to service_role using (true);
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
