create table if not exists projects (
  id text primary key,
  workspace_id text not null,
  title text not null,
  current_revision integer not null check (current_revision >= 0),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists project_revisions (
  id text primary key,
  project_id text not null references projects(id),
  workspace_id text not null,
  revision integer not null check (revision >= 0),
  content_hash text not null check (content_hash ~ '^[a-f0-9]{64}$'),
  snapshot jsonb not null,
  source text not null,
  created_at timestamptz not null default now(),
  unique (project_id, revision)
);

create index if not exists projects_workspace_active_idx
  on projects (workspace_id, id)
  where deleted_at is null;

create or replace function reject_project_revision_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'project revision rows are immutable';
end;
$$;

drop trigger if exists project_revisions_immutable on project_revisions;
create trigger project_revisions_immutable
before update or delete on project_revisions
for each row execute function reject_project_revision_mutation();
