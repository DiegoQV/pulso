import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { unlinkSync, writeFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { activationPath, atomic } from "./database";

const pin = z.string().regex(/^[0-9]{6,12}$/);
const fresh = pin.refine(
  (p) =>
    !/^([0-9])\1+$/.test(p) &&
    !"01234567890123456789".includes(p) &&
    !"98765432109876543210".includes(p),
);
export const credentials = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("activate"),
    key: z.string().trim().min(1).max(80),
    pin: fresh,
  }),
  z.object({ action: z.literal("unlock"), pin }),
  z.object({ action: z.literal("change"), pin, next: fresh }),
]);
type RecordRow = {
  digest: Uint8Array | null;
  salt: Uint8Array | null;
  activation: Uint8Array | null;
  failures: number;
  until_ms: number;
};
function keyHash(key: string) {
  return createHash("sha256").update(key.trim().toUpperCase()).digest();
}
function derive(value: string, salt: Uint8Array) {
  return scryptSync(value, salt, 32, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 192 * 1024 * 1024,
  });
}
function load(db: DatabaseSync): RecordRow {
  db.exec(
    "CREATE TABLE IF NOT EXISTS owner_pin(id INTEGER PRIMARY KEY CHECK(id=1),digest BLOB,salt BLOB,activation BLOB,failures INTEGER NOT NULL DEFAULT 0,until_ms INTEGER NOT NULL DEFAULT 0)",
  );
  const row = db.prepare("SELECT * FROM owner_pin WHERE id=1").get() as
    RecordRow | undefined;
  if (row) return row;
  const key = randomBytes(16).toString("hex").toUpperCase();
  writeFileSync(activationPath, key, { flag: "wx", mode: 0o600 });
  db.prepare("INSERT INTO owner_pin(id,activation) VALUES (1,?)").run(
    keyHash(key),
  );
  return {
    activation: keyHash(key),
    digest: null,
    salt: null,
    failures: 0,
    until_ms: 0,
  };
}
export function ownerStatus() {
  return atomic((db) => ({ configured: !!load(db).digest }));
}
const denied = { error: "Credencial incorrecta.", status: 403 } as const;
const blocked = {
  error: "Demasiados intentos. Espera 15 minutos antes de volver a intentar.",
  status: 429,
} as const;

// The verification and persistent retry counter share one transaction across local servers.
export function verifyOwner(input: z.infer<typeof credentials>) {
  const result = atomic((db) => {
    const row = load(db);
    if (row.until_ms > Date.now()) return blocked;
    if (input.action === "activate" && row.digest)
      return { error: "El PIN ya está configurado.", status: 409 };
    if (input.action !== "activate" && !row.digest)
      return { error: "Primero activa el PIN del propietario.", status: 403 };
    const valid =
      input.action === "activate"
        ? row.activation && timingSafeEqual(row.activation, keyHash(input.key))
        : row.salt &&
          row.digest &&
          timingSafeEqual(row.digest, derive(input.pin, row.salt));
    if (!valid) {
      const count = row.failures + 1;
      const lock = count >= 5;
      db.prepare("UPDATE owner_pin SET failures=?,until_ms=? WHERE id=1").run(
        lock ? 0 : count,
        lock ? Date.now() + 900000 : 0,
      );
      return lock ? blocked : denied;
    }
    if (input.action !== "unlock") {
      const salt = randomBytes(16);
      const hash = derive(
        input.action === "activate" ? input.pin : input.next,
        salt,
      );
      db.prepare(
        "UPDATE owner_pin SET salt=?,digest=?,activation=NULL WHERE id=1",
      ).run(salt, hash);
    }
    db.exec("UPDATE owner_pin SET failures=0,until_ms=0 WHERE id=1");
    return { status: 200 };
  });
  if (input.action === "activate" && result.status === 200) {
    try {
      unlinkSync(activationPath);
    } catch {
      /* Already invalidated in the database. */
    }
  }
  return result;
}
