begin;
alter table pyp.products add column active boolean not null default true;
create function pyp.enforce_active() returns trigger language plpgsql set search_path='' as $$
begin
 if new.booked>old.booked and not old.active then raise exception 'inactive'; end if;
 return new;
end $$;
create trigger enforce_active before update of booked on pyp.products for each row execute function pyp.enforce_active();
create or replace function public.pyp_list(invite text,sales_code text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version',(select version from public.pyp_signal where id=1),'products',(select jsonb_agg(data||jsonb_build_object('booked',booked,'active',active) order by pos) from pyp.products),
 'orders',coalesce((select jsonb_agg(jsonb_build_object('seq',seq,'sales',sales,'items',items,'placed',placed,'note',note,'line_notes',line_notes) order by seq) from pyp.orders where cancelled_at is null),'[]'::jsonb))
 where encode(sha256(convert_to(coalesce(invite,''),'UTF8')),'hex')='INVITE_HASH' and sales_code ~ '^[0-9]{1,10}$'
$$;

create function public.pyp_set_active(invite text, product_id text, enabled boolean, admin_password text)
returns text language plpgsql security definer set search_path='' as $$
declare guard pyp.admin_guard;
begin
 if public.pyp_list(invite,'0') is null or enabled is null or coalesce(octet_length(admin_password),0) not between 1 and 72 then return 'denied'; end if;
 select * into strict guard from pyp.admin_guard where id=1 for update;
 if guard.blocked_until > clock_timestamp() then return 'locked'; end if;
 if extensions.crypt(admin_password,guard.digest) is distinct from guard.digest then
  if guard.failures>=4 then
   update pyp.admin_guard set failures=0,blocked_until=clock_timestamp()+interval '5 minutes' where id=1;
   return 'locked';
  end if;
  update pyp.admin_guard set failures=failures+1 where id=1;
  return 'denied';
 end if;
 update pyp.admin_guard set failures=0,blocked_until=null where id=1;
 perform 1 from public.pyp_signal where id=1 for update;
 update pyp.products set active=enabled where id=product_id;
 if not found then return 'missing'; end if;
 update public.pyp_signal set version=version+1 where id=1;
 return 'ok';
end $$;
revoke all on function public.pyp_set_active(text,text,boolean,text) from public,anon,authenticated;
grant execute on function public.pyp_set_active(text,text,boolean,text) to anon;
commit;
notify pgrst,'reload schema';
