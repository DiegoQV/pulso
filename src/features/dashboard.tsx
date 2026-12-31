import { useEffect, useState } from "react";
import { variation, workshopMetrics } from "@/domain/dashboard";
import { SignalHeader, Gauge } from "@/components/signal";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import {
  Wallet,
  Mic,
  PackagePlus,
  Wrench,
  PackageCheck,
  FileClock,
  Activity,
  ChartSpline,
  Layers3,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Check,
  Clock3,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  TriangleAlert,
  Boxes,
  ChartNoAxesCombined,
  ReceiptText,
} from "lucide-react";
import {
  day,
  date,
  time,
  money,
  balance,
  active,
  overdue,
  approved,
  total,
  states,
  type Data,
  type Order,
} from "@/domain/model";
import { PhotoScan } from "./scan";
import { revenue } from "@/domain/daily";
import {
  Avatar,
  ModuleTitle,
  Empty,
  DeviceIcon,
  More,
  Badge,
  Priority,
  info,
  type Go,
  type Props,
} from "@/components/ui";
export const priority = (o: Order) =>
  active(o) && (o.priority !== "Normal" || o.due <= day());
export function activity(data: Data) {
  return data.orders
    .flatMap((o) => o.events.map((e) => ({ ...e, o })))
    .sort((a, b) => b.at.localeCompare(a.at));
}
export function Feed({
  data,
  go,
  internal,
  small = false,
}: {
  data: Data;
  go: Go;
  internal: boolean;
  small?: boolean;
}) {
  const rows = activity(data).filter((e) => internal || e.state);
  const [now] = useState(() => Date.now());
  return (
    <div className="feed">
      {(small ? rows.slice(0, 5) : rows).map(
        ({ at, o, title, actor, state, note }, i) => {
          const mins = Math.max(0, Math.floor((now - Date.parse(at)) / 60000));
          const [Icon, tone] =
            !state && title.startsWith("Pago")
              ? ([Wallet, "green"] as const)
              : state === "Recibido"
                ? ([Plus, "blue"] as const)
                : state === "Entregado"
                  ? ([PackageCheck, "violet"] as const)
                  : state === "Listo para entregar"
                    ? ([Check, "green"] as const)
                    : state === "Aprobado"
                      ? ([ClipboardCheck, "green"] as const)
                      : state === "Pendiente de aprobación"
                        ? ([ReceiptText, "amber"] as const)
                        : ([Wrench, "blue"] as const);
          return (
            <button key={i} onClick={() => go(o.id)}>
              <span className={"tile " + tone}>
                <Icon />
              </span>
              <span className="grow">
                <b>
                  {state === "Recibido"
                    ? "Nueva reparación"
                    : state === "Entregado"
                      ? "Equipo entregado"
                      : state === "Aprobado"
                        ? "Presupuesto aprobado"
                        : internal
                          ? title
                          : state}
                </b>
                <small>
                  <span className="order-no">{o.id}</span> ·{" "}
                  {info(data, o).model}
                  {internal &&
                    !small &&
                    " · " + actor + (note ? " · " + note : "")}
                </small>
              </span>
              <time dateTime={at} title={date(day(at)) + " · " + time(at)}>
                {small
                  ? mins < 60
                    ? mins + " min"
                    : mins < 1440
                      ? Math.floor(mins / 60) + " h"
                      : Math.floor(mins / 1440) + " d"
                  : date(day(at)) + " · " + time(at)}
              </time>
            </button>
          );
        },
      )}
      {!rows.length && <Empty />}
    </div>
  );
}
export function payments(data: Data) {
  return data.orders
    .flatMap((o) => o.payments.map((p) => ({ ...p, o })))
    .sort((a, b) => b.at.localeCompare(a.at));
}
export function Dashboard({ data, go, internal, canReceive }: Props) {
  const [period, setPeriod] = useState(7);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const update = () => setNow(Date.now());
    const first = window.setTimeout(update, 0);
    const id = window.setInterval(update, 15_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", update);
    };
  }, [data]);
  const os = data.orders;
  const { today, days, current, previous, spark } = workshopMetrics(
    os,
    internal,
    now,
    period,
  );
  const cutoff = time(new Date(now).toISOString());
  const series = days.slice(period).map(({ d, current, delivered }, i) => ({
    label: new Date(d + "T12:00Z")
      .toLocaleDateString("es-PE", {
        weekday: period === 7 ? "short" : undefined,
        day: "numeric",
        month: period === 7 ? undefined : "short",
      })
      .replace(".", "")
      .replace(/^./, (s) => s.toUpperCase()),
    current,
    previous: internal ? days[i].current : delivered,
  }));
  const sum = series.reduce((a, r) => a + r.current, 0);
  const firstLabel = internal ? "Este periodo" : "Recibidos";
  const secondLabel = internal ? "Anterior" : "Entregados";
  const rows = os.filter(priority).sort((a, b) => a.due.localeCompare(b.due));
  const late = os.filter((o) => overdue(o, now));
  return (
    <>
      <SignalHeader today={today} />
      <div className="mobile-reception">
        {canReceive && (
          <button
            className="quick-voice"
            onClick={() => go("Nueva reparación", "voz")}
          >
            <Mic />
            Dictar recepción
          </button>
        )}
        <PhotoScan orders={os} onRead={(id) => go(id)} />
      </div>
      <div className="metrics">
        {[
          internal ? "Ingresos de hoy" : "Recibidos hoy",
          "Reparaciones activas",
          "Listos para entregar",
          "Presupuestos pendientes",
        ].map((label, i) => {
          const Icon = [
            internal ? Wallet : PackagePlus,
            Wrench,
            PackageCheck,
            FileClock,
          ][i];
          const vals = spark.map((values) => values[i]);
          const v = current[i];
          const reference = previous?.[i];
          const { label: change, direction: diff } = variation(v, reference);
          // Small daily intake counts are easier to interpret in units.
          const units =
            !internal &&
            i === 0 &&
            reference !== undefined &&
            reference > 0 &&
            reference < 5 &&
            v !== reference
              ? Math.abs(v - reference)
              : 0;
          const comparison =
            reference === undefined
              ? "Sin historial para comparar con ayer"
              : "Ayer a las " +
                cutoff +
                " en Lima · " +
                (internal && i === 0 ? money(reference) : reference);
          const tone = ["blue", "violet", "green", "amber"][i];
          const trend =
            diff === 0
              ? "gray"
              : (i === 3 ? diff < 0 : diff > 0)
                ? "green"
                : "red";
          return (
            <button
              key={i}
              className={
                "card metric " +
                tone +
                (internal && i === 0 ? " financial" : "")
              }
              onClick={() =>
                i
                  ? go("Reparaciones", ["", "Activas", states[7], states[2]][i])
                  : internal
                    ? go("Caja", today)
                    : go("Reparaciones", "Recibidos hoy")
              }
            >
              <span className="row">
                <span className="tile">
                  <Icon />
                </span>
                {label}
              </span>
              <strong>
                {i || !internal ? (
                  v
                ) : (
                  <>
                    <span>S/ </span>
                    {money(v).slice(3)}
                  </>
                )}
              </strong>
              <span className="row delta" title={comparison}>
                <span className="sr-only">
                  {comparison}. {diff > 0 ? "Subió" : diff < 0 ? "Bajó" : ""}
                </span>
                <b className={trend}>
                  {diff > 0 ? (
                    <ArrowUpRight />
                  ) : diff < 0 ? (
                    <ArrowDownRight />
                  ) : null}
                  {units
                    ? units + (units === 1 ? " equipo" : " equipos")
                    : change}
                </b>
                {reference !== undefined && (
                  <span className="cutoff" aria-hidden="true">
                    ayer {cutoff}
                  </span>
                )}
              </span>
              {i >= 2 ? (
                <Gauge value={v} total={current[1]} />
              ) : (
                <div className="spark" aria-hidden="true">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    minHeight={1}
                    minWidth={1}
                  >
                    <AreaChart
                      data={vals.map((v) => ({ v }))}
                      margin={{ left: 1, right: 6, bottom: 3, top: 6 }}
                    >
                      <defs>
                        <linearGradient id={tone} x1="0" y1="0" x2="0" y2="1">
                          <stop
                            offset="0"
                            stopColor="currentColor"
                            stopOpacity={0.22}
                          />
                          <stop
                            offset="1"
                            stopColor="currentColor"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <YAxis hide domain={["dataMin - 1", "dataMax"]} />
                      <Area
                        type="monotone"
                        dataKey="v"
                        isAnimationActive={false}
                        stroke="currentColor"
                        strokeWidth={2.25}
                        dot={({ cx, cy, index }) =>
                          index === 6 ? (
                            <g key={index} fill="currentColor">
                              <circle cx={cx} cy={cy} r={5.8} opacity={0.18} />
                              <circle cx={cx} cy={cy} r={3} />
                            </g>
                          ) : (
                            <g key={index} />
                          )
                        }
                        fill={"url(#" + tone + ")"}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </button>
          );
        })}
      </div>
      <div className="panels">
        <section
          className="card revenue"
          key={internal ? "financial" : "operations"}
        >
          <div className="between">
            <h2 className="row">
              <ChartSpline />
              {internal ? "Evolución de ingresos" : "Flujo de equipos"}
            </h2>
            <div className="period">
              <select
                className="compact"
                aria-label="Periodo"
                value={period}
                onChange={(e) => setPeriod(+e.target.value)}
              >
                {[7, 14, 30].map((n) => (
                  <option key={n} value={n}>
                    Últimos {n} días
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden size={15} />
            </div>
          </div>
          <div className="between totals">
            <strong>
              {internal ? (
                <>
                  <span>S/ </span>
                  {money(sum).slice(3)}
                </>
              ) : (
                <>
                  {sum}{" "}
                  <span className="flow-label">
                    {sum === 1 ? "recepción" : "recepciones"}
                  </span>
                </>
              )}
            </strong>
            <div className="legend">
              <span />
              {firstLabel}
              <span />
              {secondLabel}
            </div>
          </div>
          <div className="plot">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={1}
              minHeight={1}
            >
              <AreaChart
                data={series}
                margin={{ left: 0, top: 12, right: 18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0"
                      stopColor="var(--chart)"
                      stopOpacity={0.22}
                    />
                    <stop
                      offset="1"
                      stopColor="var(--chart)"
                      stopOpacity={0.015}
                    />
                  </linearGradient>
                  <linearGradient id="deliveries" x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="var(--previous)" stopOpacity={0.09} />
                    <stop
                      offset="1"
                      stopColor="var(--previous)"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--grid)"
                  strokeDasharray="4 5"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={10}
                  minTickGap={18}
                  tick={{ fill: "var(--soft)", fontSize: 12 }}
                />
                <YAxis
                  width={internal ? 62 : 36}
                  tickCount={5}
                  interval={0}
                  allowDecimals={false}
                  tick={({ x, y, payload }) => (
                    <text
                      x={x}
                      y={y}
                      textAnchor="end"
                      dominantBaseline="middle"
                      fill="var(--soft)"
                      fontSize={12}
                    >
                      {internal ? money(payload.value, 0) : payload.value}
                    </text>
                  )}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={12}
                />
                <Tooltip
                  cursor={{ stroke: "var(--soft)", strokeDasharray: "3 4" }}
                  content={({ active, label, payload }) =>
                    active && payload?.length ? (
                      <div className="chart-tip">
                        <b>{label}</b>
                        {[...payload]
                          .sort(
                            (a, b) =>
                              Number(b.dataKey === "current") -
                              Number(a.dataKey === "current"),
                          )
                          .map((item) => (
                            <div key={String(item.dataKey)} className="row">
                              <i style={{ background: item.color }} />
                              {item.name}
                              <strong>
                                {internal
                                  ? money(Number(item.value))
                                  : String(item.value)}
                              </strong>
                            </div>
                          ))}
                      </div>
                    ) : null
                  }
                />
                <Area
                  type="monotone"
                  dataKey="previous"
                  name={secondLabel}
                  stroke="var(--previous)"
                  strokeWidth={2}
                  strokeDasharray="6 5"
                  fill="url(#deliveries)"
                  activeDot={{ r: 4, fill: "var(--previous)" }}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="current"
                  name={firstLabel}
                  stroke="var(--chart)"
                  fill="url(#sky)"
                  strokeWidth={2.6}
                  dot={({ cx, cy, index }) =>
                    index === series.length - 1 ? (
                      <g key={index} fill="var(--chart)">
                        <circle cx={cx} cy={cy} r={8} opacity=".16" />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={5}
                          stroke="var(--surface)"
                          strokeWidth={2}
                        />
                      </g>
                    ) : period === 7 ? (
                      <circle
                        key={index}
                        cx={cx}
                        cy={cy}
                        r={3.6}
                        fill="var(--surface)"
                        stroke="var(--chart)"
                        strokeWidth={2}
                      />
                    ) : (
                      <g key={index} />
                    )
                  }
                  activeDot={{ r: 6, fill: "var(--chart)" }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="card recent">
          <div className="between">
            <h2 className="row">
              <Activity />
              Actividad reciente
            </h2>
            <More action={() => go("Actividad")} label="Ver todo" />
          </div>
          <Feed data={data} go={go} internal={internal} small />
        </section>
      </div>
      <section className="card priorities">
        <div className="between inset">
          <h2 className="row">
            <Layers3 />
            Órdenes prioritarias <span className="count">{rows.length}</span>
          </h2>
          <More action={() => go("Reparaciones", "Prioritarias")} />
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Orden",
                  "Equipo",
                  internal ? "Cliente" : "Prioridad",
                  "Estado",
                  "Técnico",
                  "Entrega",
                  "",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 5).map((o) => {
                const { d, c, model } = info(data, o);
                return (
                  <tr key={o.id} onClick={() => go(o.id)}>
                    <td>
                      <button className="code">{o.id}</button>
                    </td>
                    <td>
                      <div className="row">
                        <DeviceIcon brand={d.brand} />
                        <b>{model}</b>
                      </div>
                    </td>
                    <td>
                      {internal ? c.name : <Priority value={o.priority} />}
                    </td>
                    <td>
                      <Badge state={o.state} />
                    </td>
                    <td>
                      <div className="row">
                        <Avatar name={o.tech} />
                        {o.tech}
                      </div>
                    </td>
                    <td>
                      <span
                        className={
                          "row due " +
                          (overdue(o, now)
                            ? "red"
                            : o.due === today
                              ? "amber"
                              : "gray")
                        }
                        title={date(o.due)}
                      >
                        <Clock3 size={14} />
                        {overdue(o, now)
                          ? "Atrasada"
                          : o.due === today
                            ? "Hoy"
                            : date(o.due)}
                      </span>
                    </td>
                    <td>
                      <ChevronRight size={16} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty text="Todo al día" />}
      </section>
      <div className="panels foot">
        <section className="card inset">
          <div className="between">
            <h2 className="row">
              <ChartNoAxesCombined />
              Rendimiento operativo
            </h2>
            <More label="Cierre diario" action={() => go("Cierre diario")} />
          </div>
          <p>
            Órdenes entregadas{" "}
            <b>{os.filter((o) => o.state === "Entregado").length}</b> de{" "}
            {os.length}
          </p>
          {internal ? (
            <p>
              Saldo por cobrar{" "}
              <b>
                {money(os.filter(approved).reduce((s, o) => s + balance(o), 0))}
              </b>
            </p>
          ) : (
            <p>
              Con entrega prevista para hoy{" "}
              <b>{os.filter((o) => active(o) && o.due === today).length}</b>
            </p>
          )}
          <button
            className="row red"
            onClick={() => go("Reparaciones", "Atrasadas")}
          >
            <TriangleAlert size={16} />
            {late.length} órdenes atrasadas
          </button>
        </section>
        <section className="card inset">
          <div className="between">
            <h2 className="row">
              <Boxes />
              Stock bajo
            </h2>
            <More label="Ver inventario" action={() => go("Inventario")} />
          </div>
          {data.stock
            .filter((s) => s.count < s.min)
            .map((s) => (
              <p className="between" key={s.name}>
                {s.name}
                <b className="amber">{s.count} uds.</b>
              </p>
            ))}
        </section>
      </div>
    </>
  );
}
export function Cash({ data, filter, go }: Props) {
  const [d, setD] = useState(filter);
  const ps = payments(data).filter((p) => !d || day(p.at) === d);
  const os = data.orders;
  const summary = revenue(os, d);
  return (
    <>
      <div className="between title">
        <ModuleTitle icon={Wallet}>Caja</ModuleTitle>
        <input
          type="date"
          aria-label="Fecha"
          value={d}
          onChange={(e) => setD(e.target.value)}
        />
      </div>
      <section className="card inset">
        <h2 className="row">
          <ChartNoAxesCombined />
          {d ? "Cierre del " + date(d) : "Resumen acumulado"}
        </h2>
        <dl className="cash-summary">
          <div>
            <dt>Valor de entregas</dt>
            <dd>{money(summary.value)}</dd>
          </div>
          <div>
            <dt>Costos registrados</dt>
            <dd>{money(summary.cost)}</dd>
          </div>
          <div>
            <dt>Ganancia bruta en entregas</dt>
            <dd className="green">
              {summary.pending
                ? "Por verificar"
                : money(summary.value - summary.cost)}
            </dd>
          </div>
        </dl>
        {summary.pending > 0 && (
          <small className="amber">
            Falta verificar costos de {summary.pending} entregas. El margen
            queda pendiente.
          </small>
        )}
        {!d && (
          <p>
            Presupuestos emitidos ·{" "}
            {money(os.reduce((s, o) => s + total(o), 0))} · Por cobrar ·{" "}
            {money(os.filter(approved).reduce((s, o) => s + balance(o), 0))}
          </p>
        )}
      </section>
      <section className="card inset">
        <div className="between">
          <h2>
            Cobros {d ? date(d) : "históricos"} ·{" "}
            {money(ps.reduce((s, p) => s + p.amount, 0))}
          </h2>
          {d && (
            <button className="code" onClick={() => setD("")}>
              Ver todos
            </button>
          )}
        </div>
        {ps.map((p, i) => (
          <button
            className="listrow cash-entry"
            key={i}
            onClick={() => go(p.o.id)}
          >
            <b className="code">{p.o.id}</b>
            <span>
              {date(day(p.at))} · {time(p.at)} · {p.method}
            </span>
            <b>{money(p.amount)}</b>
          </button>
        ))}
        {!ps.length && <Empty text="Sin cobros en esta fecha" />}
      </section>
    </>
  );
}
