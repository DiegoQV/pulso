import { test, expect } from "@playwright/test";
import { interpret, validImei } from "../src/domain/dictation";
import { dailySummary, revenue } from "../src/domain/daily";
import { offset, type Order } from "../src/domain/model";

const phrase =
  "Cliente Ana Díaz, teléfono 956 007 124, DNI 01234567, equipo Samsung A54 negro, pantalla rota, cambio de pantalla por 250 soles, entrega mañana a las cinco de la tarde";
test("separa frases, números con ceros y precios condicionales sin autorizar ni cobrar", () => {
  expect(interpret(phrase, "2026-12-31")).toEqual({
    draft: {
      name: "Ana Díaz",
      phone: "956007124",
      dni: "01234567",
      brand: "Samsung",
      model: "A54",
      color: "negro",
      fault: "pantalla rota",
      service: "cambio de pantalla",
      estimate: "250",
      due: "2027-01-01",
      dueTime: "17:00",
    },
    warnings: [],
  });
  expect(
    interpret(
      "Pulso comienza cliente Ana teléfono nueve ocho siete seis cinco cuatro tres dos uno equipo Redmi Note 13 negro falla no carga diagnóstico primero precio ciento veinte soles sin accesorios",
    ).draft,
  ).toEqual({
    name: "Ana",
    phone: "987654321",
    brand: "Xiaomi",
    model: "Redmi Note 13",
    color: "negro",
    fault: "no carga",
    service: "Diagnóstico previo",
    estimate: "120",
    accessories: "Sin accesorios",
  });
  expect(
    interpret("falla no carga, precio 189,50 soles, avisar mañana").draft,
  ).toEqual({ fault: "no carga", estimate: "189.50" });
  expect(
    interpret("DNI 123, IMEI 12345, precio 120 o 140, teléfono 1234").draft,
  ).toEqual({});
  expect(interpret("cliente Juan, PIN 1234").draft).toEqual({});
  expect(interpret("Entrega mañana a las cinco").draft.dueTime).toBeUndefined();
  expect(validImei("490154203237518")).toBe(true);
  expect(validImei("490154203237519")).toBe(false);
  expect(interpret("imei 490154203237518").draft.serial).toBe(
    "490154203237518",
  );
});

test("cierre por fecha de Lima separa pagos, garantías, entregas y costos pendientes", () => {
  const o = {
    state: "Entregado",
    tech: "A",
    service: "Pantalla",
    due: "2026-12-29",
    dueTime: "23:30",
    delivered: "2026-12-30T04:45:00Z",
    payments: [{ at: "2026-12-30T05:00:00Z", amount: 100.1 }],
    quote: { cost: 0, parts: "Panel", labor: 30, materials: 70.1 },
    events: [
      { at: "2026-12-31T10:00:00Z", state: "Entregado" },
      { at: "2026-12-30T09:00:00Z", state: "En garantía" },
      { at: "2026-12-30T04:45:00Z", state: "Entregado" },
      { at: "2026-12-30T04:30:00Z", state: "En diagnóstico" },
      { at: "2026-12-30T04:00:00Z", state: "Recibido" },
    ],
  } as Order;
  const now = Date.parse("2027-01-01T00:00:00Z");
  expect(dailySummary([o], "2026-12-29", now)).toMatchObject({
    delivered: 1,
    onTime: 0,
    diagnoses: 1,
    received: 1,
    meanWait: 30,
  });
  expect(dailySummary([o], "2026-12-30", now)).toMatchObject({
    returns: 1,
    delivered: 0,
  });
  expect(revenue([o], "2026-12-29")).toMatchObject({
    collected: 0,
    value: 100.1,
    pending: 1,
  });
  expect(revenue([{ ...o, costPending: false }], "2026-12-29").pending).toBe(0);
  expect(revenue([o], "2026-12-30")).toMatchObject({
    collected: 100.1,
    value: 0,
  });
  expect(revenue([o], "2026-12-31").value).toBe(0);
});

