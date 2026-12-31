import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";
const port = 3188;
const child = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    String(port),
  ],
  {
    env: {
      ...process.env,
      PULSO_MODE: "cloud",
      SUPABASE_URL: "https://mock.supabase.co",
      SUPABASE_ANON_KEY: "test",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_test",
      PULSO_BRANCH_ID: "00000000-0000-4000-8000-000000000001",
      PULSO_OWNER_PIN: "846291",
      PULSO_INTAKE_TECH_IDS: "00000000-0000-4000-8000-000000000003",
      NODE_OPTIONS:
        "--import=" + pathToFileURL(resolve("tests/cloud-mock.mjs")).href,
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let logs = "";
child.stdout.on("data", (b) => {
  logs += b;
});
child.stderr.on("data", (b) => {
  logs += b;
});
const base = "http://127.0.0.1:" + port;
async function req(path, body, cookie = "", origin = base) {
  return fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json", Origin: origin } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
async function login(email) {
  const res = await req("/api/session", {
    action: "login",
    email,
    password: "test-password",
  });
  assert.equal(res.status, 200);
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
}
try {
  let started = false;
  for (let i = 0; i < 100; i++) {
    try {
      await req("/api/session");
      started = true;
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  assert.ok(started, logs);
  assert.equal((await req("/api/demo")).status, 401);
  const owner = await login("owner@test.invalid");
  const staff = await login("staff@test.invalid");
  const tech = await login("tech@test.invalid");
  const limited = await login("limited@test.invalid");
  const data = await (await req("/api/demo", undefined, staff)).json();
  assert.deepEqual(data.orders, []);
  assert.equal(
    (await req("/api/demo/owner", { action: "unlock", pin: "846291" }, staff))
      .status,
    403,
  );
  assert.equal(
    (await req("/api/demo/owner", { action: "unlock", pin: "111111" }, owner))
      .status,
    403,
  );
  assert.equal(
    (await req("/api/demo/owner", { action: "unlock", pin: "846291" }, owner))
      .status,
    200,
  );
  const customer = {
    type: "customer",
    customer: {
      name: "Cliente prueba",
      phone: "987654321",
      email: "",
      dni: "01234567",
    },
  };
  assert.equal(
    (await req("/api/demo", customer, staff, "https://evil.invalid")).status,
    403,
  );
  assert.equal((await req("/api/demo", customer, staff)).status, 200);
  assert.equal(
    (await (await req("/api/demo", undefined, owner)).json()).customers.length,
    1,
  );
  const savedCustomer = (
    await (await req("/api/demo", undefined, staff)).json()
  ).customers[0];
  assert.equal(savedCustomer.dni, undefined);
  assert.equal(
    (await req("/api/demo/customer", { dni: "01234567" }, limited)).status,
    403,
  );
  assert.equal(
    (
      await req("/api/demo/customer", { dni: "01234567" }, tech).then((r) =>
        r.json(),
      )
    ).id,
    savedCustomer.id,
  );
  assert.equal((await req("/api/demo", customer, tech)).status, 403);
  const deviceRes = await req(
    "/api/demo",
    {
      type: "device",
      customerId: savedCustomer.id,
      device: { brand: "Apple", model: "iPhone", serial: "", color: "" },
    },
    staff,
  );
  assert.equal(deviceRes.status, 200);
  const device = (await deviceRes.json()).data.devices[0];
  const intake = {
    estimate: 145,
    fault: "Pantalla",
    physical: "",
    notes: "",
    accessories: "",
    tech: "Diego Vargas",
    due: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    priority: "Normal",
    tray: "",
    tests: Array(10).fill("No comprobado"),
    damage: [],
    photos: [],
    accepted: true,
  };
  const created = await req(
    "/api/demo",
    {
      type: "intake",
      customerId: savedCustomer.id,
      deviceId: device.id,
      intake,
      key: randomUUID(),
    },
    staff,
  );
  assert.equal(created.status, 200);
  const order = (await created.json()).data.orders[0];
  assert.equal(order.estimate, undefined);
  const voice = {
    type: "intake",
    intake,
    customerId: savedCustomer.id,
    deviceId: "",
    device: { brand: "Samsung", model: "A54", serial: "", color: "" },
    key: randomUUID(),
  };
  assert.equal((await req("/api/demo", voice, limited)).status, 403);
  assert.equal((await req("/api/demo", voice, tech)).status, 200);
  const cost = {
    type: "cost",
    id: order.id,
    version: 0,
    pin: "846291",
    cost: 14,
  };
  assert.equal((await req("/api/demo", cost, tech)).status, 403);
  assert.equal(
    (await req("/api/demo", { ...cost, pin: "000000" }, owner)).status,
    403,
  );
  assert.equal(
    (
      await req(
        "/api/demo",
        { type: "state", id: order.id, version: 0, to: "En diagnóstico" },
        staff,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await req(
        "/api/demo",
        { type: "state", id: order.id, version: 0, to: "En diagnóstico" },
        owner,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await req(
        "/api/demo",
        {
          type: "state",
          id: order.id,
          version: 1,
          to: "Pendiente de aprobación",
          quote: {
            diagnosis: "Pantalla",
            parts: "Pantalla",
            materials: 20,
            labor: 30,
            cost: 10,
            days: 30,
          },
        },
        owner,
      )
    ).status,
    200,
  );
  const counter = await (await req("/api/demo", undefined, staff)).json();
  assert.equal(counter.orders[0].quote, undefined);
  assert.deepEqual(counter.orders[0].payments, []);
  const unlocked = await (
    await req("/api/demo/owner", { action: "unlock", pin: "846291" }, owner)
  ).json();
  const original = unlocked.data.orders.find((o) => o.id === order.id);
  assert.equal(original.quote.cost, 10);
  assert.equal(original.estimate, 145);
  const tracked = await req("/api/track", {
    token: order.token,
    decision: { approve: true, version: 2 },
  });
  assert.equal(tracked.status, 200);
  assert.equal((await tracked.json()).state, "Aprobado");
  assert.equal(
    (
      await req("/api/track", {
        token: order.token,
        decision: { approve: true, version: 2 },
      })
    ).status,
    400,
  );
  console.log(
    "Acceso cloud simulado, permisos, PIN, origen y persistencia compartida OK",
  );
} catch (error) {
  console.error(error, logs);
  process.exitCode = 1;
} finally {
  child.kill();
}
