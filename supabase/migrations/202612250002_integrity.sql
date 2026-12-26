begin;
create function private.check_transition() returns trigger language plpgsql set search_path='' as $$
declare allowed public.repair_state[];
begin
 if tg_op='INSERT' then
   if new.state<>'Recibido' then raise exception 'Estado inicial inválido';end if;
   return new;
 end if;
 if (old.branch_id,old.id,old.device_id) is distinct from (new.branch_id,new.id,new.device_id) then raise exception 'Identidad inmutable';end if;
 new.version:=old.version+1;
 if new.state=old.state then return new;end if;
 allowed:=case old.state
 when 'Recibido' then array['En diagnóstico','Devuelto sin reparar']
 when 'En diagnóstico' then array['Pendiente de aprobación','Devuelto sin reparar']
 when 'Pendiente de aprobación' then array['Aprobado','Rechazado']
 when 'Aprobado' then array['En reparación','Esperando repuesto']
 when 'Esperando repuesto' then array['En reparación']
 when 'En reparación' then array['Control de calidad','Esperando repuesto']
 when 'Control de calidad' then array['Listo para entregar','En reparación']
 when 'Listo para entregar' then array['Entregado']
 when 'Entregado' then array['En garantía']
 when 'En garantía' then array['En reparación']
 when 'Rechazado' then array['Devuelto sin reparar']
 else array[]::text[] end;
 if not(new.state=any(allowed)) then raise exception 'Transición inválida';end if;
 if new.state='Pendiente de aprobación' and not exists(select from public.estimates where branch_id=new.branch_id and order_id=new.id)
 then raise exception 'Falta presupuesto';end if;
 if new.state in ('Aprobado','Rechazado','En reparación') and not exists(
 select from public.approvals where branch_id=new.branch_id and order_id=new.id and approved=(new.state<>'Rechazado'))
 then raise exception 'Decisión no registrada';end if;
 if new.state='Listo para entregar' and not exists(select from public.quality_checks where branch_id=new.branch_id and order_id=new.id and version=old.version and passed)
 then raise exception 'Falta control de calidad';end if;
 if new.state='Entregado' and not exists(select from public.estimates e where e.branch_id=new.branch_id and e.order_id=new.id and
 e.labor+e.materials=(select coalesce(sum(amount),0) from public.payments where branch_id=new.branch_id and order_id=new.id))
 then raise exception 'Saldo pendiente';end if;
 if new.state='En garantía' and not exists(select from public.warranties w join public.branches b on b.id=w.branch_id
 where w.branch_id=new.branch_id and w.order_id=new.id and (now() at time zone b.timezone)::date between w.starts_on and w.ends_on)
 then raise exception 'Garantía no vigente';end if;
 return new;
end $$;
create trigger transition before insert or update on public.repair_orders for each row execute function private.check_transition();
create function private.check_payment() returns trigger language plpgsql set search_path='' as $$
declare current_state public.repair_state; balance numeric;
begin
 select state into current_state from public.repair_orders where branch_id=new.branch_id and id=new.order_id for update;
 if current_state not in ('Aprobado','Esperando repuesto','En reparación','Control de calidad','Listo para entregar')
 then raise exception 'Estado no admite pagos';end if;
 select labor+materials-(select coalesce(sum(amount),0) from public.payments where branch_id=new.branch_id and order_id=new.order_id)
 into balance from public.estimates where branch_id=new.branch_id and order_id=new.order_id;
 if new.amount>balance then raise exception 'Pago excede el saldo';end if;
 return new;
end $$;
create trigger check_payment before insert on public.payments for each row execute function private.check_payment();
create function private.check_split() returns trigger language plpgsql set search_path='' as $$
begin
 if new.amount<>(select coalesce(sum(amount),0) from public.payment_items where branch_id=new.branch_id and payment_id=new.id)
 then raise exception 'El desglose no coincide con el pago';end if;
 return null;
end $$;
create constraint trigger check_split after insert on public.payments deferrable initially deferred for each row execute function private.check_split();
commit;
