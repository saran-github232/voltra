-- Gen3 PostgreSQL 17. No user records, membership or products are seeded here.
create schema if not exists vault;
revoke all on schema vault from public, anon, authenticated;
create table vault.admins (user_id text primary key);
create table vault.version (singleton boolean primary key default true check(singleton), revision integer not null default 0);
insert into vault.version default values;
create table vault.categories (
 id text primary key default gen_random_uuid()::text check(id ~ '^[a-zA-Z0-9_-]{1,36}$'),
 name text not null, grouping text not null, course boolean not null,
 seq bigint generated always as identity
);
create unique index category_name on vault.categories(lower(name));
create table vault.products (
 id text primary key default gen_random_uuid()::text check(id ~ '^[a-zA-Z0-9_-]{1,36}$'),
 category text not null references vault.categories(id),
 name text not null, description text not null, format text not null,
 price integer not null check(price between 0 and 1000000),
 status text not null check(status in ('active','paused','soon')),
 photos jsonb not null, lessons jsonb not null, drive text not null default '',
 seq bigint generated always as identity
);
create table vault.rules (
 id text primary key default gen_random_uuid()::text,
 name text not null, code text not null check(code ~ '^[A-Z0-9_-]{0,32}$'),
 enabled boolean not null, percent integer not null check(percent between 1 and 100),
 min_items integer not null check(min_items between 1 and 100),
 min_spend integer not null check(min_spend between 0 and 100000000),
 targets text[] not null, seq bigint generated always as identity
);
create unique index coupon_code on vault.rules(code) where code <> '';
revoke all on all tables in schema vault from public, anon, authenticated;
alter table vault.admins enable row level security;
alter table vault.version enable row level security;
alter table vault.categories enable row level security;
alter table vault.products enable row level security;
alter table vault.rules enable row level security;

-- Only safe checkout snapshots can be read, never changed through the table API.
create table public.store_orders (
 id uuid primary key default gen_random_uuid(),
 owner_id text not null, request_id uuid not null,
 items jsonb not null, quote jsonb not null,
 status text not null default 'pending' check(status='pending'),
 created_at timestamptz not null default now(),
 unique(owner_id,request_id)
);
alter table public.store_orders enable row level security;
revoke all on public.store_orders from public, anon, authenticated;
grant select(id,items,quote,status,created_at) on public.store_orders to authenticated;
create policy read_own_orders on public.store_orders for select to authenticated
 using (owner_id=(select auth.uid()) and (select auth.jwt()->>'email_verified')='true');

create function vault.actor(require_admin boolean) returns text
language plpgsql stable set search_path='' as $$
declare actor_id text := auth.uid();
begin
 if nullif(actor_id,'') is null or (auth.jwt()->>'email_verified') is distinct from 'true'
   or (require_admin and not exists(select 1 from vault.admins where user_id=actor_id))
 then raise insufficient_privilege using message='Access denied'; end if;
 return actor_id;
end $$;

create function vault.inventory(managing boolean) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object(
 'revision',(select revision from vault.version),
 'categories',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'group',grouping,'course',course) order by seq desc)
     from vault.categories),'[]'::jsonb),
 'products',coalesce((select jsonb_agg(jsonb_build_object('id',id,'category',category,'name',name,
     'description',description,'price',price,'format',format,'status',status,'photos',photos) ||
     case when managing then jsonb_build_object('lessons',lessons,'drive',drive)
          else jsonb_build_object('outline',jsonb_path_query_array(lessons,'$[*].title')) end order by seq desc)
     from vault.products where managing or status<>'paused'),'[]'::jsonb),
 case when managing then 'rules' else 'offers' end,
 coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'enabled',enabled,'code',code,
     'percent',percent,'minItems',min_items,'minSpend',min_spend,'targets',targets) order by seq desc)
     from vault.rules where managing or (enabled and code='')),'[]'::jsonb))
$$;
create function public.store_catalog() returns jsonb
language sql stable security definer set search_path='' as $$ select vault.inventory(false) $$;
create function public.store_manage() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform vault.actor(true);
 return vault.inventory(true);
end $$;

