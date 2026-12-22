-- All monetary calculations are server-side, in integer paise.
create function public.store_quote(payload jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 ids text[];
 coupon text:=upper(btrim(coalesce(payload->>'code','')));
 subtotal bigint;
 matched integer;
 winner text:='';
 savings bigint:=0;
 accepted boolean:=false;
 manual boolean:=false;
 r record;
begin
 if jsonb_typeof(payload->'ids') is distinct from 'array' or jsonb_array_length(payload->'ids') not between 1 and 100
   or length(coupon)>32 or payload->'revision' is distinct from (select to_jsonb(revision) from vault.version)
 then raise exception 'Invalid or outdated cart'; end if;
 ids:=array(select jsonb_array_elements_text(payload->'ids'));
 select count(*),sum(price::bigint*100) into matched,subtotal from vault.products where id=any(ids) and status='active';
 if matched<>cardinality(ids) then raise exception 'Unavailable or duplicate product'; end if;
 for r in
  select d.code,d.name,d.percent,sum(p.price::bigint)*d.percent as discount
  from vault.rules d join vault.products p on (cardinality(d.targets)=0 or p.id=any(d.targets))
  where d.enabled and d.code in ('',coupon) and p.id=any(ids) and p.status='active' and p.price>0
  group by d.id
  having count(*)>=d.min_items and sum(p.price)>=d.min_spend
  order by discount desc,(d.code='') desc,d.seq desc
 loop
  if r.code<>'' then accepted:=true; end if;
  if r.discount>savings then
   manual:=r.code<>'';
   savings:=r.discount;
   winner:=coalesce(nullif(r.code,''),r.name)||' ('||r.percent||'%)';
  end if;
 end loop;
 return jsonb_build_object('subtotal',subtotal,'savings',savings,'total',subtotal-savings,'offer',winner,
  'note',case when coupon='' then '' when not accepted then 'Code invalid or ineligible.'
   when manual then 'Coupon applied.' else 'Automatic offer saves as much or more.' end);
end $$;

-- Serialize edits against snapshot creation. Never accept an owner, payment flag or item prices.
create function public.store_order(payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare
 buyer text:=vault.actor(false);
 attempt uuid:=(payload->>'key')::uuid;
 priced jsonb;
 lines jsonb;
 saved public.store_orders%rowtype;
begin
 if attempt is null then raise exception 'Missing checkout key'; end if;
 -- Bound preview storage even when a buyer submits many unique keys in parallel.
 perform revision from vault.version for update;
 if not exists(select 1 from public.store_orders where owner_id=buyer and request_id=attempt)
    and (select count(*) from public.store_orders where owner_id=buyer)>=100
 then raise exception 'Preview pending order limit reached'; end if;
 priced:=public.store_quote(payload);
 if payload->'total' is distinct from priced->'total' then raise exception 'Total changed'; end if;
 select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'price',p.price) order by a.ord)
 into lines from jsonb_array_elements_text(payload->'ids') with ordinality a(product_id,ord)
 join vault.products p on p.id=a.product_id;
 insert into public.store_orders(owner_id,request_id,items,quote)
 values(buyer,attempt,lines,priced) on conflict(owner_id,request_id) do nothing;
 select * into strict saved from public.store_orders where owner_id=buyer and request_id=attempt;
 if saved.items<>lines or saved.quote<>priced then raise exception 'Request key reused'; end if;
 return jsonb_build_object('id',saved.id,'quote',saved.quote,'status',saved.status);
end $$;
revoke all on function public.store_quote(jsonb),public.store_order(jsonb) from public, anon, authenticated;
grant execute on function public.store_quote(jsonb) to anon, authenticated;
grant execute on function public.store_order(jsonb) to authenticated;
