// Test-only Supabase transport. Never used by the application.
const original = globalThis.fetch;
const branch = "00000000-0000-4000-8000-000000000001";
let snapshot;
let attempts = 0;
const json = (value, status = 200) => Response.json(value, { status });
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(
    typeof input === "string" || input instanceof URL ? input : input.url,
  );
  if (url.hostname !== "mock.supabase.co") return original(input, init);
  const path = url.pathname;
  const headers = new Headers(init.headers);
  if (
    (path.startsWith("/rest/") || path.startsWith("/storage/")) &&
    (headers.get("apikey") !== "sb_secret_test" || headers.has("authorization"))
  )
    return json({}, 401);
  const body = typeof init.body === "string" ? JSON.parse(init.body) : null;
  if (path === "/auth/v1/token") {
    const role =
      body?.email === "owner@test.invalid"
        ? "owner"
        : body?.email === "staff@test.invalid"
          ? "staff"
          : body?.email === "tech@test.invalid"
            ? "tech"
            : body?.email === "limited@test.invalid"
              ? "limited"
              : "";
    return role && body.password === "test-password"
      ? json({ access_token: role, refresh_token: role, expires_in: 3600 })
      : json({}, 400);
  }
  if (path === "/auth/v1/user") {
    const role = headers.get("Authorization")?.split(" ")[1];
    return ["owner", "staff", "tech", "limited"].includes(role)
      ? json({
          id:
            role === "owner"
              ? branch
              : "00000000-0000-4000-8000-00000000000" +
                (role === "staff" ? "2" : role === "tech" ? "3" : "4"),
        })
      : json({}, 401);
  }
  if (path === "/rest/v1/memberships") {
    const owner = url.searchParams.get("user_id") === "eq." + branch;
    return json([
      {
        role_id: owner
          ? "Propietario"
          : url.searchParams.get("user_id")?.endsWith("2")
            ? "Recepcionista"
            : "Técnico",
        profiles: { display_name: owner ? "Propietario" : "Personal" },
      },
    ]);
  }
  if (path === "/rest/v1/rpc/pulso_pin_attempt") {
    if (body.p_reset) attempts = 0;
    else if (++attempts > 5) return json(false);
    return json(true);
  }
  if (path === "/rest/v1/pulso_snapshots") {
    if (init.method === "POST") {
      snapshot ||= body;
      return json([]);
    }
    if (init.method === "PATCH") {
      if (
        !snapshot ||
        url.searchParams.get("revision") !== "eq." + snapshot.revision
      )
        return json([]);
      Object.assign(snapshot, body);
      return json([snapshot]);
    }
    return json(snapshot ? [snapshot] : []);
  }
  return json({}, 404);
};
