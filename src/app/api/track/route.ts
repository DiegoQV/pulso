import { z } from "zod";
import { repository } from "@/server/repository";
export async function POST(req: Request) {
  const input = z
    .object({
      token: z.string().regex(/^[a-f0-9]{64}$/),
      decision: z.object({ approve: z.boolean(), version: z.int() }).optional(),
    })
    .safeParse(await req.json().catch(() => null));
  if (input.success)
    try {
      return Response.json(
        await repository.track(input.data.token, input.data.decision),
      );
    } catch {}
  return Response.json(
    {
      error:
        "Enlace no válido o solicitud desactualizada. Vuelve a consultar el estado.",
    },
    { status: 400 },
  );
}
