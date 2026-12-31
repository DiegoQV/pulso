import {
  active,
  balance,
  paid,
  total,
  type Order,
  type Data,
  type Bill,
} from "@/domain/model";

// No historical credentials, payments, payment events or cost fields on the shared terminal.
export function counterView(data: Data): Data {
  return {
    customers: data.customers.map(({ id, name, phone, email }) => ({
      id,
      name,
      phone,
      email,
    })),
    devices: data.devices,
    stock: data.stock,
    audit: [],
    keys: [],
    orders: data.orders.map((o) => ({
      id: o.id,
      version: o.version,
      deviceId: o.deviceId,
      state: o.state,
      tech: o.tech,
      fault: o.fault,
      physical: o.physical,
      accessories: o.accessories,
      priority: o.priority,
      due: o.due,
      dueTime: o.dueTime,
      service: o.service,
      damage: o.damage,
      tests: o.tests,
      tray: o.tray,
      accepted: o.accepted,
      photos: o.photos.filter((p) => p.shared),
      notes: "",
      delivered: o.delivered,
      token: active(o) && !o.delivered ? o.token : "",
      expires: o.expires,
      events: o.events
        .filter((e) => e.state)
        .map((e) => ({
          at: e.at,
          state: e.state,
          title: e.state!,
          actor: e.actor,
        })),
      payments: [],
      counterQuote: o.quote
        ? {
            diagnosis: o.quote.diagnosis,
            days: o.quote.days,
            outstanding: balance(o) > 0,
          }
        : undefined,
    })),
  };
}

// A cashier can quote or collect only on a current ticket, not read the ledger.
export function currentBill(o: Order): Bill | null {
  if (!active(o) || o.delivered || !o.quote) return null;
  const { parts, labor, materials } = o.quote;
  return {
    parts,
    labor,
    materials,
    total: total(o),
    paid: paid(o),
    balance: balance(o),
  };
}
