import { randomUUID } from "node:crypto";
import { type Data, type Command, publicOrder } from "@/domain/model";
import { admin, config } from "./cloud-config";
import { execute } from "./service";

const empty = (): Data => ({
  customers: [],
  devices: [],
  orders: [],
  stock: [],
  audit: [],
  keys: [],
});
type Snapshot = { revision: number; body: Data };
const path = () => "/rest/v1/pulso_snapshots?branch_id=eq." + config().branch;
async function load(): Promise<Snapshot> {
  const res = await admin(path() + "&select=revision,body");
  if (!res.ok) throw new Error("No se pudo leer la base de PULSO.");
  const rows = (await res.json()) as Snapshot[];
  if (rows[0]) return rows[0];
  const insert = await admin("/rest/v1/pulso_snapshots?on_conflict=branch_id", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates" },
    body: JSON.stringify({
      branch_id: config().branch,
      revision: 0,
      body: empty(),
    }),
  });
  if (!insert.ok)
    throw new Error("Configura la sede y aplica la migración de PULSO.");
  const again = await admin(path() + "&select=revision,body");
  const result = (await again.json()) as Snapshot[];
  if (!again.ok || !result[0])
    throw new Error("No se pudo inicializar la sede.");
  return result[0];
}
const bucket = "/storage/v1/object/";
const ref = "pulso-object:";
async function upload(data: Data) {
  for (const order of data.orders)
    for (const photo of order.photos) {
      if (!photo.src.startsWith("data:image/jpeg;base64,")) continue;
      const object = config().branch + "/" + randomUUID() + ".jpg";
      const res = await admin(bucket + "pulso-photos/" + object, {
        method: "POST",
        headers: { "Content-Type": "image/jpeg" },
        body: Buffer.from(photo.src.split(",")[1], "base64"),
      });
      if (!res.ok) throw new Error("No se pudo guardar una fotografía.");
      photo.src = ref + object;
    }
}
async function signed(src: string) {
  if (!src.startsWith(ref)) return src;
  const object = src.slice(ref.length);
  if (!object.startsWith(config().branch + "/"))
    throw new Error("Fotografía inválida.");
  const res = await admin(bucket + "sign/pulso-photos/" + object, {
    method: "POST",
    body: JSON.stringify({ expiresIn: 300 }),
  });
  if (!res.ok) throw new Error("No se pudo consultar una fotografía.");
  const json = (await res.json()) as { signedURL: string };
  return config().url + "/storage/v1" + json.signedURL;
}
async function view(data: Data, privatePhotos = false): Promise<Data> {
  const copy = structuredClone(data);
  await Promise.all(
    copy.orders.flatMap((o) =>
      o.photos.map(async (p) => {
        p.src = p.shared || privatePhotos ? await signed(p.src) : "";
      }),
    ),
  );
  return copy;
}
async function commit(snapshot: Snapshot) {
  await upload(snapshot.body);
  const res = await admin(path() + "&revision=eq." + snapshot.revision, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      revision: snapshot.revision + 1,
      body: snapshot.body,
    }),
  });
  if (!res.ok) throw new Error("No se pudieron guardar los cambios.");
  const rows = (await res.json()) as unknown[];
  if (!rows.length)
    throw new Error(
      "Otra persona actualizó el taller. Recarga y vuelve a intentar.",
    );
}
export async function cloudRead(privatePhotos = false) {
  return view((await load()).body, privatePhotos);
}
export async function cloudWrite(
  command: Command,
  actor: string,
  owner: boolean,
) {
  const snapshot = await load();
  if (command.type === "state" && command.quote && !owner) {
    command = { ...command, quote: { ...command.quote, cost: 0 } };
  }
  const id = execute(snapshot.body, command, actor);
  if (
    !owner &&
    command.type === "state" &&
    command.to === "Pendiente de aprobación"
  ) {
    snapshot.body.orders.find((o) => o.id === id)!.costPending = true;
  }
  await commit(snapshot);
  return { id, data: await view(snapshot.body) };
}
export async function cloudTrack(
  token: string,
  decision?: { approve: boolean; version: number },
) {
  const snapshot = await load();
  const o = snapshot.body.orders.find(
    (item) => item.token === token && item.expires > Date.now(),
  );
  if (!o) throw new Error("Enlace inválido o vencido.");
  if (decision) {
    if (o.state !== "Pendiente de aprobación")
      throw new Error("El presupuesto ya no está pendiente.");
    execute(
      snapshot.body,
      {
        type: "state",
        to: decision.approve ? "Aprobado" : "Rechazado",
        version: decision.version,
        id: o.id,
        note: "Confirmado en el portal privado",
      },
      "Cliente",
    );
    await commit(snapshot);
  }
  const device = snapshot.body.devices.find((d) => d.id === o.deviceId);
  if (!device) throw new Error("Equipo inexistente.");
  const result = publicOrder(o, device);
  result.photos = await Promise.all(result.photos.map(signed));
  return result;
}
