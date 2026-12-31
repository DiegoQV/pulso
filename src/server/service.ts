import { randomBytes, randomUUID } from "node:crypto";
import { needsCost } from "@/domain/daily";
import {
  type Command,
  type Data,
  type Order,
  type Device,
  type Customer,
  next,
  day,
  balance,
  approved,
  warranty,
  money,
  active,
} from "@/domain/model";
export const owner = "Alejandro Ruiz";
export const token = () => randomBytes(32).toString("hex");
function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
function addCustomer(
  db: Data,
  entry?: Omit<Customer, "id">,
  id?: string,
  actor = owner,
) {
  check(entry, "Falta el cliente");
  check(
    !entry.dni || !db.customers.some((c) => c.id !== id && c.dni === entry.dni),
    "Este DNI ya está registrado. Busca al cliente por DNI.",
  );
  check(
    !db.customers.some(
      (c) =>
        c.id !== id &&
        c.phone.replace(/\D/g, "") === entry.phone.replace(/\D/g, ""),
    ),
    "El teléfono ya está registrado. Selecciona el cliente existente.",
  );
  const c = { ...entry, id: id || randomUUID() };
  if (id) {
    const old = db.customers.find((c) => c.id === id);
    check(old, "Cliente inexistente");
    Object.assign(old, c);
  } else db.customers.unshift(c);
  db.audit.unshift({
    title: (id ? "Cliente editado · " : "Cliente registrado · ") + entry.name,
    actor,
    at: new Date().toISOString(),
  });
  return c.id;
}
function addDevice(
  db: Data,
  customerId: string,
  entry?: Omit<Device, "id" | "customerId">,
  actor = owner,
) {
  check(
    entry && db.customers.some((c) => c.id === customerId),
    "Verifica cliente y equipo",
  );
  check(
    !entry.serial ||
      !db.devices.some(
        (d) => d.serial.toLowerCase() === entry.serial.toLowerCase(),
      ),
    "Serie o IMEI ya registrado. Selecciona el equipo existente.",
  );
  const d = { ...entry, id: randomUUID(), customerId };
  db.devices.unshift(d);
  db.audit.unshift({
    title: "Equipo registrado · " + d.brand + " " + d.model,
    actor,
    at: new Date().toISOString(),
  });
  return d.id;
}
export function execute(db: Data, c: Command, actor = owner) {
  const at = new Date().toISOString();
  if (c.type === "customer") return addCustomer(db, c.customer, c.id, actor);
  if (c.type === "device") return addDevice(db, c.customerId, c.device, actor);
  if ("key" in c) {
    check(!db.keys.includes(c.key), "Operación ya registrada");
    db.keys.push(c.key);
  }
  if (c.type === "intake") {
    const customerId =
      c.customerId || addCustomer(db, c.customer, undefined, actor);
    const deviceId = c.deviceId || addDevice(db, customerId, c.device, actor);
    check(
      db.devices.some((d) => d.id === deviceId && d.customerId === customerId),
      "El equipo no corresponde al cliente",
    );
    check(
      !db.orders.some((o) => o.deviceId === deviceId && active(o)),
      "El equipo ya tiene una orden activa",
    );
    check(c.intake.due >= day(), "La entrega no puede ser anterior al ingreso");
    const o: Order = {
      ...c.intake,
      id:
        "OT-" +
        (1 +
          Math.max(1000, ...db.orders.map((item) => Number(item.id.slice(3))))),
      deviceId,
      state: "Recibido",
      version: 0,
      events: [{ at, title: "Orden creada", actor, state: "Recibido" }],
      payments: [],
      token: token(),
      expires: Date.now() + 90 * 86400000,
    };
    db.orders.unshift(o);
    return o.id;
  }
  const o = db.orders.find((x) => x.id === c.id);
  check(o, "Orden inexistente");
  check(
    o.version === c.version,
    "La orden cambió. Actualiza antes de continuar.",
  );
  o.version++;
  if (c.type === "state") {
    check(next[o.state].includes(c.to), "Cambio de estado no permitido");
    if (c.to === "Pendiente de aprobación") {
      check(c.quote, "Completa el presupuesto");
      check(!c.quote.materials || c.quote.parts, "Describe los repuestos");
      o.quote = c.quote;
    }
    if (c.to === "Aprobado" || c.to === "Rechazado")
      check(o.quote && c.note, "Registra el medio de autorización o rechazo");
    if (c.to === "En reparación") check(approved(o), "Falta la aprobación");
    if (c.to === "Listo para entregar")
      check(c.passed && c.note, "Confirma el control de calidad");
    if (c.to === "Entregado") {
      check(balance(o) === 0, "Hay saldo pendiente");
      o.delivered ??= at;
      if (o.token && o.expires > Date.now())
        o.expires = Math.max(
          o.expires,
          Date.parse(warranty(o) || day()) + 29 * 3600000,
        );
    }
    if (c.to === "En garantía")
      check(
        warranty(o) >= day() &&
          !db.orders.some((x) => x.deviceId === o.deviceId && active(x)),
        "Garantía vencida o equipo con orden activa",
      );
    o.state = c.to;
    o.events.unshift({ at, actor, title: c.to, state: c.to, note: c.note });
  } else if (c.type === "cost") {
    check(
      o.delivered && o.quote && needsCost(o),
      "No hay costos pendientes en esta orden.",
    );
    o.quote.cost = c.cost;
    o.costPending = false;
    db.audit.unshift({ at, actor, title: "Costo verificado · " + o.id });
  } else if (c.type === "payment") {
    check(approved(o) && active(o), "La orden no admite pagos");
    const amount = c.items.reduce((s, i) => s + Math.round(i.amount * 100), 0);
    check(
      amount <= Math.round(balance(o) * 100),
      "El pago supera el saldo pendiente",
    );
    o.payments.push(...c.items.map((i) => ({ ...i, key: c.key, at })));
    o.events.unshift({
      at,
      actor,
      title: "Pago registrado · " + money(amount / 100),
      note: c.items.map((i) => i.method + " " + money(i.amount)).join(" + "),
    });
  } else if (c.type === "access") {
    o.token = c.enable ? token() : "";
    o.expires = c.enable
      ? Date.now() + Math.max(90, (o.quote?.days || 0) + 1) * 86400000
      : 0;
    o.events.unshift({
      at,
      actor,
      title: c.enable ? "Enlace renovado" : "Enlace revocado",
    });
  } else {
    check(active(o), "Orden cerrada");
    check(
      c.due >= day(o.events.at(-1)!.at),
      "La entrega es anterior al ingreso",
    );
    if (c.due !== o.due) delete o.dueTime;
    Object.assign(o, {
      due: c.due,
      priority: c.priority,
      tech: c.tech,
      tray: c.tray,
    });
    o.events.unshift({
      at,
      actor,
      title: "Asignación actualizada",
      note: [c.tech, c.tray, c.priority, c.due].join(" · "),
    });
  }
  return o.id;
}
