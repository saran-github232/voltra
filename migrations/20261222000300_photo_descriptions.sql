-- Keep existing product IDs and RPC grants. Old images start with empty descriptions.
alter table vault.products add column photo_alts jsonb not null default '[]';
update vault.products p set photo_alts=(select jsonb_agg(''::text) from jsonb_array_elements(p.photos))
 where jsonb_array_length(p.photos)>0;
alter table vault.products add constraint photo_descriptions_match check (
 jsonb_typeof(photo_alts)='array' and jsonb_array_length(photo_alts)=jsonb_array_length(photos));
create or replace function vault.inventory(managing boolean) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object(
 'revision',(select revision from vault.version),
 'categories',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'group',grouping,'course',course) order by seq desc)
     from vault.categories),'[]'::jsonb),
 'products',coalesce((select jsonb_agg(jsonb_build_object('id',id,'category',category,'name',name,
     'description',description,'price',price,'format',format,'status',status,'photos',photos,'photoAlts',photo_alts) ||
     case when managing then jsonb_build_object('lessons',lessons,'drive',drive)
          else jsonb_build_object('outline',jsonb_path_query_array(lessons,'$[*].title')) end order by seq desc)
     from vault.products where managing or status<>'paused'),'[]'::jsonb),
 case when managing then 'rules' else 'offers' end,
 coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'enabled',enabled,'code',code,
     'percent',percent,'minItems',min_items,'minSpend',min_spend,'targets',targets) order by seq desc)
     from vault.rules where managing or (enabled and code='')),'[]'::jsonb))
$$;

create or replace function public.store_edit(payload jsonb) returns jsonb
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
 caption jsonb;
 captions jsonb:='[]';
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
   if jsonb_typeof(v->'photos') is distinct from 'array' or jsonb_typeof(v->'lessons') is distinct from 'array'
     then raise exception 'Invalid media'; end if;
   if v ? 'photoAlts' then
    if jsonb_typeof(v->'photoAlts') is distinct from 'array' or jsonb_array_length(v->'photoAlts')<>jsonb_array_length(v->'photos')
     then raise exception 'Invalid photo descriptions'; end if;
    for caption in select jsonb_array_elements(v->'photoAlts') loop
     if caption='""'::jsonb then captions:=captions||jsonb_build_array('');
     else captions:=captions||jsonb_build_array(vault.clean(caption,200)); end if;
    end loop;
   else
    select coalesce(jsonb_agg(''::text),'[]') into captions from jsonb_array_elements(v->'photos');
   end if;
   for picture in select jsonb_array_elements_text(v->'photos') loop
    if picture is null or length(picture)>666700 or picture !~ '^data:image/(png;base64,iVBORw0KGgo|jpeg;base64,/9j/)[A-Za-z0-9+/]+={0,2}$'
       or octet_length(decode(split_part(picture,',',2),'base64'))>500000 then raise exception 'Invalid photo'; end if;
   end loop;
   for lesson in select jsonb_array_elements(v->'lessons') loop
    lesson_list:=lesson_list||jsonb_build_array(jsonb_build_object('title',vault.clean(lesson->'title',120),'content',vault.clean(lesson->'content',12000)));
   end loop;
   insert into vault.products(id,category,name,description,format,price,status,photos,lessons,drive,photo_alts)
    values(target,v->>'category',title,vault.clean(v->'description',5000),vault.clean(v->'format',120),
      (v->>'price')::integer,v->>'status',v->'photos',lesson_list,coalesce(v->>'drive',''),captions)
    on conflict(id) do update set category=excluded.category,name=excluded.name,description=excluded.description,
      format=excluded.format,price=excluded.price,status=excluded.status,photos=excluded.photos,photo_alts=excluded.photo_alts,lessons=excluded.lessons,drive=excluded.drive;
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
