-- Lets the owner change the short username used to sign in. Profiles stay read-only to the app otherwise.
create function public.set_owner_username(p_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare wanted text := lower(trim(p_username));
begin
  if not (select private.is_admin()) then
    raise exception 'Admin required' using errcode = '42501';
  end if;
  if wanted is null or wanted !~ '^[a-z0-9._-]{3,30}$' then
    raise exception 'Invalid username' using errcode = '22023';
  end if;
  update public.profiles set username = wanted where id = auth.uid() and role = 'admin';
  return wanted;
end;
$$;
revoke all on function public.set_owner_username(text) from public, anon;
grant execute on function public.set_owner_username(text) to authenticated, service_role;
