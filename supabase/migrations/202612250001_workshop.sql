begin;
create schema if not exists private;
revoke all on schema private from public;
create table public.organizations(
 id uuid primary key default gen_random_uuid(), name text not null,
 currency char(3) not null default 'PEN', country char(2) not null default 'PE', locale text not null default 'es-PE'
);
create table public.branches(
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations,
 name text not null, timezone text not null default 'America/Lima', unique(organization_id,id)
);
create table public.profiles(id uuid primary key references auth.users, display_name text not null);
create table public.roles(id text primary key);
insert into public.roles values ('Propietario'),('Administrador'),('Recepcionista'),('Técnico'),('Cajero');
create table public.permissions(id text primary key);
insert into public.permissions values ('workshop'),('costs'),('payments'),('photos'),('audit'),('manage'),('intake'),('diagnosis'),('cashier');
create table public.role_permissions(
 role_id text references public.roles, permission_id text references public.permissions,primary key(role_id,permission_id)
);
insert into public.role_permissions select r.id,p.id from public.roles r cross join public.permissions p where r.id in ('Propietario','Administrador');
insert into public.role_permissions values
 ('Recepcionista','workshop'),('Recepcionista','photos'),('Recepcionista','intake'),
 ('Técnico','workshop'),('Técnico','photos'),('Técnico','diagnosis'),
 ('Cajero','workshop'),('Cajero','payments'),('Cajero','cashier');
create table public.memberships(
 organization_id uuid not null, branch_id uuid not null, user_id uuid references public.profiles,
 role_id text not null references public.roles,active boolean not null default true,
 foreign key(organization_id,branch_id) references public.branches(organization_id,id),
 primary key(branch_id,user_id)
);
create index memberships_user on public.memberships(user_id,branch_id) where active;
create table public.customers(
 branch_id uuid references public.branches, id uuid default gen_random_uuid(), name text not null, phone text not null, email text,
 primary key(branch_id,id),unique(branch_id,phone)
);
create table public.devices(
 branch_id uuid not null, id uuid default gen_random_uuid(), customer_id uuid not null,
 brand text not null, model text not null, serial text, color text, primary key(branch_id,id),
 foreign key(branch_id,customer_id) references public.customers,unique(branch_id,serial)
);
create type public.repair_state as enum ('Recibido','En diagnóstico','Pendiente de aprobación','Aprobado','Esperando repuesto','En reparación','Control de calidad','Listo para entregar','Entregado','Rechazado','Devuelto sin reparar','En garantía');
create table public.repair_orders(
 branch_id uuid not null, id uuid default gen_random_uuid(), code text not null, device_id uuid not null, technician_id uuid,
 state public.repair_state not null default 'Recibido', version integer not null default 0,
 received_at timestamptz not null default now(), due date not null, priority text check(priority in ('Normal','Alta','Urgente')),
 location text, fault text not null, physical text, accessories text, damage text[], conditions_at timestamptz not null,
 primary key(branch_id,id),unique(branch_id,code),
 foreign key(branch_id,device_id) references public.devices,foreign key(branch_id,technician_id) references public.memberships
);
create unique index one_open_order on public.repair_orders(branch_id,device_id) where state not in ('Entregado','Devuelto sin reparar');
create index delivery_queue on public.repair_orders(branch_id,state,due);
create table public.status_history(
 id bigint generated always as identity primary key,branch_id uuid not null,order_id uuid not null,
 state public.repair_state not null, at timestamptz not null default now(),actor_id uuid references public.profiles,
 foreign key(branch_id,order_id) references public.repair_orders
);
create index history_by_order on public.status_history(branch_id,order_id,at);
create table public.diagnostics(
 branch_id uuid, order_id uuid, diagnosis text not null, at timestamptz not null default now(),
 primary key(branch_id,order_id),foreign key(branch_id,order_id) references public.repair_orders
);
create table public.estimates(
 branch_id uuid,order_id uuid,parts text,materials numeric(12,2) not null check(materials>=0),
 labor numeric(12,2) not null check(labor>=0), warranty_days integer not null check(warranty_days between 0 and 365),
 primary key(branch_id,order_id),foreign key(branch_id,order_id) references public.diagnostics
);
create table public.internal_records(
 branch_id uuid,order_id uuid,cost numeric(12,2) check(cost>=0),notes text,
 primary key(branch_id,order_id),foreign key(branch_id,order_id) references public.repair_orders
);
create table public.approvals(
 branch_id uuid,order_id uuid,approved boolean not null,channel text not null, at timestamptz not null default now(),
 primary key(branch_id,order_id),foreign key(branch_id,order_id) references public.estimates
);
create table public.photos(
 branch_id uuid not null,order_id uuid not null,object_path text primary key,shared boolean not null default false,
 check(split_part(object_path,'/',1)=branch_id::text),foreign key(branch_id,order_id) references public.repair_orders
);
create table public.functional_tests(
 branch_id uuid,order_id uuid,component text,phase text check(phase in ('Ingreso','Salida')),
 result text not null check(result in ('Funcional','Defectuoso','No comprobado')),
 primary key(branch_id,order_id,component,phase),foreign key(branch_id,order_id) references public.repair_orders
);
create table public.quality_checks(
 branch_id uuid,order_id uuid,version integer,passed boolean not null,notes text not null,
 primary key(branch_id,order_id,version),foreign key(branch_id,order_id) references public.repair_orders
);
create table public.payments(
 branch_id uuid,id uuid default gen_random_uuid(),order_id uuid not null,idempotency_key uuid not null,
 amount numeric(12,2) not null check(amount>0),at timestamptz not null default now(),
 primary key(branch_id,id), unique(branch_id,idempotency_key),foreign key(branch_id,order_id) references public.estimates
);
create index payments_by_order on public.payments(branch_id,order_id);
create table public.payment_items(
 branch_id uuid, payment_id uuid, item_number smallint, method text not null check(method in ('Efectivo','Yape','Plin','Transferencia','Tarjeta')),
 amount numeric(12,2) not null check(amount>0), primary key(branch_id,payment_id,item_number),
 foreign key(branch_id,payment_id) references public.payments
);
create table public.warranties(
 branch_id uuid,order_id uuid,starts_on date not null,ends_on date not null check(ends_on>=starts_on),
 primary key(branch_id,order_id),foreign key(branch_id,order_id) references public.repair_orders
);
create table public.tracking_tokens(
 branch_id uuid not null,order_id uuid not null,token_hash bytea primary key,expires_at timestamptz not null,revoked_at timestamptz,
 foreign key(branch_id,order_id) references public.repair_orders
);
create table public.audit_log(
 id bigint generated always as identity primary key,branch_id uuid not null references public.branches,
 actor_id uuid references public.profiles,entity text not null,entity_id text,action text not null,at timestamptz not null default now()
);
create function private.allowed(branch uuid,permission text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.memberships m join public.role_permissions rp on rp.role_id=m.role_id
 where m.user_id=auth.uid() and m.active and m.branch_id=branch and rp.permission_id=permission)
