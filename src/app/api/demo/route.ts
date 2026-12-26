import { repository } from "@/server/repository";
import { commands } from "@/domain/model";
import { local } from "@/server/local";
import { counterView } from "@/server/counter";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (!local(req))
    return Response.json(
      { error: "Demo disponible solo en localhost" },
      { status: 403 },
    );
  return Response.json(counterView(await repository.read()));
}
export async function POST(req: Request) {
  if (
    !local(req) ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return new Response(null, { status: 403 });
  const parsed = commands.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      {
        error: "Revisa los datos de " + parsed.error.issues[0].path.join(" · "),
      },
      { status: 400 },
    );
  try {
    const { id, data } = await repository.write(parsed.data);
    return Response.json({ id, data: counterView(data) });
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
