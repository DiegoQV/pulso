import { z } from "zod";
import { currentBill } from "@/server/counter";
import { local } from "@/server/local";
import { repository } from "@/server/repository";
export async function POST(req: Request) {
  if (
    !local(req) ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return new Response(null, { status: 403 });
  const parsed = z
    .object({ id: z.string(), version: z.int() })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Orden inválida" }, { status: 400 });
  const o = (await repository.read()).orders.find(
    (x) => x.id === parsed.data.id && x.version === parsed.data.version,
  );
  const bill = o && currentBill(o);
  if (!bill)
    return Response.json(
      { error: "Orden cerrada o desactualizada. Actualiza la ficha." },
      { status: 409 },
    );
  return Response.json(bill, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
