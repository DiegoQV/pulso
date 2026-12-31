import { repository } from "@/server/repository";
import { commands } from "@/domain/model";
import { counterView } from "@/server/counter";
import { access } from "@/server/access";
import { cloud } from "@/server/cloud-config";
import { allowedCommand, forbidden } from "@/server/cloud-auth";
import { cloudPin } from "@/server/cloud-pin";
import { verifyOwner } from "@/server/owner";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const user = await access(req);
  if (user instanceof Response) return user;
  try {
    return Response.json(counterView(await repository.read()), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return Response.json(
      { error: "No se pudo consultar el taller." },
      { status: 503 },
    );
  }
}
export async function POST(req: Request) {
  const user = await access(req);
  if (user instanceof Response) return user;
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return forbidden();
  const parsed = commands.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: "Revisa los datos del formulario." },
      { status: 400 },
    );
  const cmd = parsed.data;
  if (
    cloud() &&
    !(cmd.type === "intake" && user.canReceive) &&
    !allowedCommand(
      user.role,
      cmd.type,
      cmd.type === "state" ? cmd.to : undefined,
    )
  )
    return forbidden();
  try {
    if (cmd.type === "cost") {
      if (user.role !== "Propietario") return forbidden();
      if (cloud()) {
        const error = await cloudPin(user.id, cmd.pin);
        if (error) return error;
      } else {
        const result = verifyOwner({ action: "unlock", pin: cmd.pin });
        if ("error" in result)
          return Response.json(
            { error: result.error },
            { status: result.status },
          );
      }
    }
    const result = cloud()
      ? await (
          await import("@/server/cloud-repository")
        ).cloudWrite(cmd, user.name, user.role === "Propietario")
      : await repository.write(cmd);
    return Response.json({ id: result.id, data: counterView(result.data) });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof Error && e.constructor === Error && !("code" in e)
            ? e.message
            : "No se pudo guardar la operación",
      },
      { status: 409 },
    );
  }
}
