import { NextResponse } from "next/server";
import { admin, config } from "./cloud-config";

export class PermissionVerificationError extends Error {}
export type Identity = {
  id: string;
  name: string;
  role: string;
  canReceive?: boolean;
};
const cookie = (req: Request, name: string) =>
  (req.headers.get("cookie") || "")
    .split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(name + "="))
    ?.slice(name.length + 1) || "";
type Tokens = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};
export async function grant(
  body: object,
  kind: "password" | "refresh_token",
): Promise<Tokens | null> {
  const c = config();
  const res = await fetch(c.url + "/auth/v1/token?grant_type=" + kind, {
    method: "POST",
    headers: { apikey: c.anon, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return res.ok ? ((await res.json()) as Tokens) : null;
}
export function setSession(res: NextResponse, tokens: Tokens | null) {
  const opts = {
    httpOnly: true,
    secure:
      process.env.NODE_ENV === "production" &&
      process.env.PULSO_MODE !== "cloud-local",
    sameSite: "strict" as const,
    path: "/",
  };
  res.cookies.set("pulso_access", tokens?.access_token || "", {
    ...opts,
    maxAge: tokens ? tokens.expires_in : 0,
  });
  res.cookies.set("pulso_refresh", tokens?.refresh_token || "", {
    ...opts,
    maxAge: tokens ? 30 * 86400 : 0,
  });
}
export function refreshToken(req: Request) {
  return cookie(req, "pulso_refresh");
}
export async function identifyToken(access: string): Promise<Identity | null> {
  if (!access) return null;
  const c = config();
  const user = await fetch(c.url + "/auth/v1/user", {
    headers: { apikey: c.anon, Authorization: "Bearer " + access },
    cache: "no-store",
  });
  if (!user.ok) return null;
  const u = (await user.json()) as { id: string; email?: string };
  if (!/^[0-9a-f-]{36}$/i.test(u.id)) return null;
  const res = await admin(
    "/rest/v1/memberships?select=role_id,profiles(display_name)&branch_id=eq." +
      c.branch +
      "&user_id=eq." +
      u.id +
      "&active=eq.true",
  );
  if (!res.ok)
    throw new PermissionVerificationError(
      "No se pudieron verificar los permisos del taller. Revisa SUPABASE_SERVICE_ROLE_KEY y la conexión de Supabase.",
    );
  const rows = (await res.json()) as {
    role_id: string;
    profiles: { display_name: string } | null;
  }[];
  const row = rows[0];
  if (
    !row ||
    ![
      "Propietario",
      "Administrador",
      "Recepcionista",
      "Técnico",
      "Cajero",
    ].includes(row.role_id)
  )
    return null;
  return {
    id: u.id,
    name: row.profiles?.display_name || u.email || "Personal",
    role: row.role_id,
    canReceive:
      ["Propietario", "Administrador", "Recepcionista"].includes(row.role_id) ||
      (row.role_id === "Técnico" &&
        (process.env.PULSO_INTAKE_TECH_IDS ?? "")
          .split(",")
          .some((id) => id.trim() === u.id)),
  };
}
export async function identify(req: Request) {
  return identifyToken(cookie(req, "pulso_access"));
}
export const unauthorized = () =>
  Response.json({ error: "Inicia sesión para continuar." }, { status: 401 });
export const forbidden = () =>
  Response.json(
    { error: "No tienes permiso para esta operación." },
    { status: 403 },
  );
export function allowedCommand(role: string, type: string, to?: string) {
  if (type === "cost") return role === "Propietario";
  if (role === "Propietario" || role === "Administrador") return true;
  if (type === "payment") return role === "Cajero";
  if (
    type === "customer" ||
    type === "device" ||
    type === "intake" ||
    type === "access"
  )
    return role === "Recepcionista";
  if (type === "state") {
    if (role === "Técnico")
      return [
        "En diagnóstico",
        "Pendiente de aprobación",
        "En reparación",
        "Esperando repuesto",
        "Control de calidad",
        "Listo para entregar",
      ].includes(to || "");
    if (role === "Recepcionista")
      return [
        "Aprobado",
        "Rechazado",
        "Entregado",
        "Devuelto sin reparar",
      ].includes(to || "");
  }
  return type === "assign" && role === "Técnico";
}
