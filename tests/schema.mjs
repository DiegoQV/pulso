import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { strict as assert } from "node:assert";
const db = new PGlite();
try {
  await db.exec(`create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean);
create table storage.objects(bucket_id text,name text);
create role authenticated;
create role anon;
create role service_role bypassrls;
grant usage on schema auth,storage to authenticated;
alter table storage.objects enable row level security;
grant select on storage.objects to authenticated;`);
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  const id = (n) =>
    "'00000000-0000-4000-8000-" + String(n).padStart(12, "0") + "'";
  await db.exec(`insert into auth.users values (${id(1)}),(${id(2)});
insert into profiles values (${id(1)},'Ana'),(${id(2)},'Luis');
insert into organizations(id,name) values (${id(3)},'A'),(${id(4)},'B');
insert into branches(id,organization_id,name) values (${id(5)},${id(3)},'A1'),(${id(6)},${id(3)},'A2'),(${id(7)},${id(4)},'B1');
insert into memberships values(${id(3)},${id(5)},${id(1)},'Técnico',true),(${id(3)},${id(5)},${id(2)},'Propietario',true);`);
  for (const n of [5, 6, 7]) {
    await db.exec(`insert into customers values (${id(n)},${id(8)},'Test','123456789',null);
insert into devices(branch_id,id,customer_id,brand,model) values(${id(n)},${id(9)},${id(8)},'Apple','iPhone');
insert into repair_orders(branch_id,id,device_id,code,due,conditions_at,fault) values (${id(n)},${id(10)},${id(9)},'OT-1',current_date,now(),'Pantalla');
insert into internal_records values(${id(n)},${id(10)},10,'privado');
insert into photos values(${id(n)},${id(10)},${id(n)}||'/photo.jpg',false);
insert into storage.objects values('pulso-photos',${id(n)}||'/photo.jpg');`);
  }
  const update = (state) =>
    db.exec(
      "update repair_orders set state='" + state + "' where branch_id=" + id(5),
    );
  await assert.rejects(() => update("En reparación"));
  await update("En diagnóstico");
  await db.exec(`insert into diagnostics(branch_id,order_id,diagnosis) values(${id(5)},${id(10)},'Test');
insert into estimates values(${id(5)},${id(10)},null,0,150,90);`);
  await update("Pendiente de aprobación");
  await assert.rejects(() => update("Aprobado"));
  await db.exec(
    `insert into approvals(branch_id,order_id,approved,channel) values(${id(5)},${id(10)},true,'portal')`,
  );
  await update("Aprobado");
  await update("En reparación");
  await update("Control de calidad");
  await assert.rejects(() => update("Listo para entregar"));
  await db.exec(
    `insert into quality_checks values(${id(5)},${id(10)},5,true,'OK')`,
  );
  await update("Listo para entregar");
  await assert.rejects(() => update("Entregado"));
  const pay = (amount) =>
    db.exec(`insert into payments(branch_id,id,order_id,idempotency_key,amount) values(${id(5)},${id(11)},${id(10)},${id(12)},${amount});
insert into payment_items values(${id(5)},${id(11)},1,'Yape',150)`);
  await assert.rejects(() => pay(180));
  await assert.rejects(() => pay(110));
  await pay(150);
  await update("Entregado");
  await db.exec(
    `insert into pulso_snapshots(branch_id,body) values(${id(5)},'{}'::jsonb);`,
  );
  const count = async (name) =>
    (await db.query("select * from " + name)).rows.length;
  await db.exec("set role authenticated;set request.jwt.claim.sub=" + id(1));
  for (const name of [
    "organizations",
    "branches",
    "customers",
    "devices",
    "repair_orders",
    "storage.objects",
  ])
    assert.equal(await count(name), 1, name);
  assert.equal(await count("status_history"), 8);
  assert.equal(await count("internal_records"), 0);
  await assert.rejects(() =>
    db.exec("update repair_orders set state='Entregado'"),
  );
  await assert.rejects(() => count("tracking_tokens"));
  await assert.rejects(() => count("pulso_snapshots"));
  await assert.rejects(() => db.exec(`select pulso_pin_attempt(${id(1)})`));
  await db.exec("set request.jwt.claim.sub=" + id(2));
  assert.equal(await count("internal_records"), 1);
  await db.exec("reset role;set role anon");
  await assert.rejects(() => count("customers"));
  console.log(
    "Migraciones, RLS por organización, sede y rol, fotos privadas y acceso anónimo OK",
  );
} catch (e) {
  console.error(e.message, e.detail, e.where);
  process.exitCode = 1;
} finally {
  await db.close();
}
