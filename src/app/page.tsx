"use client";
import {
  SessionGate,
  sessionAction,
  type SessionUser,
} from "@/components/session-gate";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  LayoutDashboard,
  Wrench,
  Users,
  Smartphone,
  Package,
  Wallet,
  ShieldCheck,
  History,
  ChartNoAxesCombined,
  Settings,
  PanelLeft,
  Search,
  Bell,
  Plus,
  ChevronsUpDown,
  Store,
  Sun,
  Moon,
  WifiOff,
  ChevronRight,
  X,
  MapPin,
  Check,
  RefreshCcw,
  Menu,
} from "lucide-react";
import { api } from "@/lib/api";
import { overdue, active, type Data, type Command } from "@/domain/model";
import {
  ModuleTitle,
  Logo,
  Button,
  Modal,
  Empty,
  info,
  type Props,
} from "@/components/ui";
import { Dashboard, Feed, Cash } from "@/features/dashboard";
import { Directory, Orders, matches } from "@/features/lists";
import { Detail } from "@/features/detail";
import { Intake } from "@/features/intake";
import { DailyReport } from "@/features/daily";
import { CounterSwitch, CoveredCash, useCounter } from "@/features/counter";
const groups = [
  {
    label: "Operaciones",
    items: [
      ["Inicio", LayoutDashboard],
      ["Reparaciones", Wrench],
      ["Clientes", Users],
      ["Equipos", Smartphone],
    ],
  },
  {
    label: "Comercial",
    items: [
      ["Inventario", Package],
      ["Caja", Wallet],
      ["Cierre diario", ChartNoAxesCombined],
    ],
  },
  {
    label: "Administración",
    items: [
      ["Garantías", ShieldCheck],
      ["Actividad", History],
    ],
  },
] as const;
const pages = [
  ...groups.flatMap((g) => g.items.map(([s]) => s)),
  "Configuración",
  "Nueva reparación",
];
function visit(p: string, f: string) {
  window.location.hash = encodeURIComponent(p + (f ? "|" + f : ""));
}
function route() {
  let value = "";
  try {
    value = decodeURIComponent(location.hash.slice(1));
  } catch {
    return { page: "Inicio", filter: "" };
  }
  const [p, f] = value.split("|");
  return { page: p || "Inicio", filter: f || "" };
}
function Content({
  page,
  ask,
  ...props
}: Props & { page: string; ask: () => void }) {
  const { data, go, internal } = props;
  const order = data.orders.find((o) => o.id === page);
  if (order) return <Detail {...props} o={order} />;
  switch (page) {
    case "Inicio":
      return <Dashboard {...props} />;
    case "Reparaciones":
    case "Garantías":
      return <Orders {...props} guarantees={page === "Garantías"} />;
    case "Nueva reparación":
      if (!props.canReceive)
        return (
          <Empty text="Tu cuenta no tiene permiso para recibir equipos." />
        );
      return <Intake {...props} />;
    case "Cierre diario":
      return <DailyReport {...props} />;
    case "Clientes":
    case "Equipos":
      return <Directory {...props} phone={page === "Equipos"} />;
    case "Caja":
      return internal ? <Cash {...props} /> : <CoveredCash ask={ask} />;
    case "Actividad":
      return (
        <>
          <ModuleTitle icon={History}>Historial de actividad</ModuleTitle>
          <section className="card inset history-log">
            {internal &&
              data.audit.map((e, i) => (
                <p key={i}>
                  {e.title} · {e.actor}
                </p>
              ))}
            <Feed data={data} go={go} internal={internal} />
          </section>
        </>
      );
    case "Inventario":
      return (
        <>
          <ModuleTitle icon={Package} count={data.stock.length}>
            Inventario
          </ModuleTitle>
          <section className="card inset inventory">
            <h2 className="row">
              <RefreshCcw />
              Alertas de reposición
            </h2>
            <p>
              Consulta de existencias de demostración. Movimientos pendientes de
              implementación.
            </p>
            {data.stock.map((s) => (
              <div className="stock-row" key={s.name}>
                <span className="tile blue">
                  <Package />
                </span>
                <b>{s.name}</b>
                <div className="level">
                  <span>
                    {s.count} uds. · Mínimo {s.min}
                  </span>
                  <progress
                    aria-label={"Existencias de " + s.name}
                    value={s.count}
                    max={Math.max(1, s.min, s.count)}
                  />
                </div>
                <span
                  className={
                    "badge " +
                    (s.count === 0
                      ? "red"
                      : s.count < s.min
                        ? "amber"
                        : "green")
                  }
                >
                  {s.count < s.min
                    ? "Reponer " + (s.min - s.count)
                    : "Suficiente"}
                </span>
              </div>
            ))}
          </section>
        </>
      );
    default:
      return <Empty text="Sección no encontrada" />;
  }
}
export default function Page() {
  return <SessionGate>{(user) => <App user={user} />}</SessionGate>;
}
function App({ user }: { user?: SessionUser }) {
  const counter = useCounter();
  const reducedMotion = useReducedMotion();
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);

  const { reset, internal } = counter;
  const canViewFinance = !user || user.role === "Propietario";
  const canReceive = !user || user.canReceive;
  const ask = () => {
    if (canViewFinance) counter.ask();
    else warn("Solo el propietario puede consultar las finanzas.");
  };
  const [desk, set] = useState<Data>(),
    [{ page, filter }, navigate] = useState({ page: "Inicio", filter: "" });
  const data = counter.snapshot ?? desk;
  const [modal, show] = useState(""),
    [q, search] = useState(""),
    [dark, theme] = useState(true),
    [small, collapse] = useState(false),
    [mobile, menu] = useState(false),
    [online, connect] = useState(true),
    [error, warn] = useState(""),
    [status, tell] = useState("");
  useEffect(() => {
    if (!mobile || modal) return;
    const trigger = menuTrigger.current;
    const desktop = window.matchMedia("(min-width: 1001px)");
    const close = () => menu(false);
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    sidebar.current?.querySelector<HTMLButtonElement>(".current")?.focus();
    desktop.addEventListener("change", close);
    window.addEventListener("keydown", key);
    return () => {
      desktop.removeEventListener("change", close);
      window.removeEventListener("keydown", key);
      trigger?.focus();
    };
  }, [mobile, modal]);
  const saving = useRef(false),
    requestNumber = useRef(0);
  const refresh = useCallback(async () => {
    if (saving.current) return;
    const version = ++requestNumber.current;
    try {
      const db = await api.read();
      if (!saving.current && requestNumber.current === version) set(db);
    } catch {
      warn("No se pudo actualizar. Comprueba la conexión y vuelve a intentar.");
    }
  }, []);
  useEffect(() => {
    const change = () => {
      reset();
      navigate(route());
      show("");
      menu(false);
      warn("");
      window.scrollTo(0, 0);
    };
    function keys(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search("");
        show("Buscar");
      }
      if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        location.hash = "Nueva reparación";
      }
    }
    function network() {
      connect(navigator.onLine);
    }
    function focus() {
      if (!document.hidden) void refresh();
    }
    queueMicrotask(() => {
      change();
      theme(localStorage.theme !== "light");
      collapse(localStorage.small === "true");
      network();
      void refresh();
    });
    window.addEventListener("hashchange", change);
    window.addEventListener("keydown", keys);
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    document.addEventListener("visibilitychange", focus);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker
        .register("/sw.js")
        .catch(() => warn("No se pudo activar el modo sin conexión."));
    return () => {
      window.removeEventListener("hashchange", change);
      window.removeEventListener("keydown", keys);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [refresh, reset]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  function toggle() {
    localStorage.theme = dark ? "light" : "dark";
    theme(!dark);
  }
  function go(p: string, f = "") {
    show("");
    menu(false);
    warn("");
    if (page === p && filter === f) return;
    visit(p, f);
  }
  async function save(cmd: Command) {
    if (saving.current) return;
    requestNumber.current++;
    saving.current = true;
    warn("");
    tell("Guardando…");
    try {
      const result = await api.save(cmd);
      reset();
      set(result.data);
      tell("Cambios guardados");
      setTimeout(() => tell(""), 2000);
      return result.id;
    } catch (e) {
      warn(e instanceof Error ? e.message : "Error al guardar");
      tell("");
    } finally {
      saving.current = false;
    }
  }
  const activePage =
    page.startsWith("OT-") || page === "Nueva reparación"
      ? "Reparaciones"
      : page;
  const list = data?.orders.filter((o) => active(o)) || [];
  const alerts = list.filter((o) => overdue(o));
  const results =
    modal === "Buscar" && data
      ? [
          ...pages.map((p) => ({ name: p, action: () => go(p) })),
          ...data.orders.map((o) => ({
            name: [
              o.id,
              info(data, o).model,
              info(data, o).c.name,
              info(data, o).d.serial,
            ].join(" · "),
            action: () => go(o.id),
          })),
          ...data.customers.map((c) => ({
            name: c.name + " · " + c.phone,
            action: () => go("Clientes", c.phone),
          })),
          ...data.devices.map((d) => ({
            name: d.brand + " " + d.model + " · " + d.serial,
            action: () => go("Equipos", d.serial || d.model),
          })),
        ]
          .filter((r) => matches(r.name, q))
          .slice(0, 12)
      : [];
  return (
    <div
      className={"shell " + (small ? "mini " : "") + (mobile ? "mobile" : "")}
    >
      {mobile && (
        <button
          className="shade"
          aria-label="Cerrar menú"
          onClick={() => menu(false)}
        />
      )}
      <aside ref={sidebar} id="workshop-menu" aria-label="Menú principal">
        <Logo />
        <button
          className="branch"
          aria-label="Establecimiento"
          onClick={() => show("Establecimiento")}
        >
          <span className="store">
            <Store />
          </span>
          <span className="grow">
            <b>Chachapoyas</b>
            <small>Sede principal</small>
          </span>
          <ChevronsUpDown size={16} />
        </button>
        <nav>
          {groups.map((g) => (
            <div key={g.label}>
              <h4>{g.label}</h4>
              {g.items.map(([p, Icon]) => (
                <button
                  title={p}
                  aria-current={activePage === p ? "page" : undefined}
                  key={p}
                  className={activePage === p ? "current" : ""}
                  onClick={() => go(p)}
                >
                  <Icon />
                  <span>{p}</span>
                  {p === "Reparaciones" && (
                    <span className="count">{list.length}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="lower">
          <button
            title="Configuración"
            aria-current={activePage === "Configuración" ? "page" : undefined}
            className={activePage === "Configuración" ? "current" : ""}
            onClick={() => go("Configuración")}
          >
            <Settings />
            <span>Configuración</span>
          </button>
        </div>
        <button className="profile" onClick={() => show("Perfil")}>
          <span className="portrait">
            {user
              ? user.name
                  .split(" ")
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()
              : "AR"}
          </span>
          <span className="grow">
            <b>{user?.name || "Alejandro Ruiz"}</b>
            <small>{user?.role || "Propietario"}</small>
          </span>
          <ChevronsUpDown size={16} />
        </button>
      </aside>
      <div className="workspace" inert={mobile}>
        <header>
          <button
            className="icon collapse"
            aria-label={small ? "Expandir barra" : "Contraer barra"}
            aria-expanded={!small}
            aria-controls="workshop-menu"
            onClick={() => {
              localStorage.small = String(!small);
              collapse(!small);
            }}
          >
            <PanelLeft />
          </button>
          <button
            aria-label="Menú"
            ref={menuTrigger}
            aria-expanded={mobile}
            aria-controls="workshop-menu"
            className="icon hamburger"
            onClick={() => menu(true)}
          >
            <Menu />
          </button>
          <span className="context">{activePage}</span>
          {!user && <span className="demo">Demo</span>}
          <button
            className="search"
            aria-label="Buscar"
            onClick={() => {
              show("Buscar");
              search("");
            }}
          >
            <Search />
            <span>Buscar en Pulso...</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div className="right">
            {canViewFinance && <CounterSwitch counter={counter} />}
            <span className={"connection " + (online ? "" : "red")}>
              {online ? <i /> : <WifiOff />}
              {online ? "En línea" : "Sin conexión"}
            </span>
            <button
              className="icon theme-switch"
              aria-label={
                dark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"
              }
              title={dark ? "Tema claro" : "Tema oscuro"}
              onClick={toggle}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              className="icon bell"
              aria-label="Notificaciones"
              onClick={() => show("Notificaciones")}
            >
              <Bell />
              {alerts.length > 0 && <i />}
            </button>
            {canReceive && (
              <Button
                kind="primary"
                aria-label="Nueva reparación"
                title="Alt + N"
                onClick={() => {
                  if (page === "Nueva reparación") window.scrollTo(0, 0);
                  else go("Nueva reparación");
                }}
              >
                <Plus />
                <span>Nueva reparación</span>
              </Button>
            )}
          </div>
        </header>
        <main className="main">
          {!data ? (
            <div className="loading">
              {error ? (
                <Button onClick={refresh}>Reintentar</Button>
              ) : (
                <>
                  <div />
                  <div />
                  <div />
                </>
              )}
            </div>
          ) : (
            <motion.div
              key={page + filter}
              initial={reducedMotion ? false : { opacity: 0.72, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: reducedMotion ? 0 : 0.18,
                ease: "easeOut",
              }}
            >
              {page === "Configuración" ? (
                <>
                  <ModuleTitle icon={Settings}>Configuración</ModuleTitle>
                  <div className="preferences grid2">
                    <section className="card inset stack">
                      <h2 className="row">
                        <Store />
                        Chachapoyas · Sede principal
                      </h2>
                      <small>Perú · Soles (PEN) · America/Lima</small>
                      <hr />
                      {canViewFinance && !user && (
                        <Button onClick={counter.manage}>
                          <ShieldCheck />
                          Configurar PIN de propietario
                        </Button>
                      )}
                      <Button onClick={toggle}>
                        {dark ? <Sun /> : <Moon />}Usar modo{" "}
                        {dark ? "claro" : "oscuro"}
                      </Button>
                    </section>
                    <section className="card inset stack">
                      <h2 className="row">
                        <PanelLeft />
                        Atajos de teclado
                      </h2>
                      <div className="between">
                        Buscar en PULSO <kbd>Ctrl + K</kbd>
                      </div>
                      <div className="between">
                        Nueva reparación <kbd>Alt + N</kbd>
                      </div>
                      <div className="between">
                        Ocultar datos privados <kbd>Esc</kbd>
                      </div>
                    </section>
                  </div>
                  <small>
                    {user
                      ? "Vista privada del propietario"
                      : "Modo demostración local. Utiliza únicamente información ficticia."}
                  </small>
                </>
              ) : (
                <Content
                  {...{
                    page,
                    filter,
                    data,
                    go,
                    save,
                    internal,
                    ask,
                    canReceive,
                  }}
                />
              )}
            </motion.div>
          )}
        </main>
      </div>
      {modal && (
        <Modal title={modal} close={() => show("")}>
          {modal === "Buscar" ? (
            <div className="stack">
              <input
                autoFocus
                placeholder="Órdenes, clientes, equipos o secciones"
                value={q}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") results[0]?.action();
                }}
              />
              {results.map((r, i) => (
                <button className="between result" key={i} onClick={r.action}>
                  {r.name}
                  <ChevronRight />
                </button>
              ))}
              {!results.length && <Empty />}
            </div>
          ) : modal === "Notificaciones" ? (
            <>
              {alerts.map((o) => (
                <button className="listrow" key={o.id} onClick={() => go(o.id)}>
                  {o.id} · Entrega atrasada
                  <ChevronRight />
                </button>
              ))}
              {!alerts.length && <Empty text="Sin retrasos" />}
              <Button onClick={() => go("Inventario")}>
                Alertas de inventario
              </Button>
            </>
          ) : (
            <div className="stack">
              {modal === "Perfil" ? (
                <h3>
                  {user
                    ? user.name + " · " + user.role
                    : "Alejandro Ruiz · Propietario"}
                </h3>
              ) : (
                <button className="between" onClick={() => show("")}>
                  <MapPin />
                  Chachapoyas · Sede principal
                  <Check />
                </button>
              )}
              <p>{user ? "Sesión de PULSO" : "Demo local · Datos ficticios"}</p>
              {user && (
                <Button
                  onClick={async () => {
                    await sessionAction("logout");
                    window.location.reload();
                  }}
                >
                  Cerrar sesión
                </Button>
              )}
              <Button onClick={toggle}>
                {dark ? <Sun /> : <Moon />}Modo {dark ? "claro" : "oscuro"}
              </Button>
              <Button onClick={() => go("Configuración")}>Configuración</Button>
            </div>
          )}
        </Modal>
      )}
      {(error || status) && (
        <div className={"toast " + (error ? "failure" : "")} role="status">
          {error || status}
          {error && (
            <>
              <button
                aria-label="Actualizar"
                onClick={() => {
                  warn("");
                  void refresh();
                }}
              >
                <RefreshCcw />
              </button>
              <button aria-label="Cerrar aviso" onClick={() => warn("")}>
                <X />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
