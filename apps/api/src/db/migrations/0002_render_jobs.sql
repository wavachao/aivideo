create table if not exists render_jobs (
  id text primary key,
  workspace_id text not null,
  project_id text not null references projects(id),
  revision_id text not null references project_revisions(id),
  composition_id text not null,
  preset jsonb not null,
  engine_version text not null,
  idempotency_key text not null unique check (idempotency_key ~ '^[a-f0-9]{64}$'),
  status text not null default 'queued'
    check (status in ('queued', 'rendering', 'encoding', 'uploading', 'succeeded', 'failed', 'cancelled')),
  cancel_requested boolean not null default false,
  artifact_key text,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists render_jobs_workspace_status_idx
  on render_jobs (workspace_id, status, created_at);

create index if not exists render_jobs_revision_idx
  on render_jobs (revision_id, composition_id);
