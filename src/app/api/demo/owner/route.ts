import { credentials, ownerStatus, verifyOwner } from "@/server/owner";
import { repository } from "@/server/repository";
import { local } from "@/server/local";
export const dynamic = "force-dynamic";

export function GET(req: Request) {
  if (!local(req)) return new Response(null, { status: 403 });
  return Response.json(ownerStatus(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(req: Request) {
  if (
    !local(req) ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return new Response(null, { status: 403 });
  const input = credentials.safeParse(await req.json().catch(() => null));
  if (!input.success)
    return Response.json(
      {
        error:
          "Usa entre 6 y 12 dígitos. Evita secuencias y números repetidos.",
      },
      { status: 400 },
    );
  const result = verifyOwner(input.data);
  if ("error" in result)
    return Response.json({ error: result.error }, { status: result.status });
  // One read only. No privileged browser cookie and no reusable access token.
  return Response.json(
    input.data.action === "unlock"
      ? { data: await repository.read() }
      : { ok: true },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
