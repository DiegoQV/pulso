import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { unlink } from "node:fs/promises";
export default async function setup() {
  const id = "test-" + Date.now();
  process.env.PULSO_FIXTURE = id;
  const proc = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3177",
    ],
    {
      env: { ...process.env, PULSO_TEST: id },
      windowsHide: true,
      stdio: "inherit",
    },
  );
  for (let i = 0; i < 80; i++) {
    await delay(250);
    if (proc.exitCode !== null) throw Error("Puerto de prueba no disponible");
    if (
      await fetch("http://127.0.0.1:3177/")
        .then((r) => r.ok)
        .catch(() => false)
    )
      return async () => {
        proc.kill();
        await unlink(".pulso/" + id + ".sqlite").catch(() => {});
        await unlink(".pulso/" + id + ".txt").catch(() => {});
      };
  }
  proc.kill();
  throw Error("El servidor de prueba no respondió");
}
