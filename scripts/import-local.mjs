import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID } from "node:crypto";
const args = process.argv.slice(2);
const file =
  args.find((a) => a.startsWith("--file="))?.slice(7) || ".pulso/demo.sqlite";
const db = new DatabaseSync(file, { readOnly: true });
let data;
try {
  const row = db.prepare("select body from demo where id=1").get();
  if (!row) throw new Error("La base no contiene una demo inicializada.");
  data = JSON.parse(String(row.body));
} finally {
  db.close();
}
if (
  !["customers", "devices", "orders", "stock", "audit", "keys"].every((k) =>
    Array.isArray(data[k]),
  )
)
  throw new Error("Formato de base desconocido.");
console.log(
  "Registros:",
  Object.fromEntries(
    ["customers", "devices", "orders", "stock"].map((k) => [k, data[k].length]),
  ),
);
if (!args.includes("--apply")) {
  console.log(
    "Solo lectura. Usa --apply para enviar estos datos a la sede configurada.",
  );
  process.exit(0);
}
const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const branch = process.env.PULSO_BRANCH_ID;
if (
  !url ||
  !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
  !key ||
  !branch ||
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    branch,
  )
)
  throw new Error("Faltan variables privadas de Supabase.");
async function call(path, init = {}) {
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  if (!key.startsWith("sb_secret_"))
    headers.set("Authorization", "Bearer " + key);
  if (init.body && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  const res = await fetch(url + path, { ...init, headers });
  if (!res.ok)
    throw new Error(
      "Supabase respondió " + res.status + ". Revisa la configuración.",
    );
  return res;
}
const path = "/rest/v1/pulso_snapshots?branch_id=eq." + branch;
const rows = await (await call(path + "&select=revision,body")).json();
if (
  rows.length !== 1 ||
  rows[0].body.orders.length ||
  rows[0].body.customers.length ||
  rows[0].body.devices.length ||
  rows[0].body.stock.length
)
  throw new Error(
    "Inicializa una sede vacía entrando primero a PULSO. Se rechaza sobrescribir datos.",
  );
for (const order of data.orders) {
  order.token = order.token ? randomBytes(32).toString("hex") : "";
  for (const photo of order.photos) {
    if (!photo.src.startsWith("data:image/jpeg;base64,"))
      throw new Error("Fotografía local desconocida.");
    const object = branch + "/" + randomUUID() + ".jpg";
    await call("/storage/v1/object/pulso-photos/" + object, {
      method: "POST",
      headers: { "Content-Type": "image/jpeg" },
      body: Buffer.from(photo.src.split(",")[1], "base64"),
    });
    photo.src = "pulso-object:" + object;
  }
}
const result = await (
  await call(path + "&revision=eq." + rows[0].revision, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ revision: rows[0].revision + 1, body: data }),
  })
).json();
if (!result.length)
  throw new Error("La sede cambió durante la importación. No se sobrescribió.");
console.log(
  "Importación completada. Se renovaron los enlaces privados. La base local permanece intacta.",
);
