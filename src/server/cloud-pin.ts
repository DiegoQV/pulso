import { createHash, timingSafeEqual } from "node:crypto";
import { admin } from "./cloud-config";
export async function cloudPin(
  user: string,
  pin: string,
): Promise<Response | null> {
  const expected = process.env.PULSO_OWNER_PIN;
  if (!expected || !/^[0-9]{6,12}$/.test(expected))
    return Response.json(
      { error: "Configura PULSO_OWNER_PIN en el servidor." },
      { status: 503 },
    );
  async function attempt(reset: boolean) {
    const res = await admin("/rest/v1/rpc/pulso_pin_attempt", {
      method: "POST",
      body: JSON.stringify({ p_user: user, p_reset: reset }),
    });
    if (!res.ok) throw new Error("No se pudo verificar el PIN.");
    return (await res.json()) as boolean;
  }
  try {
    if (!(await attempt(false)))
      return Response.json(
        { error: "Espera 15 minutos antes de volver a intentar." },
        { status: 429 },
      );
    const hash = (s: string) => createHash("sha256").update(s).digest();
    if (!timingSafeEqual(hash(pin), hash(expected)))
      return Response.json({ error: "PIN incorrecto." }, { status: 403 });
    await attempt(true);
    return null;
  } catch {
    return Response.json(
      { error: "No se pudo verificar el PIN." },
      { status: 503 },
    );
  }
}
