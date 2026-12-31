"use client";
import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  ChevronRight,
  Check,
  Keyboard,
  Mic,
  Square,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { Button, Modal } from "@/components/ui";
import { interpret, labels, type Draft, type Slot } from "@/domain/dictation";
import { date, money } from "@/domain/model";

interface SpeechSession {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (e: {
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechConstructor = new () => SpeechSession;
function speechEngine() {
  const browser = window as Window & {
    SpeechRecognition?: SpeechConstructor;
    webkitSpeechRecognition?: SpeechConstructor;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}
function display(k: Slot, v: string) {
  if (k === "dni" || k === "serial" || k === "phone")
    return "•••• " + v.slice(-4);
  if (k === "estimate") return money(Number(v));
  if (k === "due") return date(v);
  return v;
}

export function VoiceEntry({
  initial,
  apply,
  selectedCustomer,
  selectedDevice,
}: {
  initial: boolean;
  apply: (v: Draft) => void;
  selectedCustomer: boolean;
  selectedDevice: boolean;
}) {
  const [open, setOpen] = useState(initial);
  return (
    <>
      <button
        type="button"
        className="voice-entry"
        aria-label="Dictar recepción"
        onClick={() => setOpen(true)}
      >
        <span className="voice-icon">
          <Mic />
        </span>
        <span className="grow">
          <b>Dictar recepción</b>
          <small>Completa varios campos de una vez</small>
        </span>
        <AudioLines aria-hidden="true" />
        <ChevronRight />
      </button>
      {open && (
        <VoicePanel
          close={() => setOpen(false)}
          {...{ apply, selectedCustomer, selectedDevice }}
        />
      )}
    </>
  );
}
function VoicePanel({
  close,
  apply,
  selectedCustomer,
  selectedDevice,
}: {
  close: () => void;
  apply: (v: Draft) => void;
  selectedCustomer: boolean;
  selectedDevice: boolean;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const session = useRef<SpeechSession | null>(null);
  const [text, edit] = useState("");
  const [partial, preview] = useState("");
  const [listening, listen] = useState(false);
  const [error, warn] = useState("");
  const Engine = speechEngine();
  const transcript = [text, partial].filter(Boolean).join(" ");
  const { draft, warnings } = interpret(transcript);
  const ignored: Slot[] = [];
  if (selectedCustomer) ignored.push("name", "phone", "dni");
  if (selectedDevice) ignored.push("brand", "model", "color", "serial");
  const slots = (Object.keys(draft) as Slot[]).filter(
    (k) => !ignored.includes(k),
  );
  if (ignored.some((k) => draft[k]))
    warnings.push("Se conservarán el cliente o equipo ya seleccionados.");
  useEffect(() => {
    function cancel() {
      const s = session.current;
      session.current = null;
      s?.abort();
    }
    function hide() {
      if (document.hidden && session.current) {
        cancel();
        listen(false);
        preview("");
        warn("Se detuvo el micrófono al salir de PULSO.");
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      cancel();
    };
  }, []);
  useEffect(() => {
    if (!listening) return;
    const timer = setTimeout(() => session.current?.stop(), 60000);
    return () => clearTimeout(timer);
  }, [listening]);
  function toggle() {
    if (!Engine) {
      input.current?.focus();
      return;
    }
    if (session.current) {
      session.current.stop();
      return;
    }
    warn("");
    try {
      const s = new Engine();
      session.current = s;
      s.lang = "es-PE";
      s.interimResults = true;
      s.continuous = true;
      const finish = () => {
        if (session.current !== s) return;
        session.current = null;
        preview("");
        listen(false);
      };
      s.onresult = (event) => {
        if (session.current !== s) return;
        const results = Array.from(event.results);
        const words = (final: boolean) =>
          results
            .filter((r) => r.isFinal === final)
            .map((r) => r[0].transcript.trim())
            .join(" ");
        const full = [text, words(true)].filter(Boolean).join(", ");
        edit(full.slice(0, 1400));
        preview(words(false).slice(0, Math.max(0, 1400 - full.length)));
        if (full.length >= 1400) {
          s.stop();
          warn("Se alcanzó el límite de texto. Revisa los últimos datos.");
        }
      };
      s.onend = finish;
      s.onerror = (event) => {
        if (session.current !== s) return;
        finish();
        warn(
          event.error === "not-allowed"
            ? "Permiso de micrófono denegado. Puedes dictar desde tu teclado."
            : "No se entendió el audio. Vuelve a intentar o usa el teclado.",
        );
      };
      listen(true);
      s.start();
    } catch {
      session.current = null;
      listen(false);
      warn("No se pudo activar el micrófono. Usa el dictado del teclado.");
    }
  }
  return (
    <Modal title="Dictar recepción" close={close}>
      <div className="voice-panel stack">
        <div className={"voice-stage" + (listening ? " listening" : "")}>
          <button
            type="button"
            onClick={toggle}
            aria-label={
              listening
                ? "Detener dictado"
                : Engine
                  ? "Activar micrófono"
                  : "Usar teclado"
            }
          >
            {listening ? (
              <Square fill="currentColor" />
            ) : Engine ? (
              <Mic />
            ) : (
              <Keyboard />
            )}
          </button>
          <div>
            <b aria-live="polite">
              {listening
                ? "Escuchando…"
                : Engine
                  ? "Toca para hablar"
                  : "Usa el micrófono del teclado"}
            </b>
            {listening ? (
              <div className="voice-bars" aria-hidden="true">
                {[
                  9, 15, 24, 12, 19, 28, 12, 22, 8, 16, 11, 25, 17, 8, 19, 12,
                  10,
                ].map((h, i) => (
                  <i
                    key={i}
                    style={{ height: h, animationDelay: -(i * 0.19) + "s" }}
                  />
                ))}
              </div>
            ) : (
              <small>Español · Perú</small>
            )}
          </div>
        </div>
        <small>
          El navegador o teclado puede enviar audio a sus servidores. PULSO no
          guarda el audio. Escribe los datos sensibles a mano.
        </small>
        <label className="field">
          Dicta o escribe
          <textarea
            ref={input}
            maxLength={1400}
            rows={4}
            autoComplete="off"
            readOnly={listening}
            value={transcript}
            onChange={(e) => {
              edit(e.target.value);
              warn("");
            }}
            placeholder="Cliente Ana Díaz, equipo Samsung A54 negro, falla pantalla rota, precio 250 soles, entrega mañana a las cinco de la tarde."
          />
        </label>
        {error && (
          <small role="alert" className="red">
            {error}
          </small>
        )}
        <div className="between">
          <b>
            {slots.length
              ? "Datos detectados · " + slots.length
              : "Guía de dictado"}
          </b>
          {!!text && (
            <Button
              kind="link"
              disabled={listening}
              onClick={() => {
                edit("");
                warn("");
                input.current?.focus();
              }}
            >
              <Trash2 />
              Limpiar
            </Button>
          )}
        </div>
        {slots.length ? (
          <dl className="voice-preview">
            {slots.map((k) => (
              <div key={k}>
                <dt>
                  <Check />
                  {labels[k]}
                </dt>
                <dd>{display(k, draft[k]!)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <small>
            Di el campo y su valor, por ejemplo «equipo Redmi Note 13, falla no
            carga, primero diagnóstico». Puedes agregar teléfono, color,
            accesorios, precio y entrega.
          </small>
        )}
        {warnings.map((w) => (
          <small key={w} className="row amber">
            <TriangleAlert size={15} />
            {w}
          </small>
        ))}
        <small>
          Se actualizarán solo los campos detectados. Revisa cada paso antes de
          crear la orden.
        </small>
        <div className="between voice-buttons">
          <Button onClick={close}>Descartar</Button>
          <Button
            kind="primary"
            disabled={!slots.length || listening}
            onClick={() => {
              apply(Object.fromEntries(slots.map((k) => [k, draft[k]])));
              close();
            }}
          >
            Aplicar al formulario
            <ChevronRight />
          </Button>
        </div>
      </div>
    </Modal>
  );
}
