import type { Bill, Command, Data, PublicOrder } from "@/domain/model";
let refreshing: Promise<boolean> | undefined;
async function refreshSession() {
  if (!refreshing)
    refreshing = fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "refresh" }),
    })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        refreshing = undefined;
      });
  return refreshing;
}
async function request<T>(path: string, body?: unknown): Promise<T> {
  const options: RequestInit = {
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  };
  let res = await fetch("/api/" + path, options);
  if (res.status === 401) {
    if (await refreshSession()) res = await fetch("/api/" + path, options);
    else {
      window.location.reload();
      throw new Error("La sesión venció.");
    }
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Error al procesar la solicitud");
  return data;
}
export const api = {
  ownerStatus: () => request<{ configured: boolean }>("demo/owner"),
  activate: (key: string, pin: string) =>
    request<{ ok: true }>("demo/owner", { action: "activate", key, pin }),
  unlock: (pin: string) =>
    request<{ data: Data }>("demo/owner", { action: "unlock", pin }),
  changePin: (pin: string, next: string) =>
    request<{ ok: true }>("demo/owner", { action: "change", pin, next }),
  bill: (id: string, version: number) =>
    request<Bill>("demo/bill", { id, version }),
  read: () => request<Data>("demo"),
  findDni: (dni: string) =>
    request<{ id: string | null }>("demo/customer", { dni }),
  save: (command: Command) =>
    request<{ id: string; data: Data }>("demo", command),
  track: (token: string, decision?: { approve: boolean; version: number }) =>
    request<PublicOrder>("track", { token, decision }),
};
