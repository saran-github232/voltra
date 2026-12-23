create or replace function public.store_manage() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare recent jsonb;
begin
 perform vault.actor(true);
 select coalesce(jsonb_agg(jsonb_build_object(
   'id',id,'status',status,'createdAt',created_at,'items',items,
   'subtotal',quote->'subtotal','savings',quote->'savings','total',quote->'total'
 ) order by created_at desc,id desc),'[]'::jsonb) into recent
 from (select id,status,created_at,items,quote from public.store_orders
       order by created_at desc,id desc limit 100) as latest;
 return vault.inventory(true) || jsonb_build_object('orders',recent);
end $$;

-- Retain the validated single-record editor as a private implementation.
alter function public.store_edit(jsonb) set schema vault;
revoke all on function vault.store_edit(jsonb) from public,anon,authenticated;
create function public.store_edit(payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare change jsonb; rev integer;
begin
 perform vault.actor(true);
 if payload->>'area' is distinct from 'pricing' then return vault.store_edit(payload); end if;
 select revision into rev from vault.version for update;
 if payload->'revision' is distinct from to_jsonb(rev) then raise exception 'Refresh the catalog'; end if;
 if jsonb_typeof(payload->'changes') is distinct from 'array' or jsonb_array_length(payload->'changes') not between 1 and 30 then raise exception 'Invalid changes'; end if;
 for change in select value from jsonb_array_elements(payload->'changes') loop
  if jsonb_typeof(change->'price') is distinct from 'number' or (change->>'price') !~ '^[0-9]{1,7}$' then raise exception 'Invalid price'; end if;
  update vault.products set price=(change->>'price')::integer,status=change->>'status' where id=change->>'id';
  if not found then raise exception 'Product missing'; end if;
 end loop;
 update vault.version set revision=revision+1;
 return vault.inventory(true);
end $$;
revoke all on function public.store_edit(jsonb) from public,anon,authenticated;
grant execute on function public.store_edit(jsonb) to authenticated;
