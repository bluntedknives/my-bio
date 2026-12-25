export const runtime = "nodejs";
export const revalidate = 0;

/** Proxied so the browser never talks to Lanyard directly. */
export async function GET(request: Request) {
  const user = new URL(request.url).searchParams.get("user");
  if (!user) return Response.json({ error: "missing user" }, { status: 400 });

  try {
    const upstream = await fetch(`https://api.lanyard.rest/v1/users/${encodeURIComponent(user)}`, {
      headers: { "user-agent": "my-bio" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    // An unmonitored user is a normal state, not a failure the page should shout about.
    if (upstream.status === 404) return Response.json({}, { headers: { "cache-control": "no-store" } });
    if (!upstream.ok) return Response.json({ error: "lanyard refused" }, { status: 502 });
    const body = (await upstream.json()) as { data?: unknown };
    return Response.json(body.data ?? {}, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "lanyard unreachable" }, { status: 502 });
  }
}
