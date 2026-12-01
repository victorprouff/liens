import { isUrlSafe, safeFetch } from "@/lib/safe-fetch";
import { SyncError, type Fetcher } from "./errors";
import { isICalendar } from "./ical";

const MAX_BYTES = 3 * 1024 * 1024;

/**
 * Downloads a public calendar. Each redirect target is checked again
 * against private addresses (SSRF), at most 5 hops, 15 s, 3 MB.
 */
/** Default fetcher: safeFetch re-checks the address at connection time (DNS rebinding). */
const safeFetcher: Fetcher = async (url, init) => {
  const res = await safeFetch(url, init);
  if (!res) throw new Error("unsafe or unreachable");
  return res;
};

export async function downloadCalendar(url: string, fetcher: Fetcher = safeFetcher, checkUrl: (u: string) => Promise<boolean> = isUrlSafe): Promise<string> {
  let current = url;
  for (let hop = 0; hop < 5; hop++) {
    if (!(await checkUrl(current))) throw new SyncError("invalid", "unsafe url");
    const res = await fetcher(current, {
      redirect: "manual",
      headers: { Accept: "text/calendar, text/plain;q=0.9, */*;q=0.5", "User-Agent": "liens.app calendar sync" },
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    if (!res) throw new SyncError("unreachable");
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new SyncError("unreachable", "redirect without location");
      current = new URL(loc, current).toString();
      continue;
    }
    if (res.status === 404 || res.status === 410) throw new SyncError("invalid", String(res.status));
    if (!res.ok) throw new SyncError("unreachable", String(res.status));
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_BYTES) throw new SyncError("invalid", "too large");
    const text = (await res.text()).slice(0, MAX_BYTES);
    if (!isICalendar(text)) throw new SyncError("invalid", "not a calendar");
    return text;
  }
  throw new SyncError("unreachable", "too many redirects");
}
