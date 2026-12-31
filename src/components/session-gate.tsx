"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Button, Field, Logo } from "./ui";
export type SessionUser = {
  id: string;
  name: string;
  role: string;
  canReceive: boolean;
};
export async function sessionAction(action: string, data: object = {}) {
  const res = await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
    cache: "no-store",
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "No se pudo iniciar sesión.");
  return body as { user: SessionUser };
}
export function SessionGate({
  children,
}: {
  children: (user?: SessionUser) => ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<SessionUser>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"local" | "cloud">("cloud");
  async function check() {
    setError("");
    try {
      const res = await fetch("/api/session", { cache: "no-store" });
      const body = await res.json();
      setMode(body.mode);
      if (!res.ok) throw new Error(body.error || "Configuración incompleta.");
      if (body.mode === "cloud" && !body.user) {
        try {
          setUser((await sessionAction("refresh")).user);
        } catch {
          setUser(undefined);
        }
      } else setUser(body.user || undefined);
      setReady(true);
    } catch (e) {
      setReady(false);
      setError(
        e instanceof Error ? e.message : "No se pudo conectar con PULSO.",
      );
    }
  }
  useEffect(() => {
    queueMicrotask(() => {
      void check();
    });
  }, []);
  if (ready && (mode === "local" || user)) return children(user);
  return (
    <main className="portal stack">
      <Logo />
      {!ready ? (
        <section className="card inset stack">
          <h1>PULSO</h1>
          <p role="status">{error || "Comprobando acceso…"}</p>
          {error && <Button onClick={() => void check()}>Reintentar</Button>}
        </section>
      ) : (
        <form
          className="card inset stack"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            const f = new FormData(e.currentTarget);
            try {
              setUser(
                (
                  await sessionAction("login", {
                    email: f.get("email"),
                    password: f.get("password"),
                  })
                ).user,
              );
            } catch (err) {
              setError(err instanceof Error ? err.message : "Acceso denegado.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <h1>Acceso al taller</h1>
          <p>Ingresa con tu cuenta autorizada de PULSO.</p>
          <Field label="Correo">
            <input name="email" type="email" autoComplete="username" required />
          </Field>
          <Field label="Contraseña">
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </Field>
          {error && (
            <p className="red" role="alert">
              {error}
            </p>
          )}
          <Button kind="primary" type="submit" disabled={busy}>
            {busy ? "Ingresando…" : "Iniciar sesión"}
          </Button>
        </form>
      )}
    </main>
  );
}
