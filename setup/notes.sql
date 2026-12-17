begin;
alter table pyp.orders
 add column note text not null default '',
 add column line_notes jsonb not null default '{}'::jsonb;
create function public.pyp_book_notes(invite text,sales_code text, request_id uuid, cart jsonb,order_note text,item_notes jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare
 n bigint;
 old_order pyp.orders;
 line record;
begin
 if not (encode(sha256(convert_to(coalesce(invite,''),'UTF8')),'hex')='INVITE_HASH') or sales_code is null or sales_code !~ '^[0-9]{1,10}$' or request_id is null or cart is null or jsonb_typeof(cart)<>'object' or cart='{}'::jsonb or pg_column_size(cart)>4096 then raise exception 'invalid'; end if;
 if order_note is null or length(order_note)>500 or item_notes is null or jsonb_typeof(item_notes)<>'object' then raise exception 'invalid_notes'; end if;
 if exists(select 1 from jsonb_each(item_notes) t where not(cart ? t.key) or jsonb_typeof(t.value)<>'string' or length(t.value#>>'{}')>200) then raise exception 'invalid_notes'; end if;
 perform 1 from public.pyp_signal where id=1 for update;
 select coalesce(max(seq),0)+1 into n from pyp.orders;
 select * into old_order from pyp.orders where request=request_id;
 if found then
  if old_order.cancelled_at is not null then raise exception 'cancelled'; end if;
  if old_order.sales<>sales_code or old_order.items<>cart or old_order.note<>order_note or old_order.line_notes<>item_notes then raise exception 'conflict'; end if;
  return old_order.seq;
 end if;
 for line in select * from jsonb_each(cart) loop
  if jsonb_typeof(line.value)<>'number' or line.value::text !~ '^[1-9][0-9]{0,4}$' then raise exception 'invalid'; end if;
  update pyp.products set booked=booked+line.value::int where id=line.key and booked+line.value::int <= (data->>'stock')::int;
  if not found then raise exception 'stock'; end if;
 end loop;
 insert into pyp.orders(seq,request,sales,items,placed,note,line_notes) values(n,request_id,sales_code,cart,clock_timestamp(),order_note,item_notes);
 update public.pyp_signal set version=version+1 where id=1;
 return n;
end $$;
create or replace function public.pyp_list(invite text,sales_code text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version',(select version from public.pyp_signal where id=1),'products',(select jsonb_agg(data||jsonb_build_object('booked',booked) order by pos) from pyp.products),
 'orders',coalesce((select jsonb_agg(jsonb_build_object('seq',seq,'sales',sales,'items',items,'placed',placed,'note',note,'line_notes',line_notes) order by seq) from pyp.orders where cancelled_at is null),'[]'::jsonb))
 where encode(sha256(convert_to(coalesce(invite,''),'UTF8')),'hex')='INVITE_HASH' and sales_code ~ '^[0-9]{1,10}$'
$$;

revoke all on function public.pyp_book_notes(text,text,uuid,jsonb,text,jsonb) from public,anon,authenticated;
grant execute on function public.pyp_book_notes(text,text,uuid,jsonb,text,jsonb) to anon;
commit;
notify pgrst, 'reload schema';
select count(*) as preserved_orders from pyp.orders;
