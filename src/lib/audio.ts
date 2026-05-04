export interface AudioInfo {
  provider: "spotify" | "deezer" | "qobuz";
  embedUrl: string;
  height: number;
}

export function getAudioInfo(url: string): AudioInfo | null {
  // Spotify — gère les URLs avec ou sans préfixe locale (intl-fr, fr, en-GB…)
  const spotifyMatch = url.match(
    /open\.spotify\.com\/(?:[a-z]{2}(?:-[a-z]+)?\/|intl-[a-z]+\/)?(track|album|playlist|artist|episode|show)\/([a-zA-Z0-9]+)/
  );
  if (spotifyMatch) {
    return {
      provider: "spotify",
      embedUrl: `https://open.spotify.com/embed/${spotifyMatch[1]}/${spotifyMatch[2]}?utm_source=generator`,
      height: 352,
    };
  }

  // Deezer — URL complète
  const deezerMatch = url.match(
    /deezer\.com\/(?:[a-z-]+\/)?(track|album|playlist|artist)\/(\d+)/
  );
  if (deezerMatch) {
    return {
      provider: "deezer",
      embedUrl: `https://widget.deezer.com/widget/auto/${deezerMatch[1]}/${deezerMatch[2]}`,
      height: 150,
    };
  }

  // Deezer short link — embedUrl vide, sera résolu côté serveur
  if (/link\.deezer\.com\/s\//.test(url)) {
    return { provider: "deezer", embedUrl: "", height: 150 };
  }

  // Qobuz — qobuz.com/{locale}/album/{slug}/{id} ou open.qobuz.com/{type}/{id}
  const qobuzLocaleMatch = url.match(
    /qobuz\.com\/[a-z-]+\/(album|track|playlist)\/[^/]*\/([0-9a-z]+)/i
  );
  if (qobuzLocaleMatch) {
    return {
      provider: "qobuz",
      embedUrl: `https://play.qobuz.com/${qobuzLocaleMatch[1]}/${qobuzLocaleMatch[2]}`,
      height: 150,
    };
  }
  const qobuzOpenMatch = url.match(/open\.qobuz\.com\/(track|album|playlist)\/([0-9a-z]+)/i);
  if (qobuzOpenMatch) {
    return {
      provider: "qobuz",
      embedUrl: `https://play.qobuz.com/${qobuzOpenMatch[1]}/${qobuzOpenMatch[2]}`,
      height: 150,
    };
  }

  return null;
}

export const AUDIO_PROVIDER_LABELS: Record<AudioInfo["provider"], string> = {
  spotify: "Spotify",
  deezer: "Deezer",
  qobuz: "Qobuz",
};

// Server-side only — fetch album art via public APIs (no auth required)
export async function fetchAudioThumb(url: string, info: AudioInfo): Promise<string | null> {
  try {
    if (info.provider === "spotify") {
      const r = await fetch(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`,
        { next: { revalidate: 86400 } }
      );
      if (r.ok) return (await r.json()).thumbnail_url ?? null;
    }

    if (info.provider === "deezer") {
      const m = info.embedUrl.match(/widget\/auto\/(\w+)\/(\d+)/);
      if (m) {
        const r = await fetch(`https://api.deezer.com/${m[1]}/${m[2]}`, {
          next: { revalidate: 86400 },
        });
        if (r.ok) {
          const d = await r.json();
          return d.album?.cover_medium ?? d.cover_medium ?? d.picture_medium ?? null;
        }
      }
    }

    if (info.provider === "qobuz") {
      // Validate hostname strictly — the regex in getAudioInfo can match
      // `qobuz.com` as a substring anywhere in a URL
      let hostname: string;
      try {
        hostname = new URL(url).hostname;
      } catch {
        return null;
      }
      if (hostname !== "qobuz.com" && !hostname.endsWith(".qobuz.com")) return null;

      // No public API — try og:image from the page HTML
      const r = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; liens-app/1.0)" },
        next: { revalidate: 86400 },
      });
      if (r.ok) {
        const html = await r.text();
        const m =
          html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/) ??
          html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/);
        return m?.[1] ?? null;
      }
    }
  } catch {}
  return null;
}
