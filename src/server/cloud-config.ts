export const cloud = () =>
  process.env.PULSO_MODE === "cloud" || process.env.VERCEL === "1";
export class ConfigurationError extends Error {}
export function config() {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const anon = process.env.SUPABASE_ANON_KEY?.trim();
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const branch = process.env.PULSO_BRANCH_ID?.trim();
  const issues: string[] = [];
  if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url))
    issues.push("SUPABASE_URL");
  if (!anon) issues.push("SUPABASE_ANON_KEY");
  if (!service) issues.push("SUPABASE_SERVICE_ROLE_KEY");
  if (
    !branch ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      branch,
    )
  )
    issues.push("PULSO_BRANCH_ID");
  if (issues.length || !url || !anon || !service || !branch)
    throw new ConfigurationError(
      "Revisa estas variables en Vercel: " + issues.join(", "),
    );
  return { url, anon, service, branch };
}
export async function admin(path: string, init: RequestInit = {}) {
  const c = config();
  const headers = new Headers(init.headers);
  headers.set("apikey", c.service);
  if (c.service.startsWith("sb_secret_")) headers.delete("Authorization");
  else headers.set("Authorization", "Bearer " + c.service);
  if (init.body && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  return fetch(c.url + path, { ...init, headers, cache: "no-store" });
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    const u = new URL(origin);
    return (
      u.host === req.headers.get("host") &&
      (u.protocol === "https:" ||
        (u.protocol === "http:" &&
          /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(u.host)))
    );
  } catch {
    return false;
  }
}
