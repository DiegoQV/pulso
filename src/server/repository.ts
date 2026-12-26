import { atomic } from "./database";
import { type Data, type Command, publicOrder } from "@/domain/model";
import { execute } from "./service";
import { seed } from "./seed";
export interface Repository {
  read(): Promise<Data>;
  write(command: Command): Promise<{ data: Data; id: string }>;
  track(
    token: string,
    decision?: { approve: boolean; version: number },
  ): Promise<ReturnType<typeof publicOrder>>;
}
function transaction<T>(fn: (data: Data) => T, write = false): T {
  return atomic((db) => {
    db.exec(
      "CREATE TABLE IF NOT EXISTS demo(id INTEGER PRIMARY KEY, body TEXT NOT NULL)",
    );
    const row = db.prepare("SELECT body FROM demo WHERE id=1").get();
    const data: Data = row ? JSON.parse(String(row.body)) : seed();
    const result = fn(data);
    if (write || !row)
      db.prepare("INSERT OR REPLACE INTO demo VALUES(1,?)").run(
        JSON.stringify(data),
      );
    return result;
  });
}
export const repository: Repository = {
  async read() {
    return transaction((db) => db);
  },
  async write(command) {
    return transaction((data) => ({ id: execute(data, command), data }), true);
  },
  async track(token, decision) {
    return transaction((db) => {
      const o = db.orders.find(
        (o) => o.token === token && o.expires > Date.now(),
      );
      if (!o) throw new Error("Enlace inválido, revocado o vencido");
      if (decision) {
        if (o.state !== "Pendiente de aprobación")
          throw new Error("El presupuesto ya no está pendiente");
        execute(
          db,
          {
            type: "state",
            to: decision.approve ? "Aprobado" : "Rechazado",
            version: decision.version,
            id: o.id,
            note: "Confirmado en el portal privado",
          },
          "Cliente",
        );
      }
      return publicOrder(
        o,
        db.devices.find((d) => d.id === o.deviceId)!,
      );
    }, !!decision);
  },
};
