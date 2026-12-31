import { useState } from "react";
import {
  useLegacyTable,
  getCoreRowModel,
  getSortedRowModel,
} from "@tanstack/react-table/legacy";
import {
  Columns3,
  Wrench,
  ShieldCheck,
  Smartphone,
  Users,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  List,
  Plus,
  ArrowUpDown,
  Search,
  Pencil,
} from "lucide-react";
import {
  type Customer,
  type Order,
  active,
  overdue,
  initials,
  day,
  date,
  states,
  warranty,
} from "@/domain/model";
import {
  Badge,
  ModuleTitle,
  Priority,
  Avatar,
  Button,
  Empty,
  info,
  DeviceIcon,
  type Props,
} from "@/components/ui";
import { Register } from "./intake";
import { PhotoScan } from "./scan";
import { priority } from "./dashboard";
export function matches(s: string, q: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .includes(
      q
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, ""),
    );
}
export function Orders({
  data,
  go,
  internal,
  filter,
  guarantees = false,
}: Props & { guarantees?: boolean }) {
  const [kanban, toggle] = useState(false),
    [q, search] = useState(""),
    [state, select] = useState(filter),
    [sorting, sort] = useState([{ id: "id", desc: true }]);
  const tabs: Record<string, (o: Order) => boolean> = {
    "Recibidos hoy": (o) =>
      o.events.some((e) => e.state === "Recibido" && day(e.at) === day()),
    Activas: active,
    Prioritarias: priority,
    Atrasadas: (o) => overdue(o),
  };
  const rows = data.orders
    .filter((o) => !guarantees || warranty(o))
    .filter((o) => !state || (tabs[state] ? tabs[state](o) : o.state === state))
    .map((o) => ({
      ...o,
      ...info(data, o),
      customer: info(data, o).c.name,
      delivery: guarantees ? warranty(o) : o.due,
    }))
    .filter((o) =>
      matches(
        [
          o.id,
          o.model,
          o.customer,
          o.d.serial,
          o.fault,
          o.tech,
          o.c.phone,
        ].join(" "),
        q,
      ),
    );
  const cols = ["id", "model", "customer", "state", "tech", "delivery"];
  const table = useLegacyTable({
    data: rows,
    columns: cols.map((accessorKey) => ({ accessorKey })),
    state: { sorting },
    onSortingChange: sort,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  return (
    <>
      <div className="title between wrap">
        <ModuleTitle
          icon={guarantees ? ShieldCheck : Wrench}
          count={rows.length}
        >
          {guarantees ? "Garantías" : "Reparaciones"}
        </ModuleTitle>
        <PhotoScan orders={data.orders} onRead={(id) => go(id)} />
        <div className="segment">
          <button
            aria-pressed={!kanban}
            className={!kanban ? "selected" : ""}
            onClick={() => toggle(false)}
          >
            <List />
            Tabla
          </button>
          <button
            aria-pressed={kanban}
            className={kanban ? "selected" : ""}
            onClick={() => toggle(true)}
          >
            <Columns3 />
            Kanban
          </button>
        </div>
      </div>
      <div className="tools">
        <label>
          <Search />
          <input
            value={q}
            placeholder="Buscar orden, cliente, equipo o técnico"
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          aria-label="Estado"
          value={state}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">Todos los estados</option>
          {[...Object.keys(tabs), ...states].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {!rows.length ? (
        <Empty text="No encontramos órdenes con estos filtros" />
      ) : kanban ? (
        <div className="board">
          {states.map((s) => {
            const group = rows.filter((r) => r.state === s);
            return group.length ? (
              <section key={s}>
                <div className="between">
                  <Badge state={s} />
                  <span className="count">{group.length}</span>
                </div>
                {group.map((o) => (
                  <button key={o.id} className="card" onClick={() => go(o.id)}>
                    <span className="between">
                      <span className="code">{o.id}</span>
                      <Avatar name={o.tech} />
                    </span>
                    <h3>{o.model}</h3>
                    <small>
                      {internal ? o.customer : initials(o.customer)}
                    </small>
                    {internal && <p>{o.fault}</p>}
                    <span className="between">
                      <small
                        className={
                          (guarantees ? o.delivery < day() : overdue(o))
                            ? "red"
                            : ""
                        }
                      >
                        {date(o.delivery)} {!guarantees && o.dueTime}
                      </small>
                      <Priority value={o.priority} />
                    </span>
                  </button>
                ))}
              </section>
            ) : null;
          })}
        </div>
      ) : (
        <section className="card scroll order-list">
          <table>
            <thead>
              <tr>
                {[
                  "Orden",
                  "Equipo",
                  "Cliente",
                  "Estado",
                  "Técnico",
                  guarantees ? "Vigencia" : "Entrega",
                ].map((s, i) => (
                  <th
                    key={s}
                    aria-sort={
                      sorting[0].id === cols[i]
                        ? sorting[0].desc
                          ? "descending"
                          : "ascending"
                        : "none"
                    }
                  >
                    <button
                      className="row"
                      onClick={() =>
                        sort([
                          {
                            id: cols[i],
                            desc: sorting[0].id !== cols[i] || !sorting[0].desc,
                          },
                        ])
                      }
                    >
                      {s}
                      {sorting[0].id === cols[i] ? (
                        sorting[0].desc ? (
                          <ArrowDown />
                        ) : (
                          <ArrowUp />
                        )
                      ) : (
                        <ArrowUpDown />
                      )}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.getRowModel().rows.map(({ original: o }) => (
                <tr key={o.id} onClick={() => go(o.id)}>
                  <td>
                    <button className="code">{o.id}</button>
                  </td>
                  <td>
                    <div className="row">
                      <DeviceIcon brand={o.d.brand} />
                      <b>{o.model}</b>
                    </div>
                  </td>
                  <td>{internal ? o.customer : initials(o.customer)}</td>
                  <td>
                    <Badge state={o.state} />
                  </td>
                  <td>
                    <div className="row">
                      <Avatar name={o.tech} />
                      {o.tech}
                    </div>
                  </td>
                  <td
                    className={
                      (guarantees ? o.delivery < day() : overdue(o))
                        ? "red"
                        : ""
                    }
                  >
                    {date(o.delivery)} {!guarantees && o.dueTime}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
export function Directory({
  data,
  canReceive,
  go,
  save,
  filter,
  phone,
}: Props & { phone: boolean }) {
  const [open, show] = useState(false),
    [existing, edit] = useState<Customer>(),
    [q, search] = useState(filter);
  const list = phone
    ? data.devices.map((d) => ({
        id: d.id,
        name: d.brand + " " + d.model,
        sub: [d.serial, data.customers.find((c) => c.id === d.customerId)?.name]
          .filter(Boolean)
          .join(" · "),
        cid: d.customerId,
      }))
    : data.customers.map((c) => ({
        id: c.id,
        name: c.name,
        sub: [c.phone, c.email].filter(Boolean).join(" · "),
        cid: c.id,
      }));
  const rows = list.filter((r) => matches(r.name + " " + r.sub, q));
  return (
    <>
      <div className="title between">
        <ModuleTitle icon={phone ? Smartphone : Users} count={rows.length}>
          {phone ? "Equipos" : "Clientes"}
        </ModuleTitle>
        <Button
          kind="primary"
          onClick={() => {
            edit(undefined);
            show(true);
          }}
        >
          <Plus />
          {phone ? "Registrar equipo" : "Nuevo cliente"}
        </Button>
      </div>
      <div className="tools">
        <label>
          <Search />
          <input
            placeholder={
              phone
                ? "Buscar equipo, serie o cliente"
                : "Buscar nombre, teléfono o correo"
            }
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      <section className="card directory">
        {rows.map((r) => {
          const orders = data.orders.filter((o) =>
            phone ? o.deviceId === r.id : info(data, o).c.id === r.id,
          );
          return (
            <details key={r.id}>
              <summary>
                {phone ? (
                  <span className="tile blue">
                    <Smartphone />
                  </span>
                ) : (
                  <Avatar name={r.name} />
                )}
                <span className="grow">
                  <b>{r.name}</b>
                  <small>{r.sub}</small>
                </span>
                <span className="count" title="Órdenes vinculadas">
                  {orders.length}
                </span>
                <ChevronDown aria-hidden />
              </summary>
              <div className="row wrap directory-actions">
                {!phone && (
                  <Button
                    onClick={() => {
                      edit(data.customers.find((c) => c.id === r.id));
                      show(true);
                    }}
                  >
                    <Pencil />
                    Editar cliente
                  </Button>
                )}
                {canReceive && (
                  <Button onClick={() => go("Nueva reparación", r.cid)}>
                    Nueva reparación
                  </Button>
                )}
              </div>
              {orders.map((o) => (
                <button className="listrow" key={o.id} onClick={() => go(o.id)}>
                  <b className="code">{o.id}</b>
                  {info(data, o).model}
                  <Badge state={o.state} />
                </button>
              ))}
            </details>
          );
        })}
        {!rows.length && <Empty />}
      </section>
      {open && (
        <Register
          data={data}
          save={save}
          phone={phone}
          existing={existing}
          close={() => show(false)}
        />
      )}
    </>
  );
}
