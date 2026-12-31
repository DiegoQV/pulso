import { useEffect, useState } from "react";
import {
  ChartNoAxesCombined,
  Clock3,
  ListChecks,
  Wallet,
  Users,
  Package,
  LockKeyhole,
  ChevronRight,
} from "lucide-react";
import { Button, Field, ModuleTitle, type Props } from "@/components/ui";
import { dailySummary, needsCost, revenue } from "@/domain/daily";
import { day, date, money, time, type Order } from "@/domain/model";

function VerifyCost({ o, save }: { o: Order; save: Props["save"] }) {
  return (
    <details className="verify-cost">
      <summary>{o.id} · Verificar costo</summary>
      <form
        className="grid2"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          e.currentTarget.reset();
          void save({
            type: "cost",
            id: o.id,
            version: o.version,
            cost: Number(f.get("cost")),
            pin: String(f.get("pin")),
          });
        }}
      >
        <Field label="Costo directo (S/)">
          <input
            type="number"
            required
            min="0"
            max="999999"
            step="0.01"
            name="cost"
            inputMode="decimal"
          />
        </Field>
        <Field label="Confirma con tu PIN">
          <input
            type="password"
            pattern="[0-9]{6,12}"
            autoComplete="off"
            required
            name="pin"
            inputMode="numeric"
          />
        </Field>
        <Button type="submit">Guardar costo</Button>
      </form>
    </details>
  );
}

export function DailyReport({ data, go, internal, save }: Props) {
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => tick(Date.now());
    const initial = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      clearTimeout(initial);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [data]);
  const today = day(now);
  const [picked, select] = useState("");
  const selected = picked || today;
  const result = dailySummary(data.orders, selected, now);
  const cash = internal ? revenue(data.orders, selected) : null;
  const { onTime, delivered, meanWait } = result;
  return (
    <>
      <div className="between title wrap">
        <ModuleTitle icon={ChartNoAxesCombined}>Cierre diario</ModuleTitle>
        <input
          type="date"
          aria-label="Día del informe"
          value={selected}
          max={today}
          onChange={(e) => {
            const d = e.target.value;
            if (d && d <= today) select(d === today ? "" : d);
          }}
        />
      </div>
      <div className="stack report">
        <section className="card inset">
          <div className="between wrap">
            <h2 className="row">
              <Clock3 />
              {selected === today ? "Hoy" : date(selected)} ·{" "}
              {selected === today ? time(new Date(now).toISOString()) : "23:59"}{" "}
              en Lima
            </h2>
            <small>Según los estados registrados</small>
          </div>
          <dl className="day-numbers">
            {[
              ["Recepciones", result.received],
              ["Diagnósticos iniciados", result.diagnoses],
              ["Primeras entregas", delivered],
              ["Retornos por garantía", result.returns],
            ].map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p>
            {delivered
              ? onTime +
                " de " +
                delivered +
                " entregas en plazo (" +
                Math.round((onTime * 100) / delivered) +
                " %)."
              : "Todavía no hay entregas para calcular la puntualidad."}
            {meanWait !== null &&
              " Espera media hasta el diagnóstico de " + meanWait + " min."}
          </p>
          <small>
            Recepciones de los últimos días frente al periodo anterior con el
            mismo horario de corte
          </small>
          <div className="row wrap">
            {result.periods.map((p) => (
              <div className="report-period" key={p.n}>
                {p.n} días · <b>{p.current}</b> frente a {p.previous}
              </div>
            ))}
          </div>
        </section>
        <div className="report-grid">
          <section className="card inset">
            <h2 className="row">
              <ListChecks />
              Pendientes actuales
            </h2>
            <small>Acciones sugeridas para el taller hoy</small>
            {!result.todo.length && <p>Sin alertas por ahora.</p>}
            {result.todo.map(({ list, action, filter }) => (
              <div className="report-action" key={action}>
                <b>{list.length}</b>
                <div>
                  {action}
                  <div className="row wrap">
                    {list.slice(0, 3).map((o) => (
                      <button
                        className="code"
                        key={o.id}
                        onClick={() => go(o.id)}
                      >
                        {o.id}
                        <ChevronRight size={14} />
                      </button>
                    ))}
                    {list.length > 3 && (
                      <button
                        className="code"
                        onClick={() =>
                          go("Reparaciones", filter ?? list[0].state)
                        }
                      >
                        Ver todas
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </section>
          <section className="card inset">
            <h2 className="row">
              <Users />
              Carga por responsable
            </h2>
            <small>Según la asignación actual de las órdenes del día</small>
            {result.team.length > 0 ? (
              <>
                <div className="day-team">
                  <small>Técnico</small>
                  <small>Ingresos de equipos</small>
                  <small>Entregas</small>
                </div>
                {result.team.map(([name, s]) => (
                  <div className="day-team" key={name}>
                    <b>{name}</b>
                    <span>{s.assigned}</span>
                    <span>{s.deliveries}</span>
                  </div>
                ))}
              </>
            ) : (
              <p>Sin recepciones ni entregas registradas.</p>
            )}
          </section>
        </div>
        {cash ? (
          <div className="report-grid">
            <section className="card inset">
              <h2 className="row">
                <Wallet />
                Cierre privado
              </h2>
              <p className="between">
                Cobrado en el día <b>{money(cash.collected)}</b>
              </p>
              <p className="between">
                Valor de las entregas <b>{money(cash.value)}</b>
              </p>
              <p className="between">
                Costos registrados <b>{money(cash.cost)}</b>
              </p>
              <hr />
              <p className="between">
                Ganancia bruta en entregas{" "}
                <b>
                  {cash.pending ? "Pendiente" : money(cash.value - cash.cost)}
                </b>
              </p>
              {cash.pending > 0 && (
                <>
                  <small className="amber">
                    Confirma los costos, incluso si son cero.
                  </small>
                  {data.orders
                    .filter(
                      (o) =>
                        o.delivered &&
                        day(o.delivered) === selected &&
                        needsCost(o) &&
                        o.quote,
                    )
                    .map((o) => (
                      <VerifyCost key={o.id} o={o} save={save} />
                    ))}
                </>
              )}
            </section>
            <section className="card inset">
              <h2 className="row">
                <Package />
                Servicios entregados
              </h2>
              <small>Cantidad y ganancia bruta por servicio</small>
              {!cash.services.length && (
                <p>Sin servicios entregados en esta fecha.</p>
              )}
              {cash.services.map((s) => (
                <p className="between" key={s.name}>
                  {s.name} × {s.count}
                  <b>{s.pending ? "Pendiente" : money(s.gross)}</b>
                </p>
              ))}
              {cash.parts.length > 0 && (
                <>
                  <hr />
                  <p>Repuestos mencionados en presupuestos entregados</p>
                  {cash.parts.map(([part, n]) => (
                    <small key={part}>
                      {part} · {n}
                    </small>
                  ))}
                </>
              )}
            </section>
          </div>
        ) : (
          <small className="row">
            <LockKeyhole size={14} />
            El cierre financiero requiere el PIN del propietario.
          </small>
        )}
      </div>
    </>
  );
}
