-- Ejecutar una vez después de las migraciones y de crear el usuario en Auth.
-- Sustituir el UUID por el ID del usuario de Auth.
begin;
do $$
declare
 owner_id uuid := '00000000-0000-0000-0000-000000000000';
 org_id uuid := gen_random_uuid();
 branch_id uuid := gen_random_uuid();
begin
 if owner_id = '00000000-0000-0000-0000-000000000000'::uuid
   or not exists(select 1 from auth.users where id=owner_id) then
   raise exception 'Sustituye owner_id por el UUID del usuario de Auth';
 end if;
 insert into public.organizations(id,name) values(org_id,'Taller PULSO');
 insert into public.branches(id,organization_id,name) values(branch_id,org_id,'Chachapoyas');
 insert into public.profiles(id,display_name) values(owner_id,'Propietario')
 on conflict(id) do nothing;
 insert into public.memberships(organization_id,branch_id,user_id,role_id)
 values(org_id,branch_id,owner_id,'Propietario');
 raise notice 'PULSO_BRANCH_ID = %; organization_id = %',branch_id,org_id;
end $$;
commit;
