begin;
create function public.pyp_manager_stock(invite text, product_id text, expected_stock integer, new_stock integer, manager_token text)
returns text language plpgsql security definer set search_path='' as $$
declare p pyp.products;
begin
 if public.pyp_list(invite,'0') is null or not exists(select 1 from pyp.manager_sessions where token_hash=encode(sha256(convert_to(manager_token,'UTF8')),'hex') and expires>clock_timestamp()) then return 'expired'; end if;
 if new_stock is null or new_stock<0 then return 'invalid'; end if;
 perform 1 from public.pyp_signal where id=1 for update;
 select * into p from pyp.products where id=product_id for update;
 if not found then return 'missing'; end if;
 if (p.data->>'stock')::int is distinct from expected_stock then return 'changed'; end if;
 if new_stock<p.booked then return 'booked'; end if;
 update pyp.products set data=jsonb_set(data,'{stock}',to_jsonb(new_stock)) where id=product_id;
 update public.pyp_signal set version=version+1 where id=1;
 return 'ok';
end $$;
revoke all on function public.pyp_manager_stock(text,text,integer,integer,text) from public,anon,authenticated;
grant execute on function public.pyp_manager_stock(text,text,integer,integer,text) to anon;
notify pgrst,'reload schema';
commit;
