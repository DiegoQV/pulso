"use client";
import { useState, useEffect } from "react";
import { Logo, Button, Badge } from "@/components/ui";
import { ShieldCheck, Smartphone, History } from "lucide-react";
import { money, date, day, time, type PublicOrder } from "@/domain/model";
import { api } from "@/lib/api";
export default function Portal() {
  const [o, set] = useState<PublicOrder>(),
    [message, warn] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (location.hash)
      api
        .track(location.hash.slice(1))
        .then(set)
        .catch((e) => warn(e.message));
  }, []);
  async function load(token: string, approve?: boolean) {
    wait(true);
    warn("");
    try {
      const result = await api.track(
        token,
        approve === undefined || !o
          ? undefined
          : { approve, version: o.version },
      );
      history.replaceState(null, "", "#" + token);
      set(result);
    } catch {
      warn(
        "No se pudo consultar el enlace. Verifica el código y actualiza el estado.",
      );
    } finally {
      wait(false);
    }
  }
  const q = o?.quote;
  return (
    <main className="portal stack">
      <div className="between">
        <Logo />
        <small>Seguimiento · Demo</small>
      </div>
      {message && (
        <p className="red" role="alert">
          {message}
        </p>
      )}
      {!o ? (
        <form
          className="card inset stack"
          onSubmit={(e) => {
            e.preventDefault();
            void load(
              String(new FormData(e.currentTarget).get("token")).trim(),
            );
          }}
        >
          <h1>Consulta tu reparación</h1>
          <label className="field">
            Código privado
            <input placeholder="Código privado" name="token" required />
          </label>
          <Button kind="primary" type="submit" disabled={busy}>
            Consultar
          </Button>
        </form>
      ) : (
        <>
          <section className="card inset stack">
            <span className="row code">
              <Smartphone />
              {o.id}
            </span>
            <h1>{o.device}</h1>
            <Badge state={o.state} />
            <small>
              Entrega estimada · {date(o.due)} {o.dueTime}
            </small>
          </section>
          {q && (
            <section className="card inset stack">
              <h2>Tu presupuesto</h2>
              <p>{q.diagnosis}</p>
              <div className="between">
                {q.parts || "Repuestos"}
                <b>{money(q.materials)}</b>
              </div>
              <div className="between">
                Mano de obra<b>{money(q.labor)}</b>
              </div>
              <hr />
              <h2 className="between">
                Total<span>{money(o.total)}</span>
              </h2>
              {o.state === "Pendiente de aprobación" &&
                [true, false].map((v) => (
                  <Button
                    key={String(v)}
                    disabled={busy}
                    kind={v ? "primary" : "danger"}
                    onClick={() => {
                      if (
                        confirm(
                          v
                            ? "¿Autorizar la reparación por " +
                                money(o.total) +
                                "?"
                            : "¿Rechazar el presupuesto?",
                        )
                      )
                        void load(location.hash.slice(1), v);
                    }}
                  >
                    {v ? "Aprobar presupuesto" : "Rechazar presupuesto"}
                  </Button>
                ))}
              <div className="row green">
                <ShieldCheck />
                {o.warranty
                  ? "Garantía digital hasta " + date(o.warranty)
                  : q.days + " días de garantía desde la entrega"}
              </div>
            </section>
          )}
          {o.photos.map((p, i) => (
            <img key={i} alt="Evidencia del equipo" src={p} />
          ))}
          <section className="card inset">
            <h2 className="row">
              <History />
              Historial de tu equipo
            </h2>
            <div className="timeline">
              {o.timeline.map((e, i) => (
                <div key={i}>
                  <b>{e.state}</b>
                  <small>
                    {date(day(e.at))} · {time(e.at)}
                  </small>
                </div>
              ))}
            </div>
          </section>
          <Button disabled={busy} onClick={() => load(location.hash.slice(1))}>
            Actualizar estado
          </Button>
        </>
      )}
    </main>
  );
}
