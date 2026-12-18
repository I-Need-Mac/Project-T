-- Editorial snapshots only. No Data API grants or changes to published stories.
create schema story_editor;
revoke all on schema story_editor from public, anon, authenticated, service_role;
create table story_editor.editions (
  story_id text not null references public.stories(id),
  source_version integer not null check (source_version > 0),
  locale text not null check (locale in ('ko','ja','en')),
  source_sha256 text not null check (source_sha256 ~ '^[a-f0-9]{64}$'),
  listing jsonb not null,
  preview jsonb not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key (story_id, source_version, locale),
  check ((listing->>'id' = story_id and preview->>'id' = story_id and payload->>'id' = story_id
    and (listing->>'version')::integer = source_version and (preview->>'version')::integer = source_version
    and (payload->>'version')::integer = source_version and preview #> '{book,endings}' = '{}'::jsonb
    and preview - 'book' - 'cues' - 'assets' = listing - 'assets'
    and payload - 'book' - 'cues' - 'assets' = listing - 'assets'
    and jsonb_typeof(payload #> '{book,scenes}') = 'object'
    and jsonb_typeof(payload #> '{book,endings}') = 'object') is true)
);
alter table story_editor.editions enable row level security;
revoke all on story_editor.editions from public, anon, authenticated, service_role;
