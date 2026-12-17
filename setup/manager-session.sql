begin;
create table pyp.manager_sessions(token_hash text primary key, expires timestamptz not null);
alter table pyp.manager_sessions enable row level security;
revoke all on pyp.manager_sessions from public,anon,authenticated;
create function public.pyp_manager_login(invite text, admin_password text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare guard pyp.admin_guard; token text;
begin
 if public.pyp_list(invite,'0') is null or coalesce(octet_length(admin_password),0) not between 1 and 72 then return jsonb_build_object('status','denied'); end if;
 select * into strict guard from pyp.admin_guard where id=1 for update;
 if guard.blocked_until > clock_timestamp() then return jsonb_build_object('status','locked'); end if;
 if extensions.crypt(admin_password,guard.digest) is distinct from guard.digest then
  if guard.failures>=4 then
   update pyp.admin_guard set failures=0,blocked_until=clock_timestamp()+interval '5 minutes' where id=1;
   return jsonb_build_object('status','locked');
  end if;
  update pyp.admin_guard set failures=failures+1 where id=1;
  return jsonb_build_object('status','denied');
 end if;
 update pyp.admin_guard set failures=0,blocked_until=null where id=1;
 delete from pyp.manager_sessions where expires <= clock_timestamp();
 token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into pyp.manager_sessions values(encode(sha256(convert_to(token,'UTF8')),'hex'),clock_timestamp()+interval '30 minutes');
 return jsonb_build_object('status','ok','token',token,'expires',clock_timestamp()+interval '30 minutes');
end $$;
create function public.pyp_manager_active(invite text, product_id text, enabled boolean, manager_token text)
returns text language plpgsql security definer set search_path='' as $$
begin
 if public.pyp_list(invite,'0') is null or enabled is null or not exists(select 1 from pyp.manager_sessions where token_hash=encode(sha256(convert_to(coalesce(manager_token,''),'UTF8')),'hex') and expires>clock_timestamp()) then return 'expired'; end if;
 perform 1 from public.pyp_signal where id=1 for update;
 update pyp.products set active=enabled where id=product_id;
 if not found then return 'missing'; end if;
 update public.pyp_signal set version=version+1 where id=1;
 return 'ok';
end $$;
create function public.pyp_manager_logout(manager_token text)
returns void language sql security definer set search_path='' as $$
 delete from pyp.manager_sessions where token_hash=encode(sha256(convert_to(coalesce(manager_token,''),'UTF8')),'hex')
$$;
revoke all on function public.pyp_manager_login(text,text),public.pyp_manager_active(text,text,boolean,text),public.pyp_manager_logout(text),public.pyp_set_active(text,text,boolean,text) from public,anon,authenticated;
grant execute on function public.pyp_manager_login(text,text),public.pyp_manager_active(text,text,boolean,text),public.pyp_manager_logout(text) to anon;
commit;
notify pgrst,'reload schema';
