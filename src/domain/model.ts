import { z } from "zod";
export const states = [
  "Recibido",
  "En diagnóstico",
  "Pendiente de aprobación",
  "Aprobado",
  "Esperando repuesto",
  "En reparación",
  "Control de calidad",
  "Listo para entregar",
  "Entregado",
  "Rechazado",
  "Devuelto sin reparar",
  "En garantía",
] as const;
export type State = (typeof states)[number];
export const next: Record<State, State[]> = {
  Recibido: ["En diagnóstico", "Devuelto sin reparar"],
  "En diagnóstico": ["Pendiente de aprobación", "Devuelto sin reparar"],
  "Pendiente de aprobación": ["Aprobado", "Rechazado"],
  Aprobado: ["En reparación", "Esperando repuesto"],
  "Esperando repuesto": ["En reparación"],
  "En reparación": ["Control de calidad", "Esperando repuesto"],
  "Control de calidad": ["Listo para entregar", "En reparación"],
  "Listo para entregar": ["Entregado"],
  Entregado: ["En garantía"],
  Rechazado: ["Devuelto sin reparar"],
  "Devuelto sin reparar": [],
  "En garantía": ["En reparación"],
};
export const tests = [
  "Pantalla",
  "Táctil",
  "Cámaras",
  "Micrófono",
  "Altavoces",
  "Botones",
  "Puerto de carga",
  "Conectividad",
  "Batería",
  "Biometría",
];
export const checks = ["No comprobado", "Funcional", "Defectuoso"];
export const methods = [
  "Efectivo",
  "Yape",
  "Plin",
  "Transferencia",
  "Tarjeta",
] as const;
export const technicians = [
  "Diego Vargas",
  "Lucía Mendoza",
  "Marco Torres",
  "Andrés Ruiz",
];
const field = z.string().trim().max(500);
const required = field.min(1, "Completa los campos obligatorios");
const amount = z.number().min(0).max(999999).multipleOf(0.01);
export const documentNumber = z.string().regex(/^\d{8}$/);
export const customer = z.object({
  dni: documentNumber.optional(),
  name: required.max(80),
  phone: z
    .string()
    .regex(/^\+?[0-9 ]{7,18}$/, "Teléfono inválido")
    .refine((v) => v.replace(/\D/g, "").length >= 7, "Teléfono inválido"),
  email: z.union([z.literal(""), z.email()]),
});
export const device = z.object({
  brand: required.max(40),
  model: required.max(70),
  serial: field.max(40),
  color: field.max(40),
});
export const intake = z.object({
  service: field.optional(),
  estimate: amount.optional(),
  dueTime: z.iso.time({ precision: -1 }).optional(),
  fault: required,
  physical: field,
  notes: field,
  accessories: field,
  tech: z.enum(technicians),
  due: z.iso.date(),
  priority: z.enum(["Normal", "Alta", "Urgente"]),
  tray: field,
  tests: z.array(z.enum(checks)).length(10),
  damage: z.array(field).max(12),
  photos: z
    .array(
      z.object({
        src: z
          .string()
          .max(900000)
          .regex(/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/),
        shared: z.boolean(),
      }),
    )
    .max(4),
  accepted: z.literal(true),
});
export const quote = z.object({
  diagnosis: required,
  parts: field,
  materials: amount,
  labor: amount,
  cost: amount,
  days: z.int().min(0).max(365),
});
const edit = { id: required, version: z.int().nonnegative() };
const tender = z.object({ method: z.enum(methods), amount: amount.positive() });
export const commands = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("cost"),
    ...edit,
    cost: amount,
    pin: z.string().regex(/^[0-9]{6,12}$/),
  }),
  z.object({ type: z.literal("customer"), customer, id: field.optional() }),
  z.object({ type: z.literal("device"), customerId: required, device }),
  z.object({
    type: z.literal("intake"),
    customerId: field,
    deviceId: field,
    customer: customer.optional(),
    device: device.optional(),
    intake,
    key: z.uuid(),
  }),
  z.object({
    type: z.literal("state"),
    ...edit,
    to: z.enum(states),
    quote: quote.optional(),
    note: field.optional(),
    passed: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("payment"),
    ...edit,
    items: z.array(tender).min(1).max(2),
    key: z.uuid(),
  }),
  z.object({ type: z.literal("access"), ...edit, enable: z.boolean() }),
  z.object({
    type: z.literal("assign"),
    ...edit,
    tech: z.enum(technicians),
    tray: field,
    due: z.iso.date(),
    priority: intake.shape.priority,
  }),
]);
export type Command = z.infer<typeof commands>;
export type Customer = z.infer<typeof customer> & { id: string };
export type Device = z.infer<typeof device> & {
  id: string;
  customerId: string;
};
export type EventItem = {
  at: string;
  actor: string;
  title: string;
  note?: string;
  state?: State;
};
export type Order = z.infer<typeof intake> & {
  costPending?: boolean;
  id: string;
  deviceId: string;
  state: State;
  version: number;
  events: EventItem[];
  quote?: z.infer<typeof quote>;
  // Non-monetary summary in the counter response. Never written to storage.
  counterQuote?: { diagnosis: string; days: number; outstanding: boolean };
  payments: (z.infer<typeof tender> & { key: string; at: string })[];
  token: string;
  expires: number;
  delivered?: string;
};
export type Data = {
  customers: Customer[];
  devices: Device[];
  orders: Order[];
  stock: { name: string; count: number; min: number }[];
  audit: EventItem[];
  keys: string[];
};
export const total = (o: Order) =>
  o.quote ? Math.round((o.quote.labor + o.quote.materials) * 100) / 100 : 0;
