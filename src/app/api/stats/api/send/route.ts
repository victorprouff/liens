import { getUmamiConfig, forwardedHeaders } from "@/lib/umami";

const MAX_BODY = 16 * 1024;

/** Relays tracker events to Umami (see src/lib/umami.ts). */
export async function POST(req: Request) {
  const config = getUmamiConfig();
  if (!config) return new Response(null, { status: 204 });

  const body = await req.text();
  if (body.length > MAX_BODY) return new Response("Payload too large", { status: 413 });

  const fwd = forwardedHeaders(req.headers);
  const cache = req.headers.get("x-umami-cache");
  if (cache) fwd["x-umami-cache"] = cache;

  try {
    const res = await fetch(`${config.baseUrl}/api/send`, {
      method: "POST",
      headers: fwd,
      body,
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    return new Response(await res.text(), {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "text/plain" },
    });
  } catch {
    return new Response(null, { status: 204 });
  }
}
