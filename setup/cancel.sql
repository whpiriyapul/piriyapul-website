begin;
create extension if not exists pgcrypto with schema extensions;
alter table pyp.orders add column cancelled_at timestamptz;
create table pyp.admin_guard (
 id int primary key check(id=1), digest text not null,
 failures int not null default 0, blocked_until timestamptz
);
alter table pyp.admin_guard enable row level security;
revoke all on pyp.admin_guard from public,anon,authenticated;
insert into pyp.admin_guard(id,digest) values(1,'ADMIN_DIGEST');

create function public.pyp_cancel(invite text, order_no bigint, admin_password text)
returns text language plpgsql security definer set search_path='' as $$
declare
 guard pyp.admin_guard;
 cancelled pyp.orders;
 line record;
begin
 if encode(sha256(convert_to(coalesce(invite,''),'UTF8')),'hex') <> 'INVITE_HASH'
    or order_no is null or coalesce(octet_length(admin_password),0) not between 1 and 72
 then return 'denied'; end if;
 select * into strict guard from pyp.admin_guard where id=1 for update;
 if guard.blocked_until > clock_timestamp() then return 'locked'; end if;
 if extensions.crypt(admin_password, guard.digest) is distinct from guard.digest then
   if guard.failures>=4 then
     update pyp.admin_guard set failures=0,blocked_until=clock_timestamp()+interval '5 minutes' where id=1;
     return 'locked';
   end if;
   update pyp.admin_guard set failures=failures+1 where id=1;
   return 'denied';
 end if;
 update pyp.admin_guard set failures=0,blocked_until=null where id=1;
 perform 1 from public.pyp_signal where id=1 for update;
 update pyp.orders set cancelled_at=clock_timestamp()
   where seq=order_no and cancelled_at is null returning * into cancelled;
 if not found then return 'missing'; end if;
 for line in select * from jsonb_each(cancelled.items) loop
   update pyp.products set booked=booked-line.value::int where id=line.key and booked>=line.value::int;
   if not found then raise exception 'inventory_mismatch'; end if;
 end loop;
 update public.pyp_signal set version=version+1 where id=1;
 return 'ok';
end $$;
revoke all on function public.pyp_cancel(text,bigint,text) from public,anon,authenticated;
grant execute on function public.pyp_cancel(text,bigint,text) to anon;

create or replace function public.pyp_book(invite text,sales_code text, request_id uuid, cart jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare
 n bigint;
 old_order pyp.orders;
 line record;
begin
 if not (encode(sha256(convert_to(coalesce(invite,''),'UTF8')),'hex')='INVITE_HASH') or sales_code is null or sales_code !~ '^[0-9]{1,10}$' or request_id is null or cart is null or jsonb_typeof(cart)<>'object' or cart='{}'::jsonb or pg_column_size(cart)>4096 then raise exception 'invalid'; end if;
 perform 1 from public.pyp_signal where id=1 for update;
 select coalesce(max(seq),0)+1 into n from pyp.orders;
 select * into old_order from pyp.orders where request=request_id;
 if found then
  if old_order.cancelled_at is not null then raise exception 'cancelled'; end if;
  if old_order.sales<>sales_code or old_order.items<>cart then raise exception 'conflict'; end if;
  return old_order.seq;
 end if;
 for line in select * from jsonb_each(cart) loop
  if jsonb_typeof(line.value)<>'number' or line.value::text !~ '^[1-9][0-9]{0,4}$' then raise exception 'invalid'; end if;
  update pyp.products set booked=booked+line.value::int where id=line.key and booked+line.value::int <= (data->>'stock')::int;
  if not found then raise exception 'stock'; end if;
 end loop;
 insert into pyp.orders(seq,request,sales,items,placed) values(n,request_id,sales_code,cart,clock_timestamp());
 update public.pyp_signal set version=version+1 where id=1;
 return n;
end $$;
create or replace function public.pyp_list(invite text,sales_code text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version',(select version from public.pyp_signal where id=1),'products',(select jsonb_agg(data||jsonb_build_object('booked',booked) order by pos) from pyp.products),
 'orders',coalesce((select jsonb_agg(jsonb_build_object('seq',seq,'sales',sales,'items',items,'placed',placed) order by seq) from pyp.orders where cancelled_at is null),'[]'::jsonb))
 where encode(sha256(convert_to(coalesce(invite,''),'UTF8')),'hex')='INVITE_HASH' and sales_code ~ '^[0-9]{1,10}$'
$$;
revoke all on function public.pyp_book(text,text,uuid,jsonb),public.pyp_list(text,text) from public,anon,authenticated;
grant execute on function public.pyp_book(text,text,uuid,jsonb),public.pyp_list(text,text) to anon;
commit;
select count(*) filter(where cancelled_at is null) as active_orders, count(*) filter(where cancelled_at is not null) as cancelled_orders from pyp.orders;
