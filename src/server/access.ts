import { cloud, sameOrigin } from "./cloud-config";
import { identify, unauthorized, forbidden, type Identity } from "./cloud-auth";
import { local } from "./local";
export async function access(req: Request): Promise<Identity | Response> {
  if (!cloud())
    return local(req)
      ? { id: "local", name: "Alejandro Ruiz", role: "Propietario" }
      : forbidden();
  if (req.method !== "GET" && !sameOrigin(req)) return forbidden();
  try {
    return (await identify(req)) || unauthorized();
  } catch {
    return Response.json(
      { error: "No se pudo verificar la sesión." },
      { status: 503 },
    );
  }
}
