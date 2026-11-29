import { getUmamiConfig } from "@/lib/umami";

/** Serves the Umami tracker from our own origin (see src/lib/umami.ts). */
export async function GET() {
  const config = getUmamiConfig();
  if (!config) return new Response("Not found", { status: 404 });
  try {
    const res = await fetch(config.scriptUrl, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return new Response("Unavailable", { status: 502 });
    return new Response(await res.text(), {
      headers: {
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return new Response("Unavailable", { status: 502 });
  }
}
