-- 서버 동기화를 붙일 때의 초안 (PostgreSQL / Supabase). 현재 앱은 사용하지 않습니다.
-- 계정은 보호자만 만들며, 아이는 별명만 둡니다.

create table children (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references auth.users on delete cascade,
  nickname text not null default '',
  consented_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table artworks (
  id text primary key,
  child_id uuid not null references children on delete cascade,
  name text not null default '',
  schema_version int not null default 1,
  source_mode text not null check (source_mode in ('trace', 'free', 'color')),
  template_id text,
  line_ops jsonb not null default '[]',
  paint_ops jsonb not null default '[]',
  regions jsonb not null default '[]',
  used_colors text[] not null default '{}',
  image_path text,            -- storage: artworks/{child_id}/{id}.png
  status text not null default 'draft' check (status in ('draft', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table pets (
  id text primary key,
  child_id uuid not null references children on delete cascade,
  artwork_id text not null references artworks,
  name text not null,
  sprite_path text not null,
  face jsonb not null,
  stats jsonb not null,
  care jsonb not null,
  born_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

alter table children enable row level security;
alter table artworks enable row level security;
alter table pets enable row level security;

create policy own_children on children for all
  using (guardian_id = auth.uid()) with check (guardian_id = auth.uid());
create policy own_artworks on artworks for all
  using (child_id in (select id from children where guardian_id = auth.uid()))
  with check (child_id in (select id from children where guardian_id = auth.uid()));
create policy own_pets on pets for all
  using (child_id in (select id from children where guardian_id = auth.uid()))
  with check (child_id in (select id from children where guardian_id = auth.uid()));

insert into storage.buckets (id, name, public) values ('artworks', 'artworks', false);
create policy own_files on storage.objects for all
  using (bucket_id = 'artworks' and (storage.foldername(name))[1] in (select id::text from children where guardian_id = auth.uid()))
  with check (bucket_id = 'artworks' and (storage.foldername(name))[1] in (select id::text from children where guardian_id = auth.uid()));
