import { credentials, ownerStatus, verifyOwner } from "@/server/owner";
import { repository } from "@/server/repository";
import { access } from "@/server/access";
import { cloud } from "@/server/cloud-config";
import { forbidden } from "@/server/cloud-auth";
import { cloudPin } from "@/server/cloud-pin";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const user = await access(req);
  if (user instanceof Response) return user;
  if (cloud()) {
    if (user.role !== "Propietario") return forbidden();
    return Response.json(
      { configured: true },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  return Response.json(ownerStatus(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(req: Request) {
  const user = await access(req);
  if (user instanceof Response) return user;
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return forbidden();
  const input = credentials.safeParse(await req.json().catch(() => null));
  if (!input.success)
    return Response.json(
      { error: "Usa entre 6 y 12 dígitos." },
      { status: 400 },
    );
  if (cloud()) {
    if (user.role !== "Propietario") return forbidden();
    if (input.data.action !== "unlock")
      return Response.json(
        { error: "Cambia el PIN en las variables privadas de Vercel." },
        { status: 403 },
      );
    const result = await cloudPin(user.id, input.data.pin);
    if (result) return result;
    return Response.json(
      {
        data: await (await import("@/server/cloud-repository")).cloudRead(true),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const result = verifyOwner(input.data);
  if ("error" in result)
    return Response.json({ error: result.error }, { status: result.status });
  return Response.json(
    input.data.action === "unlock"
      ? { data: await repository.read() }
      : { ok: true },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
