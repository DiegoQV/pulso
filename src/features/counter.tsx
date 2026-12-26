import { useCallback, useEffect, useState } from "react";
import { Wallet, Eye, LockKeyhole, ShieldCheck } from "lucide-react";
import { ModuleTitle, Button, Modal, Field } from "@/components/ui";
import type { Data } from "@/domain/model";
import { api } from "@/lib/api";
import { useRef } from "react";

// A verified snapshot lives only in this tab and is discarded on lock.
export function useCounter() {
  const [snapshot, setSnapshot] = useState<Data>();
  const internal = !!snapshot;
  const [asking, setAsking] = useState<"access" | "manage" | null>(null);
  const reset = useCallback(() => {
    setAsking(null);
    setSnapshot(undefined);
  }, []);
  useEffect(() => {
    if (!internal && !asking) return;
    const timeout = internal ? window.setTimeout(reset, 60000) : undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") reset();
    };
    const visibility = () => {
      if (document.hidden) reset();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pagehide", reset);
    if (internal) window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pagehide", reset);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [internal, asking, reset]);
  return {
    internal,
    snapshot,
    asking,
    reset,
    ask: () => setAsking("access"),
    manage: () => {
      setSnapshot(undefined);
      setAsking("manage");
    },
    reveal: (data: Data) => {
      setAsking(null);
      setSnapshot(data);
    },
  };
}

function PinDialog({ counter }: { counter: ReturnType<typeof useCounter> }) {
  const [mode, setMode] = useState<
    "loading" | "activate" | "unlock" | "change"
  >("loading");
  const [error, warn] = useState(""),
    [notice, tell] = useState(""),
    [busy, wait] = useState(false);
  const mounted = useRef(false);
  const managing = counter.asking === "manage";
  useEffect(() => {
    mounted.current = true;
    api
      .ownerStatus()
      .then(({ configured }) => {
        if (mounted.current)
          setMode(!configured ? "activate" : managing ? "change" : "unlock");
      })
      .catch(() =>
        warn("No se pudo consultar la configuración. Vuelve a intentarlo."),
      );
    return () => {
      mounted.current = false;
    };
  }, [managing]);
  const creating = mode === "activate",
    changing = mode === "change";
  async function submit(form: HTMLFormElement) {
    if (busy) return;
    const values = new FormData(form);
    const get = (name: string) => String(values.get(name) ?? "");
    const pin = get("pin");
    if (mode !== "unlock" && pin !== get("repeat")) {
      warn("Los PIN no coinciden.");
      return;
    }
    if (changing && pin === get("current")) {
      warn("Elige un PIN diferente del actual.");
      return;
    }
    warn("");
    tell("");
    wait(true);
    try {
      if (mode === "unlock") {
        const response = await api.unlock(pin);
        if (mounted.current && !document.hidden && document.hasFocus())
          counter.reveal(response.data);
      } else {
        if (creating) await api.activate(get("activation"), pin);
        else await api.changePin(get("current"), pin);
        if (mounted.current) {
          form.reset();
          setMode("unlock");
          tell(
            creating
              ? "PIN creado. Ingresa tu PIN para consultar los datos."
              : "PIN actualizado. Ya puedes usar el nuevo PIN.",
          );
        }
      }
    } catch (e) {
      if (mounted.current) {
        form.reset();
        warn(e instanceof Error ? e.message : "No se pudo verificar el PIN.");
      }
    } finally {
      if (mounted.current) wait(false);
    }
  }
  function entry(name: string, label: string) {
    return (
      <Field label={label}>
        <input
          name={name}
          type="password"
          autoComplete="off"
          inputMode="numeric"
          pattern="[0-9]{6,12}"
          minLength={6}
          maxLength={12}
          required
          placeholder="6 a 12 dígitos"
        />
      </Field>
    );
  }
  return (
    <Modal
      title={
        creating
          ? "Crear PIN de propietario"
          : changing
            ? "Cambiar PIN de propietario"
            : "Acceso del propietario"
      }
      close={counter.reset}
    >
      {mode === "loading" ? (
        <p>{error || "Comprobando configuración…"}</p>
      ) : (
        <form
          key={mode}
          autoComplete="off"
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          {creating && (
            <>
              <p>
                Para la primera activación, copia la clave de{" "}
                <b>.pulso/activacion.txt</b> en la carpeta del proyecto. Solo se
                usa una vez.
              </p>
              <Field label="Clave de activación">
                <input
                  name="activation"
                  type="password"
                  autoComplete="off"
                  required
                  maxLength={80}
                />
              </Field>
            </>
          )}
          {changing && entry("current", "PIN actual")}
          {mode === "unlock" && (
            <p>
              Los datos internos se ocultarán en un minuto, al salir de esta
              sección, al cambiar de ventana o al pulsar Esc.
            </p>
          )}
          {notice && (
            <p role="status" className="green">
              {notice}
            </p>
          )}
          {entry(
            "pin",
            mode === "unlock" ? "PIN del propietario" : "Nuevo PIN",
          )}
          {mode !== "unlock" && entry("repeat", "Confirmar nuevo PIN")}
          {error && (
            <p role="alert" className="red">
              {error}
            </p>
          )}
          <div className="row wrap">
            <Button onClick={counter.reset}>Cancelar</Button>
            <Button type="submit" kind="primary" disabled={busy}>
              <LockKeyhole />
              {busy
                ? "Verificando…"
                : creating
                  ? "Crear PIN"
                  : changing
                    ? "Guardar nuevo PIN"
                    : "Mostrar por 1 minuto"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function CounterSwitch({
  counter,
}: {
  counter: ReturnType<typeof useCounter>;
}) {
  const { internal, asking, reset, ask } = counter;
  const label = internal
    ? "Ocultar datos internos"
    : "Modo mostrador · Ver datos internos";
  return (
    <>
      <button
        className={"counter-switch" + (internal ? " exposed" : "")}
        onClick={internal ? reset : ask}
        aria-label={label}
        title={label}
      >
        {internal ? <Eye /> : <LockKeyhole />}
        <span>{internal ? "Ocultar datos" : "Mostrador"}</span>
      </button>
      {asking && <PinDialog counter={counter} />}
    </>
  );
}

export function CoveredCash({ ask }: { ask: () => void }) {
  return (
    <>
      <ModuleTitle icon={Wallet}>Caja</ModuleTitle>
      <section className="card covered-cash">
        <ShieldCheck size={38} />
        <h2>Modo mostrador activo</h2>
        <p>Los cobros, saldos y ganancias requieren el PIN del propietario.</p>
        <Button kind="primary" onClick={ask}>
          <Eye />
          Ver datos de caja
        </Button>
      </section>
    </>
  );
}
