-- ECHO initial PostgreSQL schema (Supabase-compatible).
-- Run this in a fresh database after enabling pgvector.
create extension if not exists vector;

create table if not exists organizations (
  id varchar(36) primary key default gen_random_uuid()::text,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists users (
  id varchar(36) primary key default gen_random_uuid()::text,
  organization_id varchar(36) references organizations(id) on delete cascade,
  email text not null unique,
  display_name text,
  role text not null default 'member',
  created_at timestamptz not null default now()
);

create table if not exists connectors (
  id varchar(36) primary key default gen_random_uuid()::text,
  organization_id varchar(36) references organizations(id) on delete cascade,
  provider text not null,
  external_account_id text,
  status text not null default 'pending',
  scopes jsonb not null default '{}'::jsonb,
  cursor text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists documents (
  id varchar(36) primary key default gen_random_uuid()::text,
  organization_id varchar(36) references organizations(id) on delete cascade,
  source_type text not null default 'upload',
  source_id text,
  filename text not null,
  mime_type text,
  storage_path text,
  sha256 char(64),
  status text not null default 'queued',
  extracted_text text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists documents_sha256_idx on documents(sha256);

create table if not exists chunks (
  id varchar(36) primary key default gen_random_uuid()::text,
  document_id varchar(36) not null references documents(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  embedding vector(1536),
  page_number integer,
  created_at timestamptz not null default now(),
  unique(document_id, chunk_index)
);
create index if not exists chunks_document_id_idx on chunks(document_id);

create table if not exists meetings (
  id varchar(36) primary key default gen_random_uuid()::text,
  organization_id varchar(36) references organizations(id) on delete cascade,
  title text not null default 'Untitled meeting',
  source text not null default 'desktop',
  status text not null default 'recording',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  transcript_text text not null default '',
  summary text
);

create table if not exists knowledge_units (
  id varchar(36) primary key default gen_random_uuid()::text,
  organization_id varchar(36) references organizations(id) on delete cascade,
  unit_type text not null check (unit_type in ('fact','decision','event','issue','solution','action','update','assumption')),
  title text,
  content text not null,
  entities jsonb not null default '{}'::jsonb,
  assumptions jsonb not null default '{}'::jsonb,
  status text not null default 'active',
  valid_from timestamptz,
  valid_to timestamptz,
  source_document_id varchar(36) references documents(id) on delete set null,
  source_meeting_id varchar(36) references meetings(id) on delete set null,
  source_excerpt text,
  confidence double precision,
  embedding vector(1536),
  created_at timestamptz not null default now()
);
create index if not exists knowledge_units_org_type_idx on knowledge_units(organization_id, unit_type);

create table if not exists decisions (
  id varchar(36) primary key default gen_random_uuid()::text,
  knowledge_unit_id varchar(36) not null unique references knowledge_units(id) on delete cascade,
  decision_text text not null,
  rationale jsonb not null default '[]'::jsonb,
  alternatives jsonb not null default '[]'::jsonb,
  assumptions jsonb not null default '[]'::jsonb,
  owner_name text,
  status text not null default 'active',
  decided_at timestamptz
);

create table if not exists relationships (
  id varchar(36) primary key default gen_random_uuid()::text,
  from_unit_id varchar(36) not null references knowledge_units(id) on delete cascade,
  to_unit_id varchar(36) not null references knowledge_units(id) on delete cascade,
  relation_type text not null check (relation_type in ('related_to','supersedes','contradicts','extends','duplicates','caused_by','solves','mentions')),
  explanation text,
  created_at timestamptz not null default now(),
  unique(from_unit_id, to_unit_id, relation_type)
);

create table if not exists transcript_segments (
  id varchar(36) primary key default gen_random_uuid()::text,
  meeting_id varchar(36) not null references meetings(id) on delete cascade,
  text text not null,
  start_seconds double precision,
  duration_seconds double precision,
  speaker text,
  is_final boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists transcript_segments_meeting_idx on transcript_segments(meeting_id, start_seconds);

create table if not exists action_items (
  id varchar(36) primary key default gen_random_uuid()::text,
  meeting_id varchar(36) references meetings(id) on delete set null,
  knowledge_unit_id varchar(36) references knowledge_units(id) on delete set null,
  description text not null,
  owner_name text,
  due_at timestamptz,
  status text not null default 'open'
);

create table if not exists suggestions (
  id varchar(36) primary key default gen_random_uuid()::text,
  organization_id varchar(36) references organizations(id) on delete cascade,
  trigger_type text not null,
  title text not null,
  explanation text not null,
  evidence jsonb not null default '[]'::jsonb,
  confidence double precision,
  feedback text,
  created_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id varchar(36) primary key default gen_random_uuid()::text,
  user_id varchar(36) references users(id) on delete set null,
  organization_id varchar(36) references organizations(id) on delete cascade,
  action text not null,
  resource_type text,
  resource_id varchar(36),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
