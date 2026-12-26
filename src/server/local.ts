export function local(req: Request) {
  const host = req.headers.get("host") || "";
  return (
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    (!req.headers.get("origin") ||
      req.headers.get("origin") === "http://" + host)
  );
}
