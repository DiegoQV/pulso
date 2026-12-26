import { day, offset, type Order, type State } from "./model";

type History = {
  events: Pick<Order["events"][number], "at" | "state">[];
  payments: Pick<Order["payments"][number], "at" | "amount">[];
};

const dayMs = 86_400_000;

// The workshop uses Lima local dates (UTC−05:00), regardless of the browser's zone.
export function workshopMetrics(
  orders: History[],
  internal: boolean,
  now: number,
  period: number,
) {
  const today = day(now);
  const midnight = Date.parse(today + "T00:00:00-05:00");
  const yesterday = now - dayMs;
  const days = Array.from({ length: period * 2 }, (_, i) => ({
    d: offset(i - period * 2 + 1, today),
    current: 0,
    delivered: 0,
  }));
  const history = orders.map((order) =>
    order.events.flatMap(({ state, at }) =>
      state ? [{ state, at: Date.parse(at) }] : [],
    ),
  );
  const firstDay = midnight - (days.length - 1) * dayMs;
  const partial = Array<number>(7).fill(0);
  let hasHistory = false;
  function add(at: number, amount: number, delivery = false) {
    if (at > now || at < firstDay) return;
    const entry = days[Math.floor((at - firstDay) / dayMs)];
    if (!entry) return;
    if (delivery) entry.delivered++;
    else {
      entry.current += amount;
      const ago = Math.ceil((midnight - at) / dayMs);
      if (ago < 7 && at <= now - ago * dayMs) partial[6 - ago] += amount;
    }
  }
  for (const events of history) {
    for (const event of events) {
      if (event.at <= yesterday) hasHistory = true;
      if (!internal && event.state === "Recibido") add(event.at, 1);
      if (!internal && event.state === "Entregado") add(event.at, 1, true);
    }
  }
  if (internal) {
    for (const order of orders) {
      for (const p of order.payments) {
        // Sum in céntimos to avoid false changes from rounding.
        const at = Date.parse(p.at);
        if (at <= yesterday) hasHistory = true;
        add(at, Math.round(p.amount * 100));
      }
    }
    for (let i = 0; i < partial.length; i++) partial[i] /= 100;
    for (const d of days) d.current /= 100;
  }
  // A repair contributes its most recent state up to the cutoff, even if it
  // was delivered or reopened later. Events without a state never count.
  function snapshot(until: number) {
    let active = 0,
      ready = 0,
      pending = 0;
    for (const events of history) {
      let state: State | undefined;
      let last = -Infinity;
      for (const e of events) {
        if (e.at <= until && e.at > last) {
          last = e.at;
          state = e.state;
        }
      }
      if (!state || state === "Entregado" || state === "Devuelto sin reparar")
        continue;
      active++;
      if (state === "Listo para entregar") ready++;
      if (state === "Pendiente de aprobación") pending++;
    }
    return [active, ready, pending];
  }
  const states = partial.map((_, i) => snapshot(now - (6 - i) * dayMs));
  const current = [partial[6], ...states[6]];
  const previous = hasHistory ? [partial[5], ...states[5]] : null;
  // The two sparklines compare the same part of each day. The main chart
  // keeps full closed days and the partial current day.
  const spark = partial.map((volume, i) => [volume, states[i][0]]);
  return { today, days, current, previous, spark };
}

export function variation(current: number, previous: number | undefined) {
  if (previous === undefined) return { label: "Sin referencia", direction: 0 };
  if (current === previous) return { label: "Sin cambios", direction: 0 };
  if (previous === 0) return { label: "Sin referencia", direction: 0 };
  const diff = current - previous;
  const change = Math.round((100 * Math.abs(diff)) / previous);
  return {
    label: change === 0 ? "<1%" : change + "%",
    direction: Math.sign(diff),
  };
}