export const paid = (o: Order) =>
  Math.round(o.payments.reduce((a, p) => a + p.amount, 0) * 100) / 100;
export const balance = (o: Order) =>
  Math.round((total(o) - paid(o)) * 100) / 100;
export const approved = (o: Order) =>
  o.events.some((e) => e.state === "Aprobado");
export const active = (o: Order) =>
  !["Entregado", "Devuelto sin reparar"].includes(o.state);
export const money = (v: number, dec = 2) =>
  "S/ " +
  v.toLocaleString("es-PE", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });
export const day = (dt: string | number = Date.now()) =>
  new Date(+new Date(dt) - 5 * 3600000).toISOString().slice(0, 10);
export const dueAt = (o: Order) =>
  Date.parse(o.due + "T" + (o.dueTime ?? "23:59") + ":59.999-05:00");
export const overdue = (o: Order, now = Date.now()) =>
  active(o) && dueAt(o) < now;
export const offset = (n: number, date = day()) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
export const date = (d: string) =>
  d.slice(0, 10).split("-").reverse().join("/");
export const time = (d: string) =>
  new Date(d).toLocaleTimeString("es-PE", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
export const warranty = (o: Order) =>
  o.delivered && (o.quote || o.counterQuote)?.days
    ? offset((o.quote || o.counterQuote)!.days, day(o.delivered))
    : "";
export type Bill = {
  parts: string;
  materials: number;
  labor: number;
  total: number;
  paid: number;
  balance: number;
};
export function publicOrder(o: Order, d: Device) {
  const q = o.quote;
  return {
    id: o.id,
    device: d.brand + " " + d.model,
    state: o.state,
    due: o.due,
    dueTime: o.dueTime,
    version: o.version,
    timeline: o.events
      .filter((e) => e.state)
      .map(({ at, state }) => ({ at, state })),
    photos: o.photos.filter((p) => p.shared).map((p) => p.src),
    quote: q
      ? {
          diagnosis: q.diagnosis,
          parts: q.parts,
          labor: q.labor,
          materials: q.materials,
          days: q.days,
        }
      : null,
    total: total(o),
    warranty: warranty(o),
  };
}
export type PublicOrder = ReturnType<typeof publicOrder>;
export const initials = (s: string) =>
  s
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("");