test("recepción móvil, QR local y búsqueda interna sin publicar DNI ni estimación", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("/");
  const click = (name: string) =>
    p.getByRole("button", { name, exact: true }).click();
  await click("Dictar recepción");
  await p.getByLabel("Dicta o escribe").fill(phrase);
  await expect(p.locator(".voice-preview")).toContainText("17:00");
  await p.screenshot({ path: ".shots/voice.png", animations: "disabled" });
  await click("Aplicar al formulario");
  await expect(p.getByLabel("Nombre completo *")).toHaveValue("Ana Díaz");
  await expect(p.getByText(/DNI nuevo/)).toBeVisible();
  await p.screenshot({ path: ".shots/voice-client.png" });
  await click("Continuar");
  await expect(p.getByLabel("Modelo *")).toHaveValue("A54");
  // A Code 128 B label for the IMEI 490154203237518.
  const barcode = await p.evaluate(() => {
    const widths =
      "2112142212313211221231221232212132122212312232111231222211322232112211323121312132121232213112221213222331112";
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 190;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 720, 190);
    let x = 50;
    ctx.fillStyle = "black";
    Array.from(widths).forEach((w, i) => {
      if (i % 2 === 0) ctx.fillRect(x, 20, 3 * Number(w), 150);
      x += 3 * Number(w);
    });
    return canvas.toDataURL().split(",")[1];
  });
  await p
    .getByLabel("Foto del código de barras")
    .setInputFiles({
      name: "imei.png",
      mimeType: "image/png",
      buffer: Buffer.from(barcode, "base64"),
    });
  await expect(p.getByLabel("IMEI o serie", { exact: true })).toHaveValue(
    "490154203237518",
  );
  await click("Atrás");
  await expect(p.getByRole("dialog")).toHaveCount(0);
  await click("Continuar");
  await click("Continuar");
  await expect(p.getByLabel("Falla reportada *")).toHaveValue("pantalla rota");
  await click("Continuar");
  await click("Continuar");
  await expect(p.locator("[name=due]")).toHaveValue(offset(1));
  await expect(p.locator("[name=dueTime]")).toHaveValue("17:00");
  await expect(p.locator("[name=estimate]")).toHaveValue("250");
  await expect(p.locator("[name=accepted]")).not.toBeChecked();
  await p.getByRole("checkbox").check();
  await click("Crear orden");
  const receipt = p.locator(".receipt");
  await expect(receipt).toBeVisible();
  await expect(receipt).not.toContainText("01234567");
  const qr = await receipt
    .locator(":scope > svg")
    .screenshot({ animations: "disabled" });
  const result = await (await p.request.get("/api/demo")).json();
  const saved = result.orders[0];
  expect(saved.state).toBe("Recibido");
  expect(saved.estimate).toBeUndefined();
  expect(result.customers[0].dni).toBeUndefined();
  const track = await (
    await p.request.post("/api/track", { data: { token: saved.token } })
  ).json();
  expect(track.estimate).toBeUndefined();
  expect(track.quote).toBeNull();
  await click("Cerrar");
  await p.goto("/#Reparaciones");
  await p
    .getByLabel("Foto del QR")
    .setInputFiles({ name: "qr.png", mimeType: "image/png", buffer: qr });
  await expect(p.locator(".order-no")).toHaveText(saved.id);
  await click("Nueva reparación");
  await p.getByLabel("DNI (opcional)").fill("01234567");
  await click("Usar cliente existente");
  await expect(
    p.getByRole("combobox", { name: "Cliente", exact: true }),
  ).toHaveValue(result.customers[0].id);
  await p.goto("/#Cierre%20diario");
  await expect(p.getByText("Pendientes actuales")).toBeVisible();
  await expect(p.locator(".report")).not.toContainText(/S\/|Ganancia bruta/);
  await expect(p.locator(".toast")).toHaveCount(0);
  await p.screenshot({
    path: ".shots/day.png",
    fullPage: true,
    animations: "disabled",
  });
  for (const width of [320, 390, 768, 1366]) {
    await p.setViewportSize({ width, height: 810 });
    expect(
      await p.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("el micro solo inicia al pulsar y el dictado descartado no modifica la recepción", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    Object.defineProperty(window, "SpeechRecognition", {
      value: class {
        onresult?: (e: unknown) => void;
        onend?: () => void;
        start() {
          this.onresult?.({
            results: [
              {
                isFinal: true,
                0: { transcript: "equipo Redmi A2 falla no carga" },
              },
            ],
          });
        }
        stop() {
          this.onend?.();
        }
        abort() {
          document.body.dataset.aborted = "yes";
        }
      },
    });
  });
  await p.goto("/#Nueva%20reparaci%C3%B3n");
  await p.locator(".voice-entry").click();
  await expect(p.getByLabel("Dicta o escribe")).toHaveValue("");
  await p.getByLabel("Activar micrófono").click();
  await expect(p.getByLabel("Dicta o escribe")).toHaveValue(
    "equipo Redmi A2 falla no carga",
  );
  await expect(
    p.getByRole("button", { name: "Aplicar al formulario" }),
  ).toBeDisabled();
  await p.getByRole("button", { name: "Descartar" }).click();
  await expect(p.locator("body")).toHaveAttribute("data-aborted", "yes");
  await expect(p.getByLabel("Nombre completo *")).toHaveValue("");
});
