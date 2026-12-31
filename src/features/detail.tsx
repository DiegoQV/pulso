import { useState } from "react";
import { api } from "@/lib/api";
import { needsCost } from "@/domain/daily";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Printer,
  History,
  ClipboardList,
  ExternalLink,
  Copy,
  ShieldCheck,
  Wallet,
  Pencil,
  Smartphone,
  Eye,
} from "lucide-react";
import {
  next,
  date,
  time,
  day,
  initials,
  total,
  money,
  balance,
  paid,
  approved,
  type Bill,
  active,
  overdue,
  warranty,
  methods,
  technicians,
  tests,
  type State,
  type Order,
  type Command,
} from "@/domain/model";
import {
  Badge,
  Priority,
  Button,
  Field,
  Logo,
  Modal,
  info,
  type Props,
} from "@/components/ui";
function Assignment({ o }: { o: Order }) {
  return (
    <div className="grid2">
      <Field label="Responsable">
        <select name="tech" defaultValue={o.tech}>
          {technicians.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      <Field label="Entrega">
        <input type="date" required name="due" defaultValue={o.due} />
      </Field>
      <Field label="Prioridad">
        <select name="priority" defaultValue={o.priority}>
          <option>Normal</option>
          <option>Alta</option>
          <option>Urgente</option>
        </select>
      </Field>
      <Field label="Ubicación">
        <input name="tray" defaultValue={o.tray} />
      </Field>
    </div>
  );
}
function Amount({
  label,
  name,
  value,
  min = 0,
}: {
  label: string;
  name: string;
  value?: number;
  min?: number;
}) {
  return (
    <Field label={label}>
      <input
        name={name}
        required
        type="number"
        min={min}
        max="999999"
        step=".01"
        defaultValue={value}
      />
    </Field>
  );
}
const actions: Partial<Record<State, string>> = {
  "En diagnóstico": "Iniciar diagnóstico",
  "Pendiente de aprobación": "Emitir presupuesto",
  Aprobado: "Registrar aprobación",
  Rechazado: "Registrar rechazo",
  "Esperando repuesto": "Esperar repuesto",
  "En reparación": "Iniciar reparación",
  "Control de calidad": "Pasar a control de calidad",
  "Listo para entregar": "Aprobar control de calidad",
  Entregado: "Entregar equipo",
  "Devuelto sin reparar": "Devolver sin reparar",
  "En garantía": "Activar garantía",
};
type Action = State | "Editar" | "Pago" | "Constancia" | "Presupuesto";

function Breakdown({ o, bill }: { o: Order; bill?: Bill }) {
  const q = bill ?? o.quote;
  if (!q) return null;
  return (
    <>
      <p className="between">
        {q.parts || "Repuestos"}
        <b>{money(q.materials)}</b>
      </p>
      <p className="between">
        Mano de obra<b>{money(q.labor)}</b>
      </p>
      {!bill && o.quote && (
        <p className="between">
          Costo interno
          <b>{needsCost(o) ? "Por verificar" : money(o.quote.cost)}</b>
        </p>
      )}
      <hr />
      <p className="between">
        Total<b>{money(bill?.total ?? total(o))}</b>
      </p>
      <p className="between">
        Cobrado<b>{money(bill?.paid ?? paid(o))}</b>
      </p>
      {approved(o) && (
        <h2 className="between">
          Saldo pendiente<span>{money(bill?.balance ?? balance(o))}</span>
        </h2>
      )}
    </>
  );
}

export function Detail({
  data,
  go,
  save,
  filter,
  o,
  internal,
}: Props & { o: Order }) {
  const [action, open] = useState<Action | null>(
      filter === "recibo" ? "Constancia" : null,
    ),
    [mixed, mix] = useState(false),
    [copied, copy] = useState(false);
  const [stamp] = useState(() => Date.now()),
    [key, newKey] = useState(() => crypto.randomUUID());
  const { c, d, model } = info(data, o),
    q = o.quote ?? o.counterQuote;
  const [bill, setBill] = useState<Bill>(),
    [billError, setBillError] = useState("");
  const outstanding = o.counterQuote?.outstanding ?? balance(o) > 0;
  const closed = !!o.delivered || !active(o);
  async function showBill(mode: "Pago" | "Presupuesto") {
    setBillError("");
    try {
      setBill(await api.bill(o.id, o.version));
      open(mode);
    } catch (e) {
      setBillError(
        e instanceof Error ? e.message : "No se pudo consultar el presupuesto.",
      );
    }
  }
  const link =
    o.token && o.expires > stamp
      ? location.origin + "/seguimiento#" + o.token
      : "";
  const base = { id: o.id, version: o.version };
  function close() {
    if (action === "Constancia" && filter === "recibo")
      history.replaceState(null, "", "#" + o.id);
    open(null);
    setBill(undefined);
    mix(false);
  }
  async function submit(form: HTMLFormElement) {
    const f = new FormData(form),
      s = (k: string) => String(f.get(k) ?? ""),
      n = (k: string) => Number(s(k));
    let cmd: Command;
    if (action === "Editar")
      cmd = {
        ...base,
        type: "assign",
        tech: s("tech"),
        tray: s("tray"),
        priority: s("priority") as Order["priority"],
        due: s("due"),
      };
    else if (action === "Pago")
      cmd = {
        ...base,
        type: "payment",
        key,
        items: (mixed ? ["", "2"] : [""]).map((x) => ({
          method: methods[n("method" + x)],
          amount: n("amount" + x),
        })),
      };
    else if (action && action !== "Constancia" && action !== "Presupuesto")
      cmd = {
        ...base,
        type: "state",
        to: action,
        note: s("note"),
        passed: f.has("passed"),
        quote:
          action === "Pendiente de aprobación"
            ? {
                diagnosis: s("diagnosis"),
                parts: s("parts"),
                materials: n("materials"),
                labor: n("labor"),
                cost: n("cost"),
                days: n("days"),
              }
            : undefined,
      };
    else return;
    if (await save(cmd)) {
      newKey(crypto.randomUUID());
      close();
    }
  }
  const start = o.events.at(-1)!.at;
  return (
    <>
      <button className="row back" onClick={() => go("Reparaciones")}>
        <ArrowLeft size={16} /> Reparaciones
      </button>
      <div className="between title wrap order-title">
        <div className="row">
          <h1 className="order-no">{o.id}</h1>
          <Badge state={o.state} />
        </div>
        <div className="row wrap">
          <Button onClick={() => open("Constancia")}>
            <Printer />
            Constancia
          </Button>
          {next[o.state]
            .filter((s) => s !== "En garantía" || warranty(o) >= day())
            .map((s, i) => (
              <Button
                key={s}
                disabled={s === "Entregado" && outstanding}
                kind={
                  ["Devuelto sin reparar", "Rechazado"].includes(s)
                    ? "danger"
                    : i
                      ? "plain"
                      : "primary"
                }
                onClick={() => open(s)}
              >
                {o.state === "Control de calidad" && s === "En reparación"
                  ? "Volver a reparación"
                  : actions[s]}
              </Button>
            ))}
        </div>
      </div>
      <div className="panels detail">
        <div className="stack">
          <section className="card inset">
            <div className="between">
              <h2 className="row">
                <Smartphone />
                {model}
              </h2>
              {active(o) && (
                <Button onClick={() => open("Editar")}>
                  <Pencil />
                  Editar asignación
                </Button>
              )}
            </div>
            <p>
              {d.color ? d.color + " · " : ""}Serie / IMEI{" "}
              {d.serial
                ? internal
                  ? d.serial
                  : "••••" + d.serial.slice(-4)
                : "Sin registrar"}
            </p>
            <div className="grid2 data">
              {[
                [
                  "Cliente",
                  internal ? c.name + " · " + c.phone : initials(c.name),
                ],
                ["Ingreso", date(day(start)) + " · " + time(start)],
                [
                  "Entrega estimada",
                  [date(o.due), o.dueTime].filter(Boolean).join(" · "),
                ],
                ["Responsable", o.tech],
                ["Ubicación", o.tray],
                ["Prioridad", o.priority],
                ["Falla reportada", o.fault],
                ...(o.service ? [["Servicio solicitado", o.service]] : []),
                ...(internal && o.estimate !== undefined
                  ? [["Estimación inicial sin aprobar", money(o.estimate)]]
                  : []),
                ["Estado físico", o.physical],
                ["Accesorios", o.accessories],
                ...(internal ? [["Observaciones internas", o.notes]] : []),
              ].map(([l, v]) => (
                <div key={l}>
                  <small>{l}</small>
                  {l === "Prioridad" ? (
                    <Priority value={o.priority} />
                  ) : (
                    <b
                      className={
                        l === "Entrega estimada" && overdue(o) ? "red" : ""
                      }
                    >
                      {v || "—"}
                    </b>
                  )}
                </div>
              ))}
            </div>
            <details>
              <summary>
                Inspección y daños · {o.damage.length}{" "}
                {o.damage.length === 1 ? "zona" : "zonas"}
              </summary>
              <p>{o.damage.join(", ")}</p>
              {tests.map((t, i) => (
                <p className="between" key={t}>
                  {t}
                  <b>{o.tests[i]}</b>
                </p>
              ))}
            </details>
            {Boolean(o.photos.length) && (
              <div className="grid2">
                {o.photos
                  .filter((p) => internal || p.shared)
                  .map((p, i) => (
                    <div key={i}>
                      <img src={p.src} alt="Evidencia" />
                      <small>
                        {p.shared ? "Visible en el portal" : "Privada"}
                      </small>
                    </div>
                  ))}
              </div>
            )}
          </section>
          <section className="card inset">
            <h2 className="row">
              <History />
              Historial de la orden
            </h2>
            <div className="timeline">
              {o.events
                .filter((e) => internal || e.state)
                .map((e, i) => (
                  <div key={i}>
                    <b>{internal ? e.title : e.state}</b>
                    <small>
                      {e.actor} · {date(day(e.at))} · {time(e.at)}
                    </small>
                    {internal && e.note && <p>{e.note}</p>}
                  </div>
                ))}
            </div>
          </section>
        </div>
        <div className="stack">
          <section className="card inset">
            <h2 className="row">
              <ClipboardList />
              Diagnóstico y presupuesto
            </h2>
            {q ? (
              <>
                <p>{q.diagnosis}</p>
                {internal ? (
                  <Breakdown o={o} />
                ) : closed ? (
                  <small>Historial económico reservado al propietario.</small>
                ) : (
                  <div className="mb-3">
                    <Button onClick={() => showBill("Presupuesto")}>
                      <Eye />
                      Ver presupuesto de esta orden
                    </Button>
                  </div>
                )}
                {billError && (
                  <p className="red" role="alert">
                    {billError}
                  </p>
                )}
                {outstanding && approved(o) && !closed && (
                  <Button kind="primary" onClick={() => showBill("Pago")}>
                    <Wallet />
                    Registrar pago
                  </Button>
                )}
                <p className="row">
                  <ShieldCheck />
                  {warranty(o)
                    ? "Garantía hasta " + date(warranty(o))
                    : q.days + " días de garantía"}
                </p>
              </>
            ) : (
              <p>El presupuesto se emite durante el diagnóstico.</p>
            )}
          </section>
          <section className="card inset stack">
            <h2 className="row">
              <ShieldCheck />
              Seguimiento privado
            </h2>
            {!internal && closed ? (
              <small>
                Usa el PIN de propietario para ver el enlace de una orden
                cerrada.
              </small>
            ) : link ? (
              <>
                <small>Vence el {date(day(o.expires))}</small>
                <div className="row wrap">
                  <a
                    className="btn"
                    target="_blank"
                    rel="noreferrer"
                    href={link}
                  >
                    <ExternalLink />
                    Abrir portal
                  </a>
                  <Button
                    onClick={async () => {
                      await navigator.clipboard.writeText(link);
                      copy(true);
                    }}
                  >
                    <Copy />
                    {copied ? "Copiado" : "Copiar enlace"}
                  </Button>
                </div>
                <button
                  className="red"
                  onClick={() => {
                    if (confirm("¿Revocar el enlace y el QR actuales?"))
                      void save({ ...base, type: "access", enable: false });
                  }}
                >
                  Revocar acceso
                </button>
              </>
            ) : (
              <Button
                onClick={() => save({ ...base, type: "access", enable: true })}
              >
                Generar enlace privado
              </Button>
            )}
          </section>
        </div>
      </div>
      {action === "Presupuesto" ? (
        <Modal title={"Presupuesto · " + o.id} close={close}>
          <h3>{model}</h3>
          <Breakdown o={o} bill={bill} />
        </Modal>
      ) : action === "Constancia" ? (
        <Modal title="Constancia de recepción" close={close}>
          <div className="receipt stack">
            <Logo />
            <h2>Chachapoyas · {o.id}</h2>
            <p>
              {date(day(start))} · {c.name} · {c.phone}
            </p>
            <b>
              {model} · {d.color} · {d.serial}
            </b>
            <p>Falla reportada · {o.fault}</p>
            <p>
              Estado · {o.physical || "Sin detalle"} {o.damage.join(", ")} ·
              Accesorios · {o.accessories || "Ninguno"}
            </p>
            <p>
              Entrega estimada · {date(o.due)} {o.dueTime}
            </p>
            <small>
              El cliente confirma la inspección y autoriza el diagnóstico. Se
              solicitará aprobación antes de reparar.
            </small>
            {link && (
              <>
                <QRCodeSVG value={link} size={130} marginSize={3} />
                <small>Código privado de seguimiento</small>
                <code>{o.token}</code>
              </>
            )}
            <Button kind="primary" onClick={() => window.print()}>
              <Printer />
              Imprimir
            </Button>
          </div>
        </Modal>
      ) : (
        action && (
          <Modal title={actions[action as State] || action} close={close}>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                void submit(e.currentTarget);
              }}
            >
              {action === "Editar" ? (
                <Assignment o={o} />
              ) : action === "Pago" ? (
                <>
                  <p>Registro manual · Saldo {money(bill!.balance)}</p>
                  {(mixed ? ["", "2"] : [""]).map((x) => (
                    <div className="grid2" key={x}>
                      <Field label={"Método " + x}>
                        <select name={"method" + x} defaultValue={x ? 1 : 0}>
                          {methods.map((m, i) => (
                            <option value={i} key={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Amount
                        name={"amount" + x}
                        label={"Monto S/ " + x}
                        min={0.01}
                        value={x ? undefined : bill!.balance}
                      />
                    </div>
                  ))}
                  <label>
                    <input
                      type="checkbox"
                      checked={mixed}
                      onChange={(e) => mix(e.target.checked)}
                    />{" "}
                    Pago mixto
                  </label>
                </>
              ) : action === "Pendiente de aprobación" ? (
                <>
                  <Field label="Diagnóstico visible al cliente">
                    <textarea required name="diagnosis" maxLength={500} />
                  </Field>
                  <Field label="Detalle de repuestos">
                    <input name="parts" />
                  </Field>
                  <div className="grid2">
                    <Amount name="materials" label="Repuestos S/" value={0} />
                    <Amount name="labor" label="Mano de obra S/" />
                    <Amount
                      name="cost"
                      label="Costo interno total S/"
                      value={0}
                    />
                    <Field label="Garantía en días">
                      <input
                        type="number"
                        min="0"
                        max="365"
                        name="days"
                        required
                        defaultValue={90}
                      />
                    </Field>
                  </div>
                </>
              ) : (
                <>
                  <p>
                    {model} · {c.name} · {o.id}
                  </p>
                  {action === "Listo para entregar" && (
                    <label>
                      <input required name="passed" type="checkbox" /> Probé la
                      reparación y las funciones del equipo.
                    </label>
                  )}
                  <Field
                    label={
                      ["Aprobado", "Rechazado"].includes(action)
                        ? "Medio y evidencia de la decisión del cliente"
                        : action === "Listo para entregar"
                          ? "Resultado del control"
                          : "Observación interna"
                    }
                  >
                    <input
                      name="note"
                      required={[
                        "Aprobado",
                        "Rechazado",
                        "Listo para entregar",
                      ].includes(action)}
                    />
                  </Field>
                </>
              )}
              <Button kind="primary" type="submit">
                Confirmar
              </Button>
            </form>
          </Modal>
        )
      )}
    </>
  );
}
