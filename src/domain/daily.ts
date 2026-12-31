import {
  active,
  day,
  dueAt,
  overdue,
  total,
  type Order,
  type State,
} from "./model";

// A warranty return can lead to several handovers of the same repair.
// Count revenue once, on the first delivery, and never infer costs from a blank.
export const needsCost = (o: Order) =>
  !o.quote || (o.costPending ?? o.quote.cost === 0);

export function revenue(orders: Order[], date: string) {
  let value = 0,
    cost = 0,
    collected = 0,
    pending = 0;
  const byService = new Map<
    string,
    { count: number; gross: number; pending: number }
  >();
  const parts = new Map<string, number>();
  for (const o of orders) {
    for (const p of o.payments)
      if (!date || day(p.at) === date) collected += Math.round(p.amount * 100);
    if (!o.delivered || (date && day(o.delivered) !== date)) continue;
    const price = Math.round(total(o) * 100);
    value += price;
    const name = o.service?.trim().toLowerCase() || "Sin clasificar";
    const entry = byService.get(name) ?? { count: 0, gross: 0, pending: 0 };
    entry.count++;
    if (needsCost(o)) {
      pending++;
      entry.pending++;
    } else {
      const expense = Math.round(o.quote!.cost * 100);
      cost += expense;
      entry.gross += price - expense;
    }
    byService.set(name, entry);
    const part = o.quote?.parts.trim().toLowerCase();
    if (part) parts.set(part, (parts.get(part) ?? 0) + 1);
  }
  return {
    value: value / 100,
    cost: cost / 100,
    collected: collected / 100,
    pending,
    services: Array.from(byService, ([name, v]) => ({
      name,
      ...v,
      gross: v.gross / 100,
    })).sort((a, b) => b.count - a.count),
    parts: [...parts].sort((a, b) => b[1] - a[1]),
  };
}

export function dailySummary(orders: Order[], date: string, now: number) {
  const start = Date.parse(date + "T00:00:00-05:00");
  const end = Math.min(now, start + 86_400_000 - 1);
  const periods = [7, 30].map((n) => ({ n, current: 0, previous: 0 }));
  const team = new Map<string, { assigned: number; deliveries: number }>();
  let received = 0,
    diagnoses = 0,
    delivered = 0,
    onTime = 0,
    returns = 0;
  const references: number[] = [];
  for (const o of orders) {
    const events = o.events.filter((e) => e.state && Date.parse(e.at) <= end);
    const during = (s: State) =>
      events.some((e) => e.state === s && Date.parse(e.at) >= start);
    const first = events.find((e) => e.state === "Recibido");
    if (first) {
      const at = Date.parse(first.at);
      if (at >= start) received++;
      for (const p of periods) {
        const span = p.n * 86_400_000;
        if (at >= start + 86_400_000 - span) p.current++;
        else if (at >= start + 86_400_000 - 2 * span && at <= end - span)
          p.previous++;
      }
    }
    if (during("En diagnóstico")) {
      diagnoses++;
      const began = events.find((e) => e.state === "En diagnóstico")!;
      if (first && Date.parse(began.at) >= Date.parse(first.at))
        references.push(Date.parse(began.at) - Date.parse(first.at));
    }
    if (during("En garantía")) returns++;
    const stats = team.get(o.tech) ?? { assigned: 0, deliveries: 0 };
    if (first && Date.parse(first.at) >= start) stats.assigned++;
    if (
      o.delivered &&
      Date.parse(o.delivered) >= start &&
      Date.parse(o.delivered) <= end
    ) {
      delivered++;
      stats.deliveries++;
      if (Date.parse(o.delivered) <= dueAt(o)) onTime++;
    }
    if (stats.assigned || stats.deliveries) team.set(o.tech, stats);
  }
  const open = orders.filter(active);
  const late = open.filter((o) => overdue(o, now));
  const todo = [
    {
      list: late.sort((a, b) => dueAt(a) - dueAt(b)),
      filter: "Atrasadas",
      action: "Reprograma las entregas vencidas y avisa a los clientes.",
    },
    {
      list: open
        .filter((o) => o.state === "Recibido")
        .sort((a, b) => dueAt(a) - dueAt(b)),
      action: "Asigna un turno para iniciar el diagnóstico.",
    },
    {
      list: open.filter((o) => o.state === "Pendiente de aprobación"),
      action: "Consulta si el cliente aprueba el presupuesto.",
    },
    {
      list: open.filter((o) => o.state === "Esperando repuesto"),
      action: "Confirma con el proveedor la llegada del repuesto.",
    },
    {
      list: open.filter((o) => o.state === "Listo para entregar"),
      action: "Coordina el recojo de los equipos listos.",
    },
  ].filter((item) => item.list.length);
  return {
    received,
    diagnoses,
    delivered,
    onTime,
    returns,
    periods,
    todo,
    team: [...team],
    meanWait: references.length
      ? Math.round(
          references.reduce((s, t) => s + t, 0) / references.length / 60000,
        )
      : null,
  };
}
