import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";

const test = /^test-[0-9]+$/.test(process.env.PULSO_TEST || "");
const prefix = test ? process.env.PULSO_TEST : "demo";
export const activationPath = test
  ? ".pulso/" + prefix + ".txt"
  : ".pulso/activacion.txt";

export function atomic<T>(run: (db: DatabaseSync) => T): T {
  mkdirSync(".pulso", { recursive: true });
  const db = new DatabaseSync(".pulso/" + prefix + ".sqlite");
  try {
    db.exec("PRAGMA busy_timeout=5000; BEGIN IMMEDIATE");
    const result = run(db);
    db.exec("COMMIT");
    return result;
  } finally {
    db.close();
  }
}
