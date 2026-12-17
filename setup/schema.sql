begin;
create schema pyp;
revoke all on schema pyp from public,anon,authenticated;
create table pyp.products (pos serial, id text primary key, data jsonb not null, booked integer default 0 check(booked between 0 and (data->>'stock')::int));
insert into pyp.products(id,data) select x->>'id',x from jsonb_array_elements($items$CATALOG$items$) x;
create table pyp.orders (seq bigint primary key, request uuid unique not null, sales text not null, items jsonb not null, placed timestamptz not null);
alter table pyp.orders enable row level security; alter table pyp.products enable row level security; create table public.pyp_signal (id int primary key check(id=1), version bigint not null);
alter table public.pyp_signal enable row level security;
revoke all on public.pyp_signal from public,anon,authenticated;
grant select on public.pyp_signal to anon;
create policy pyp_updates on public.pyp_signal for select to anon using(true);
insert into public.pyp_signal values(1,0);
alter publication supabase_realtime add table public.pyp_signal;
create function public.pyp_book(sales_code text, request_id uuid, cart jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare
 n bigint;
 old_order pyp.orders;
 line record;
begin
 if sales_code is null or sales_code !~ '^[0-9]{1,10}$' or request_id is null or cart is null or jsonb_typeof(cart)<>'object' or cart='{}'::jsonb or pg_column_size(cart)>4096 then raise exception 'invalid'; end if;
 select version+1 into strict n from public.pyp_signal where id=1 for update;
 select * into old_order from pyp.orders where request=request_id;
 if found then
  if old_order.sales<>sales_code or old_order.items<>cart then raise exception 'conflict'; end if;
  return old_order.seq;
 end if;
 for line in select * from jsonb_each(cart) loop
  if jsonb_typeof(line.value)<>'number' or line.value::text !~ '^[1-9][0-9]{0,4}$' then raise exception 'invalid'; end if;
  update pyp.products set booked=booked+line.value::int where id=line.key and booked+line.value::int <= (data->>'stock')::int;
  if not found then raise exception 'stock'; end if;
 end loop;
 insert into pyp.orders values(n,request_id,sales_code,cart,clock_timestamp());
 update public.pyp_signal set version=n where id=1;
 return n;
end $$;
create function public.pyp_list(sales_code text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('products',(select jsonb_agg(data||jsonb_build_object('booked',booked) order by pos) from pyp.products),
 'orders',coalesce((select jsonb_agg(jsonb_build_object('seq',seq,'sales',sales,'items',items,'placed',placed) order by seq) from pyp.orders),'[]'::jsonb))
 where sales_code ~ '^[0-9]{1,10}$'
$$;
revoke all on function public.pyp_book(text,uuid,jsonb),public.pyp_list(text) from public,anon,authenticated;
grant execute on function public.pyp_book(text,uuid,jsonb),public.pyp_list(text) to anon;
commit;
select count(*) as products,sum((data->>'stock')::int) as cases from pyp.products;

