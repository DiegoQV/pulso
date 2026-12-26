import { test, expect } from "@playwright/test";
import { variation, workshopMetrics } from "../src/domain/dashboard";
import type { State } from "../src/domain/model";

const local = (d: number, t: string) => `2026-12-${d}T${t}-05:00`;
const morning = Date.parse(local(26, "07:19:00"));
const event = (d: number, t: string, state: State) => ({
  at: local(d, t),
  state,
});

test("a las 07:19 las recepciones de ayer por la tarde no producen una caída", () => {
  const { current, previous, days, spark } = workshopMetrics(
    [
      { events: [event(24, "16:00", "Recibido")], payments: [] },
      { events: [event(25, "07:19:01", "Recibido")], payments: [] },
      { events: [event(25, "16:00", "Recibido")], payments: [] },
    ],
    false,
    morning,
    7,
  );
  expect(current).toEqual([0, 3, 0, 0]);
  expect(previous).toEqual([0, 1, 0, 0]);
  expect(days.at(-2)?.current).toBe(2);
  expect(spark.at(-2)).toEqual([0, 1]);
  expect(variation(current[0], previous?.[0])).toEqual({
    label: "Sin cambios",
    direction: 0,
  });
});
test("corte de Lima incluye medianoche y el instante exacto, respeta reaperturas", () => {
  const { current, previous } = workshopMetrics(
    [
      {
        events: [
          event(25, "08:00", "Entregado"),
          event(25, "06:00", "Listo para entregar"),
          event(26, "07:00", "En garantía"),
        ],
        payments: [],
      },
      {
        events: [
          event(25, "07:19", "Pendiente de aprobación"),
          event(26, "07:19:01", "Aprobado"),
        ],
        payments: [],
      },
      { events: [event(26, "00:00", "Recibido")], payments: [] },
      {
        events: [
          event(25, "07:19", "Recibido"),
          event(26, "05:46", "Devuelto sin reparar"),
        ],
        payments: [],
      },
      {
        events: [{ at: "2026-12-26T12:19:00Z", state: "Recibido" }],
        payments: [],
      },
    ],
    false,
    morning,
    30,
  );
  expect(previous).toEqual([1, 3, 1, 1]);
  expect(current).toEqual([2, 4, 0, 1]);
  expect(variation(0, 1)).toEqual({ label: "100%", direction: -1 });
});
test("los cobros comparan céntimos hasta la misma hora y quedan fuera del mostrador", () => {
  const orders = [
    {
      events: [event(24, "12:00", "Recibido")],
      payments: [
        { at: local(25, "07:19"), amount: 10.3 },
        { at: local(25, "12:00"), amount: 600 },
        { at: local(26, "00:00"), amount: 10.1 },
        { at: local(26, "07:19"), amount: 0.2 },
        { at: local(26, "07:19:01"), amount: 500 },
      ],
    },
  ];
  const metrics = workshopMetrics(orders, true, morning, 14);
  expect(metrics.current[0]).toBe(10.3);
  expect(metrics.previous?.[0]).toBe(10.3);
  expect(metrics.days.at(-2)?.current).toBe(610.3);
  expect(metrics.days.at(-1)?.current).toBe(10.3);
  expect(workshopMetrics(orders, false, morning, 14).current[0]).toBe(0);
});
test("un taller sin histórico o con base cero no inventa porcentajes", () => {
  const m = workshopMetrics(
    [{ events: [event(26, "06:30", "Recibido")], payments: [] }],
    false,
    morning,
    7,
  );
  expect(m.previous).toBeNull();
  expect(variation(1, m.previous?.[0]).label).toBe("Sin referencia");
  expect(variation(2, 0).label).toBe("Sin referencia");
  expect(variation(0, 0).label).toBe("Sin cambios");
});
