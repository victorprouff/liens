import { NextResponse } from "next/server";

const ALLOWED_HOSTS = ["qobuz.com", "www.qobuz.com", "open.qobuz.com"];

function isAllowed(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return ALLOWED_HOSTS.some((h) => hostname === h || hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const url = searchParams.get("url");

  if (!url || !isAllowed(url)) {
    return NextResponse.json({ image: null }, { status: 400 });
  }

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; liens-app/1.0)" },
      next: { revalidate: 3600 },
    });
    const html = await res.text();

    const match =
      html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/) ??
      html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/);

    return NextResponse.json({ image: match?.[1] ?? null });
  } catch {
    return NextResponse.json({ image: null });
  }
}
