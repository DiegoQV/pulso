begin;
-- Runtime store for the current PULSO application. Access is server-only.
create table public.pulso_snapshots (
 branch_id uuid primary key references public.branches(id),
 revision bigint not null default 0 check(revision >= 0),
 body jsonb not null
);
alter table public.pulso_snapshots enable row level security;
revoke all on public.pulso_snapshots from public, anon, authenticated;
grant select, insert, update on public.pulso_snapshots to service_role;

create table public.pulso_pin_attempts (
 user_id uuid primary key references auth.users on delete cascade,
 attempts integer not null default 0,
 locked_until timestamptz
);
alter table public.pulso_pin_attempts enable row level security;
revoke all on public.pulso_pin_attempts from public, anon, authenticated;
grant select, insert, update on public.pulso_pin_attempts to service_role;
create function public.pulso_pin_attempt(p_user uuid, p_reset boolean default false)
returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.pulso_pin_attempts%rowtype;
begin
 insert into public.pulso_pin_attempts(user_id) values(p_user) on conflict do nothing;
 select * into r from public.pulso_pin_attempts where user_id=p_user for update;
 if p_reset then
   update public.pulso_pin_attempts set attempts=0,locked_until=null where user_id=p_user;
   return true;
 end if;
 if r.locked_until > now() then return false; end if;
 if r.locked_until is not null then r.attempts := 0; end if;
 update public.pulso_pin_attempts set attempts=r.attempts+1,
   locked_until=case when r.attempts+1 >= 5 then now()+interval '15 minutes' else null end
 where user_id=p_user;
 return true;
end $$;
revoke all on function public.pulso_pin_attempt(uuid,boolean) from public, anon, authenticated;
grant execute on function public.pulso_pin_attempt(uuid,boolean) to service_role;
commit;
