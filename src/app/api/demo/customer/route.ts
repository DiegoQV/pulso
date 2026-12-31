import { access } from "@/server/access";
import { forbidden } from "@/server/cloud-auth";
import { repository } from "@/server/repository";
import { documentNumber } from "@/domain/model";

// Exact matches only. Documents stay out of URLs and the shared workshop snapshot.
export async function POST(req: Request) {
  const user = await access(req);
  if (user instanceof Response) return user;
  if (
    (!user.canReceive && user.role !== "Propietario") ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return forbidden();
  const body = await req.json().catch(() => null);
  const dni = documentNumber.safeParse(body?.dni);
  if (!dni.success)
    return Response.json(
      { error: "El DNI debe tener ocho dígitos." },
      { status: 400 },
    );
  try {
    const data = await repository.read();
    const match = data.customers.find((c) => c.dni === dni.data);
    return Response.json(
      { id: match?.id ?? null },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      { error: "No se pudo buscar en el taller." },
      { status: 503 },
    );
  }
}
