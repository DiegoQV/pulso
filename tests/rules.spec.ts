import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type { Data } from "../src/domain/model";
test("rechazo definitivo, enlaces revocables e idempotencia", async ({
  request,
}) => {
  expect((await request.get("/api/demo")).status()).toBe(403);
  expect((await request.get("/api/demo/owner")).status()).toBe(403);
  await request.get("/seguimiento");
  expect((await request.get("/api/demo")).status()).toBe(403);
  await request.get("/");
  const get = async (): Promise<Data> =>
    (await request.get("/api/demo")).json();
  const post = (data: object) => request.post("/api/demo", { data });
  const db = await get();
  expect(db.orders.every((x) => !x.quote && !x.payments.length)).toBe(true);
  expect(JSON.stringify(db)).not.toMatch(/Pago registrado|"amount"|"cost"/);
  const closed = db.orders.find((x) => x.state === "Entregado")!;
  expect(closed.token).toBe("");
  expect(
    (
      await request.post("/api/demo/bill", {
        data: { id: closed.id, version: closed.version },
      })
    ).status(),
  ).toBe(409);
  expect(db.orders.length).toBeGreaterThanOrEqual(25);
  const o = db.orders.find((x) => x.state === "Pendiente de aprobación")!;
  const decision = { approve: false, version: o.version },
    token = o.token;
  const res = await request.post("/api/track", { data: { token, decision } });
  expect((await res.json()).state).toBe("Rechazado");
  const version = o.version + 1;
  for (const to of ["Aprobado", "En reparación"])
    expect(
      (
        await post({ type: "state", id: o.id, version, to, note: "test" })
      ).status(),
    ).toBe(409);
  expect(
    (
      await request.post("/api/track", {
        data: { token, decision: { approve: true, version } },
      })
    ).ok(),
  ).toBeFalsy();
  expect(
    (await post({ type: "access", id: o.id, version, enable: false })).ok(),
  ).toBeTruthy();
  expect(
    (await request.post("/api/track", { data: { token } })).ok(),
  ).toBeFalsy();
  const ready = db.orders.find((x) => x.state === "Listo para entregar")!;
  const cmd = {
    type: "payment",
    id: ready.id,
    version: ready.version,
    key: randomUUID(),
    items: [{ method: "Yape", amount: 10 }],
  };
  expect(
    (
      await post({
        type: "state",
        id: ready.id,
        version: ready.version,
        to: "Entregado",
      })
    ).ok(),
  ).toBeFalsy();
  const resp = await Promise.all([post(cmd), post(cmd)]);
  expect(resp.filter((r) => r.ok())).toHaveLength(1);
  expect(await resp.find((r) => r.ok())!.text()).not.toMatch(
    /Pago registrado|"amount"|"cost"/,
  );
  expect((await post({ ...cmd, version: cmd.version + 1 })).status()).toBe(409);
  const storage = new DatabaseSync(
    ".pulso/" + process.env.PULSO_FIXTURE + ".sqlite",
    { readOnly: true },
  );
  const saved = JSON.parse(
    String(storage.prepare("SELECT body FROM demo").get()!.body),
  ) as Data;
  storage.close();
  expect(
    saved.orders
      .find((x) => x.id === ready.id)
      ?.payments.filter((p) => p.key === cmd.key),
  ).toHaveLength(1);
});
test("clientes, equipos, atajos y borrador local", async ({
  page: p,
  context,
}) => {
  await p.goto("/");
  await p.getByText("Resumen del taller").waitFor();
  await p.getByLabel("Contraer barra").click();
  await expect(p.locator("aside")).toHaveCSS("width", "76px");
  await p.keyboard.press("Control+k");
  await p
    .getByPlaceholder("Órdenes, clientes, equipos o secciones")
    .fill("Clientes");
  await p.keyboard.press("Enter");
  await p.getByText("Nuevo cliente").click();
  await p.getByLabel("Nombre completo *").fill("Cliente Prueba");
  await p.getByLabel("Teléfono *").fill("987650001");
  await p.getByText("Guardar", { exact: true }).click();
  await expect(p.getByText(/Cliente Prueba/)).toBeVisible();
  await p.getByTitle("Equipos").click();
  await p.getByText("Registrar equipo").click();
  await p.locator("select").selectOption({ index: 1 });
  await p.getByLabel("Marca *").fill("Motorola");
  await p.getByLabel("Modelo *").fill("G35");
  await p.getByText("Guardar", { exact: true }).click();
  await expect(p.getByText(/Motorola G35/)).toBeVisible();
  await p.keyboard.press("Alt+n");
  await p.locator("select").selectOption({ index: 1 });
  await p.getByText("Continuar").click();
  await p.locator("select").selectOption({ index: 1 });
  await p.getByText("Continuar").click();
  await p.getByRole("button", { name: "Cámaras" }).click();
  await p.getByText("Guardar solo inspección").click();
  await p.getByText(/Inspección guardada/).waitFor();
  await p.getByRole("button", { name: "Cámaras" }).click();
  await p.getByText("Recuperar").click();
  await expect(p.getByRole("button", { name: "Cámaras" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await p.reload();
  await expect(p.getByText("Sin conexión al taller")).toBeVisible();
  await p.getByText("Inspección sin conexión").click();
  await p.locator("select").first().selectOption("Defectuoso");
  await p.getByText("Guardar inspección").click();
  await expect(p.getByText(/Borrador guardado/)).toBeVisible();
  await context.setOffline(false);
  await p.reload();
  await p.locator("select").selectOption({ index: 1 });
  await p.getByText("Continuar").click();
  await p.locator("select").selectOption({ index: 1 });
  await p.getByText("Continuar").click();
  await p.getByText("Recuperar").click();
  await expect(p.locator("select").first()).toHaveValue("Defectuoso");
});