create function vault.clean(v jsonb, lim integer) returns text
language plpgsql immutable set search_path='' as $$
declare t text := btrim(v#>>'{}');
begin
 if jsonb_typeof(v) is distinct from 'string' or length(t) not between 1 and lim
    or t ~* '(drive|docs)(\.usercontent)?\.google\.com|drive\.googleusercontent\.com'
 then raise exception 'Invalid text or misplaced delivery link'; end if;
 return t;
end $$;

create function public.store_edit(payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare
 current_revision integer;
 area text:=payload->>'area';
 v jsonb:=payload->'value';
 target text:=coalesce(payload->>'id',gen_random_uuid()::text);
 removing boolean:=coalesce(payload->'remove','false'::jsonb)='true'::jsonb;
 found_id boolean;
 title text;
 picture text;
 lesson jsonb;
 lesson_list jsonb:='[]';
 links text[];
begin
 perform vault.actor(true);
 select revision into current_revision from vault.version for update;
 if payload->'revision' is distinct from to_jsonb(current_revision) then raise exception 'Refresh the catalog'; end if;
 if area='categories' then select exists(select 1 from vault.categories where id=target) into found_id;
 elsif area='products' then select exists(select 1 from vault.products where id=target) into found_id;
 elsif area='rules' then select exists(select 1 from vault.rules where id=target) into found_id;
 else raise exception 'Invalid area'; end if;
 if found_id is distinct from (payload ? 'id') or (removing and not found_id) then raise exception 'Record missing'; end if;
 if removing then
  if area='categories' then delete from vault.categories where id=target;
  elsif area='products' then
   if exists(select 1 from vault.rules where target=any(targets)) then raise exception 'Product is targeted by an offer'; end if;
   delete from vault.products where id=target;
  else delete from vault.rules where id=target; end if;
 else
  title:=vault.clean(v->'name',120);
  if area='categories' then
   insert into vault.categories(id,name,grouping,course) values(target,title,vault.clean(v->'group',50),(v->>'course')::boolean)
    on conflict(id) do update set name=excluded.name,grouping=excluded.grouping,course=excluded.course;
  elsif area='products' then
   if jsonb_array_length(v->'photos')>5 or jsonb_array_length(v->'lessons')>80
     or coalesce(v->>'drive','') !~ '^(https://drive\.google\.com/[A-Za-z0-9_/?=&#.%-]+)?$'
     or length(v->>'drive')>1500 then raise exception 'Invalid media'; end if;
   for picture in select jsonb_array_elements_text(v->'photos') loop
    if picture is null or length(picture)>666700 or picture !~ '^data:image/(png;base64,iVBORw0KGgo|jpeg;base64,/9j/)[A-Za-z0-9+/]+={0,2}$'
       or octet_length(decode(split_part(picture,',',2),'base64'))>500000 then raise exception 'Invalid photo'; end if;
   end loop;
   for lesson in select jsonb_array_elements(v->'lessons') loop
    lesson_list:=lesson_list||jsonb_build_array(jsonb_build_object('title',vault.clean(lesson->'title',120),'content',vault.clean(lesson->'content',12000)));
   end loop;
   insert into vault.products(id,category,name,description,format,price,status,photos,lessons,drive)
    values(target,v->>'category',title,vault.clean(v->'description',5000),vault.clean(v->'format',120),
      (v->>'price')::integer,v->>'status',v->'photos',lesson_list,coalesce(v->>'drive',''))
    on conflict(id) do update set category=excluded.category,name=excluded.name,description=excluded.description,
      format=excluded.format,price=excluded.price,status=excluded.status,photos=excluded.photos,lessons=excluded.lessons,drive=excluded.drive;
  else
   links:=array(select jsonb_array_elements_text(v->'targets'));
   if jsonb_typeof(v->'targets') is distinct from 'array' or cardinality(links)<>(select count(*) from vault.products where id=any(links))
   then raise exception 'Invalid targets'; end if;
   insert into vault.rules(id,name,code,enabled,percent,min_items,min_spend,targets)
    values(target,title,upper(btrim(v->>'code')),(v->>'enabled')::boolean,(v->>'percent')::integer,
     (v->>'minItems')::integer,(v->>'minSpend')::integer,links)
    on conflict(id) do update set name=excluded.name,code=excluded.code,enabled=excluded.enabled,percent=excluded.percent,
     min_items=excluded.min_items,min_spend=excluded.min_spend,targets=excluded.targets;
  end if;
 end if;
 update vault.version set revision=revision+1;
 return vault.inventory(true);
end $$;
revoke all on all functions in schema vault from public, anon, authenticated;
revoke all on function public.store_catalog(),public.store_manage(),public.store_edit(jsonb) from public, anon, authenticated;
grant execute on function public.store_catalog() to anon, authenticated;
grant execute on function public.store_manage(),public.store_edit(jsonb) to authenticated;