$$;
revoke all on function private.allowed from public;
grant usage on schema private to authenticated;
grant execute on function private.allowed to authenticated;
-- Read policies only. All mutations require a trusted server transaction.
do $$
declare relation text; perm text;
begin
 foreach relation in array array['organizations','branches','profiles','memberships','roles','permissions','role_permissions','customers','devices','repair_orders','status_history','diagnostics','estimates','internal_records','approvals','photos','functional_tests','quality_checks','payments','payment_items','warranties','tracking_tokens','audit_log']
 loop
 execute format('alter table public.%I enable row level security',relation);
 execute format('revoke all on public.%I from anon,authenticated',relation);
 if relation='tracking_tokens' then continue; end if;
 execute format('grant select on public.%I to authenticated',relation);
 if relation in ('roles','permissions','role_permissions') then
 execute format('create policy catalog on public.%I for select to authenticated using (true)',relation);
 elsif relation not in ('organizations','branches','profiles','memberships') then
 perm:=case when relation='internal_records' then 'costs' when relation='photos' then 'photos'
 when relation in ('payments','payment_items') then 'payments' when relation='audit_log' then 'audit' else 'workshop' end;
 execute format('create policy branch_read on public.%I for select to authenticated using (private.allowed(branch_id,%L))',relation,perm);
 end if;
 end loop;
end $$;
create policy self_or_manager on public.memberships for select to authenticated using(user_id=auth.uid() or private.allowed(branch_id,'manage'));
create policy member on public.organizations for select to authenticated using(exists(select 1 from public.memberships m where m.organization_id=organizations.id and m.user_id=auth.uid() and m.active));
create policy member on public.branches for select to authenticated using(private.allowed(id,'workshop'));
create policy self_profile on public.profiles for select to authenticated using(id=auth.uid());
create function private.log_change() returns trigger language plpgsql set search_path='' as $$
declare row_data jsonb:=coalesce(to_jsonb(new),to_jsonb(old));
begin
 insert into public.audit_log(branch_id,actor_id,entity,entity_id,action)
 values((row_data->>'branch_id')::uuid,auth.uid(),tg_table_name,coalesce(row_data->>'id',row_data->>'order_id',row_data->>'user_id'),tg_op);
 if tg_table_name='repair_orders' and (tg_op='INSERT' or to_jsonb(old)->>'state' is distinct from row_data->>'state') then
 insert into public.status_history(branch_id,order_id,state,actor_id) values(new.branch_id,new.id,new.state,auth.uid());
 end if;
 return null;
end $$;
do $$ declare relation text;begin
 foreach relation in array array['memberships','customers','devices','repair_orders','diagnostics','estimates','approvals','internal_records','photos','functional_tests','quality_checks','payments','payment_items','warranties','tracking_tokens'] loop
 execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.log_change()',relation);
 end loop;
end $$;
insert into storage.buckets(id,name,public) values('pulso-photos','pulso-photos',false);
create policy pulso_read on storage.objects for select to authenticated using(
 bucket_id='pulso-photos' and exists(select 1 from public.photos p where p.object_path=storage.objects.name and private.allowed(p.branch_id,'photos'))
);
commit;
