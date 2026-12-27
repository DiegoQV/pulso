import { NextResponse } from "next/server";
import {
  cloud,
  config,
  sameOrigin,
  ConfigurationError,
} from "@/server/cloud-config";
import {
  grant,
  identify,
  identifyToken,
  refreshToken,
  setSession,
  PermissionVerificationError,
} from "@/server/cloud-auth";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (!cloud()) return NextResponse.json({ mode: "local" });
  try {
    config();
    const user = await identify(req);
    return NextResponse.json(
      { mode: "cloud", user },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      {
        mode: "cloud",
        error:
          error instanceof ConfigurationError
            ? error.message
            : "Revisa la configuración de Supabase en el servidor.",
      },
      { status: 503 },
    );
  }
}
export async function POST(req: Request) {
  if (
    !cloud() ||
    !sameOrigin(req) ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return NextResponse.json(
      { error: "Solicitud no permitida." },
      { status: 403 },
    );
  try {
    const input = (await req.json()) as {
      action?: string;
      email?: string;
      password?: string;
    };
    if (input.action === "logout") {
      const res = NextResponse.json({ ok: true });
      setSession(res, null);
      return res;
    }
    const refresh = refreshToken(req);
    const tokens =
      input.action === "refresh" && refresh
        ? await grant({ refresh_token: refresh }, "refresh_token")
        : input.action === "login" &&
            typeof input.email === "string" &&
            typeof input.password === "string" &&
            input.email.length <= 254 &&
            input.password.length <= 1024
          ? await grant(
              { email: input.email.trim(), password: input.password },
              "password",
            )
          : null;
    const user = tokens && (await identifyToken(tokens.access_token));
    if (!tokens || !user) {
      const res = NextResponse.json(
        { error: "Acceso denegado. Verifica tus credenciales y tu sede." },
        { status: 401 },
      );
      setSession(res, null);
      return res;
    }
    const res = NextResponse.json({ user });
    setSession(res, tokens);
    return res;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof PermissionVerificationError
            ? error.message
            : "No se pudo conectar con Supabase. Revisa la URL y las claves del servidor.",
      },
      { status: 503 },
    );
  }
}
