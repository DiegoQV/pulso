import { cloud } from "./server/cloud-config";
import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

// Loopback demo only. A visit to the customer portal never issues the workshop cookie.
const session = randomBytes(32).toString("hex");
export function proxy(req: NextRequest) {
  if (cloud()) return NextResponse.next();
  const host = req.headers.get("host") || "";
  const blocked = () =>
    NextResponse.json(
      { error: "Abre el panel local para iniciar la demo." },
      { status: 403 },
    );
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return blocked();
  if (req.nextUrl.pathname === "/") {
    const res = NextResponse.next();
    res.cookies.set("pulso_local", session, {
      path: "/api/demo",
      httpOnly: true,
      sameSite: "strict",
    });
    return res;
  }
  if (req.cookies.get("pulso_local")?.value !== session) return blocked();
  return NextResponse.next();
}
export const config = { matcher: ["/", "/api/demo/:path*"] };
