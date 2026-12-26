import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { randomInt } from "node:crypto";

const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first().click({ timeout: 4500 });
async function shot(p: Page, title: string) {
  await p.waitForTimeout(450);
  await p.screenshot({ path: ".shots/" + title + ".png" });
}
test("panel, tabla, Kanban y navegación adaptable", async ({ page: p }) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("/");
  await expect(p.getByText("Resumen del taller")).toBeVisible();
  await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(p.locator(".product img")).toHaveJSProperty(
    "naturalWidth",
    1000,
  );
  await expect(p.locator(".product")).toHaveAttribute("data-pose", "moving");
  await expect(p.locator(".product video")).toHaveJSProperty("duration", 4.25);
  await expect(p.locator(".product")).toHaveAttribute("data-pose", "still");
  await expect(p.locator(".product img")).toHaveCSS("opacity", "1");
  await expect(p.locator(".gauge")).toHaveCount(2);
  for (const [width, height] of [
    [1440, 900],
    [1536, 864],
    [1280, 720],
    [768, 1024],
    [320, 720],
    [1366, 768],
    [1920, 1080],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await shot(p, "dashboard-" + width);
    await expect(p.locator(".legend")).toBeVisible();
    expect(
      await p
        .locator(".priorities .scroll")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBe(0);
    if (width === 1366 || width === 1280) {
      await expect(p.locator(".priorities tbody tr").first()).toBeInViewport({
        ratio: 0.99,
      });
    }
    expect(
      await p.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.getByTitle("Reparaciones", { exact: true }).click();
  await expect(p.locator("tbody tr").first()).toBeVisible();
  await shot(p, "table");
  await p
    .getByPlaceholder("Buscar orden, cliente, equipo o técnico")
    .fill("noexiste987");
  await expect(
    p.getByText("No encontramos órdenes con estos filtros"),
  ).toBeVisible();
  await p.getByPlaceholder("Buscar orden, cliente, equipo o técnico").fill("");
  await click(p, "Kanban");
  await expect(p.locator(".board button").first()).toBeVisible();
  await shot(p, "kanban");
  await click(p, "Configuración");
  await click(p, "Usar modo claro");
  await click(p, "Inicio");
  await expect(p.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(p.locator(".product video")).not.toHaveAttribute("src", /webm/);
  await shot(p, "light");
  await click(p, "Cambiar a tema oscuro");
  await shot(p, "dark");
  expect(errors).toEqual([]);
});
test("recepción, presupuesto, portal, pago mixto, entrega y garantía", async ({
  page: p,
  context,
}) => {
  await p.goto("/");
  await click(p, "Nueva reparación");
  await p.locator("select").first().selectOption({ index: 1 });
  await click(p, "Continuar");
  await p.locator("input").nth(0).fill("Apple");
  await p.locator("input").nth(1).fill("iPhone prueba");
  await click(p, "Continuar");
  await click(p, "Continuar");
  await expect(p.getByText("Describe la falla reportada.")).toBeVisible();
  await p.getByLabel("Falla reportada *").fill("Pantalla rota");
  await click(p, "Pantalla");
  await shot(p, "inspection");
  await click(p, "Continuar");
  await p
    .locator("input[type=file]")
    .setInputFiles(["public/192.png", "public/512.png"]);
  await expect(p.getByAltText("Evidencia")).toHaveCount(2);
  await p.getByRole("checkbox").last().check();
  await p.locator("textarea").fill("privada456");
  await click(p, "Continuar");
  await p.getByRole("checkbox").check();
  await click(p, "Crear orden");
  await expect(p.getByText("Constancia de recepción")).toBeVisible();
  await expect(p.locator(".receipt > svg")).toHaveAttribute("width", "130");
  await click(p, "Cerrar");
  await click(p, "Iniciar diagnóstico");
  await click(p, "Confirmar");
  await click(p, "Emitir presupuesto");
  await p.locator("textarea").fill("Cambiar pantalla");
  await p.locator("[name=labor]").fill("150");
  await p.locator("[name=cost]").fill("83.57");
  await click(p, "Confirmar");
  await expect(p.getByText("Registrar aprobación")).toBeVisible();
  await expect(p.locator("body")).not.toContainText(/S\/|privada456|83\.57/);
  await expect(p.getByAltText("Evidencia")).toHaveCount(1);
  await click(p, "Ver presupuesto de esta orden");
  await expect(p.getByRole("dialog")).toContainText("150.00");
  await expect(p.getByRole("dialog")).not.toContainText(/83\.57|Costo interno/);
  await click(p, "Cerrar");
  await shot(p, "order");
  const portal = await context.newPage();
  await portal.setViewportSize({ width: 390, height: 844 });
  const href = (await p.getByText("Abrir portal").getAttribute("href"))!;
  const result = await p.request.post("/api/track", {
    data: { token: href.split("#")[1] },
  });
  const json = await result.text();
  expect(JSON.parse(json).photos).toHaveLength(1);
  for (const k of ["cost", "83.57", "privada456", "phone", "actor", "token"])
    expect(json).not.toContain(k);
  await portal.goto(href);
  await expect(portal.getByText("Aprobar presupuesto")).toBeVisible();
  await shot(portal, "portal");
  portal.on("dialog", (d) => d.accept());
  await click(portal, "Aprobar presupuesto");
  await expect(portal.getByText("Aprobado").first()).toBeVisible();
  await p.reload();
  for (const label of [
    "Iniciar reparación",
    "Pasar a control de calidad",
    "Aprobar control de calidad",
  ]) {
    await click(p, label);
    if (label.startsWith("Aprobar")) {
      await p.getByRole("checkbox").check();
      await p.locator("[name=note]").fill("Pantalla correcta");
    }
    await click(p, "Confirmar");
  }
  await expect(p.getByText("Entregar equipo")).toBeDisabled();
  await click(p, "Registrar pago");
  await p.getByRole("checkbox").check();
  await p.locator("[name=amount]").fill("100");
  await p.locator("[name=amount2]").fill("50");
  await click(p, "Confirmar");
  await click(p, "Entregar equipo");
  await click(p, "Confirmar");
  await expect(p.getByText("Activar garantía")).toBeVisible();
  await portal.reload();
  await expect(portal.getByText(/Garantía digital hasta/)).toBeVisible();
  await p.reload();
  await expect(p.getByText("Activar garantía")).toBeVisible();
});

test("mostrador oculta importes al abrir, navegar, recargar, pulsar Esc o agotar el minuto", async ({
  page: p,
}) => {
  await p.clock.install();
  await p.goto("/");
  const pin = "74" + randomInt(100000, 999999);
  const owner = "/api/demo/owner";
  const post = (data: object) => p.request.post(owner, { data });
  const body = p.locator("body");
  const hidden = async () => {
    await expect(
      p.getByRole("button", { name: "Modo mostrador · Ver datos internos" }),
    ).toBeVisible();
    await expect(body).not.toContainText(
      /S\/|Pago registrado|Saldo por cobrar|Ganancia bruta/,
    );
  };
  const show = async () => {
    await click(p, "Modo mostrador · Ver datos internos");
    await expect(p.getByRole("dialog")).toBeVisible();
    await p.getByLabel("PIN del propietario", { exact: true }).fill(pin);
    await click(p, "Mostrar por 1 minuto");
    await expect(
      p.getByRole("button", { name: "Ocultar datos internos" }),
    ).toBeVisible();
  };
  await expect(p.getByText("Flujo de equipos")).toBeVisible();
  await p.getByLabel("Periodo").selectOption("14");
  await p.locator(".plot").hover();
  await hidden();
  await expect(p.locator(".priorities")).not.toContainText("Valeria Torres");
  await click(p, "Modo mostrador · Ver datos internos");
  await expect(p.getByLabel("Clave de activación")).toBeVisible();
  const key = await readFile(
    ".pulso/" + process.env.PULSO_FIXTURE + ".txt",
    "utf8",
  );
  expect(
    (await post({ action: "activate", key: "invalid", pin })).status(),
  ).toBe(403);
  await p.getByLabel("Clave de activación").fill(key);
  await p.getByLabel("Nuevo PIN", { exact: true }).fill(pin);
  await p.getByLabel("Confirmar nuevo PIN").fill(pin);
  await click(p, "Crear PIN");
  await expect(p.getByText(/PIN creado/)).toBeVisible();
  await expect(
    readFile(".pulso/" + process.env.PULSO_FIXTURE + ".txt"),
  ).rejects.toThrow();
  expect((await post({ action: "activate", key, pin })).status()).toBe(409);
  await p.getByLabel("PIN del propietario", { exact: true }).fill("000000");
  await click(p, "Mostrar por 1 minuto");
  await expect(p.getByRole("alert")).toContainText("incorrecta");
  await click(p, "Cancelar");
  await hidden();
  await show();
  await expect(body).toContainText("Evolución de ingresos");
  await expect(body).toContainText("S/");
  await p.keyboard.press("Escape");
  await hidden();
  await p.getByTitle("Actividad").click();
  await expect(p.getByText("Historial de actividad")).toBeVisible();
  await hidden();
  await p.getByTitle("Caja").click();
  await expect(p.getByText("Modo mostrador activo")).toBeVisible();
  await hidden();
  await click(p, "Ver datos de caja");
  await click(p, "Cancelar");
  await hidden();
  await show();
  await expect(body).toContainText("Ganancia bruta");
  await p.clock.fastForward(61000);
  await hidden();
  await show();
  await p.reload();
  await expect(p.getByText("Modo mostrador activo")).toBeVisible();
  await hidden();
  await show();
  await p.getByTitle("Inicio").click();
  await expect(p.getByText("Flujo de equipos")).toBeVisible();
  await hidden();
  await show();
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  await hidden();
  await p.getByText("Recibidos hoy", { exact: true }).first().click();
  await expect(p.getByLabel("Estado")).toHaveValue("Recibidos hoy");
  const next = "93" + randomInt(100000, 999999);
  expect((await post({ action: "change", pin, next })).ok()).toBeTruthy();
  expect((await post({ action: "unlock", pin })).status()).toBe(403);
  expect((await post({ action: "unlock", pin: next })).ok()).toBeTruthy();
  for (let i = 0; i < 5; i++)
    expect((await post({ action: "unlock", pin: "111111" })).status()).toBe(
      i === 4 ? 429 : 403,
    );
  expect((await post({ action: "unlock", pin: next })).status()).toBe(429);
});

test("el producto se repite tras dos minutos y espera a que el panel quede libre", async ({
  page: p,
}) => {
  await p.clock.install();
  await p.goto("/");
  const product = p.locator(".product");
  await expect(product).toHaveAttribute("data-pose", "moving");
  await expect(product).toHaveAttribute("data-pose", "still");
  await p.clock.fastForward(110_000);
  await expect(product).toHaveAttribute("data-pose", "still");
  await p.mouse.move(140, 120);
  await p.clock.fastForward(10_000);
  expect(await product.getAttribute("data-pose")).toBe("still");
  await p.clock.fastForward(6_000);
  await expect(product).toHaveAttribute("data-pose", "moving");
  expect(
    await product
      .locator("video")
      .evaluate((el) => (el as HTMLVideoElement).currentTime),
  ).toBeLessThan(1.25);
  await p.keyboard.press("Control+k");
  await expect(p.getByRole("dialog")).toBeVisible();
  await p.clock.fastForward(121_000);
  expect(await product.getAttribute("data-pose")).toBe("still");
  await p.keyboard.press("Escape");
  await p.clock.fastForward(16_000);
  await expect(product).toHaveAttribute("data-pose", "moving");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await expect(product).toHaveAttribute("data-pose", "still");
  await p.clock.fastForward(125_000);
  expect(await product.getAttribute("data-pose")).toBe("still");
});
test("los impulsos recorren los nodos sin reiniciar el vídeo", async ({
  page: p,
}) => {
  await p.clock.install();
  await p.goto("/");
  const product = p.locator(".product");
  const effects = () =>
    p
      .locator(".traces")
      .evaluate((svg) => svg.getAnimations({ subtree: true }).length);
  await expect(product).toHaveAttribute("data-pose", "moving");
  expect(await effects()).toBeGreaterThan(0);
  expect(
    await product
      .locator("video")
      .evaluate((el) => (el as HTMLVideoElement).currentTime),
  ).toBeGreaterThanOrEqual(1.25);
  await expect(product).toHaveAttribute("data-pose", "still");
  expect(await effects()).toBe(0);
  await p.clock.fastForward(21_000);
  expect(await effects()).toBeGreaterThan(0);
  expect(await product.getAttribute("data-pose")).toBe("still");
  await p.keyboard.press("Control+k");
  await expect(p.getByRole("dialog")).toBeVisible();
  await p.clock.fastForward(25_000);
  expect(await effects()).toBe(0);
  await p.keyboard.press("Escape");
  await p.clock.fastForward(16_000);
  expect(await effects()).toBeGreaterThan(0);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(effects).toBe(0);
  await p.clock.fastForward(25_000);
  expect(await effects()).toBe(0);
});
test("movimiento reducido, menú por teclado y respaldo del producto", async ({
  page: p,
}) => {
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.setViewportSize({ width: 390, height: 844 });
  let downloads = 0;
  p.on("request", (r) => {
    if (r.url().endsWith(".webm")) downloads++;
  });
  await p.goto("/");
  await expect(p.locator(".product[data-pose=still] img")).toBeVisible();
  expect(downloads).toBe(0);
  const menu = p.getByRole("button", { name: "Menú", exact: true });
  await menu.focus();
  await p.keyboard.press("Enter");
  await expect(p.locator("nav .current")).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await p.route("**/product/pulso.webp", (r) => r.abort());
  await p.reload();
  await expect(p.locator(".projection")).toBeVisible();
});
test("imagen fija cuando el navegador no admite WebM", async ({ page: p }) => {
  await p.addInitScript(() => {
    HTMLMediaElement.prototype.canPlayType = () => "";
  });
  await p.goto("/");
  await expect(p.locator(".product[data-pose=still] img")).toHaveJSProperty(
    "naturalWidth",
    1000,
  );
  await expect(p.locator(".product video")).not.toHaveAttribute("src", /webm/);
});
