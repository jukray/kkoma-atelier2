-- Supabase SQL Editor에 그대로 붙여 넣고 Run 하세요. 여러 번 실행해도 됩니다.
-- 표는 직접 읽을 수 없고, 아이 이름을 아는 경우에만 두 함수로 읽고 씁니다.
create sequence if not exists kk_seq;

create table if not exists kk_items (
  family text not null,
  kind text not null,
  id text not null,
  data jsonb,
  updated_at bigint not null,
  deleted boolean not null default false,
  seq bigint not null default nextval('kk_seq'),
  primary key (family, kind, id)
);
create index if not exists kk_items_seq on kk_items (family, seq);
alter table kk_items enable row level security;
revoke all on kk_items from anon, authenticated;

create or replace function kk_push(p_name text, p_items jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare it jsonb; n int := 0;
begin
  if length(coalesce(p_name, '')) < 1 or length(p_name) > 40 then raise exception 'bad name'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    insert into kk_items (family, kind, id, data, updated_at, deleted)
    values (p_name, it->>'kind', it->>'id', it->'data', (it->>'updated_at')::bigint, coalesce((it->>'deleted')::boolean, false))
    on conflict (family, kind, id) do update
      set data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted, seq = nextval('kk_seq')
      where excluded.updated_at >= kk_items.updated_at;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function kk_pull(p_name text, p_since bigint) returns table (kind text, id text, data jsonb, updated_at bigint, deleted boolean, seq bigint)
language sql security definer set search_path = public as $$
  select i.kind, i.id, i.data, i.updated_at, i.deleted, i.seq from kk_items i
  where i.family = p_name and i.seq > p_since order by i.seq limit 15
$$;

grant execute on function kk_push(text, jsonb), kk_pull(text, bigint) to anon;
