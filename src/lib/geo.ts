import path from "node:path";
import { Reader, type CountryResponse } from "maxmind";
import { readFile } from "node:fs/promises";

/**
 * Visitor country from the IP address, looked up in a local database
 * (DB-IP "IP to Country Lite", CC BY 4.0, shipped as an npm package: no
 * account, no outside request). Only the two-letter country code is kept:
 * the IP itself is never stored. The licence asks for a credit
 * ("IP Geolocation by DB-IP") where the data is shown: see the Stats page.
 *
 * GEOIP_DB_PATH can point to another MaxMind-format (.mmdb) country file.
 */
const DEFAULT_DB = path.join(
  process.cwd(),
  "node_modules/@ip-location-db/dbip-country-mmdb/dbip-country.mmdb",
);

let readerPromise: Promise<Reader<CountryResponse> | null> | null = null;

function getReader(): Promise<Reader<CountryResponse> | null> {
  readerPromise ??= readFile(process.env.GEOIP_DB_PATH || DEFAULT_DB)
    .then((buf) => new Reader<CountryResponse>(buf))
    .catch((err) => {
      console.warn("[geo] country database unavailable, countries won't be recorded:", err?.message ?? err);
      return null;
    });
  return readerPromise;
}

/** The client IP as seen by the reverse proxy (same rule as rate-limit). */
export function clientIp(h: Headers): string | null {
  return h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",").pop()?.trim() || null;
}

/** ISO 3166-1 alpha-2 code ("FR", "BE"…) or null when unknown. */
export async function countryOf(ip: string | null): Promise<string | null> {
  if (!ip) return null;
  const reader = await getReader();
  if (!reader) return null;
  try {
    const res = reader.get(ip.replace(/^::ffff:/, "")) as (CountryResponse & { country_code?: string }) | null;
    const code = res?.country?.iso_code ?? res?.country_code ?? null;
    return code && /^[A-Z]{2}$/.test(code) ? code : null;
  } catch {
    return null; // not an IP address
  }
}

/** Country of the request: a CDN header when present, else the IP lookup. */
export async function requestCountry(h: Headers): Promise<string | null> {
  const cdn = h.get("cf-ipcountry")?.trim().toUpperCase();
  if (cdn && /^[A-Z]{2}$/.test(cdn) && cdn !== "XX" && cdn !== "T1") return cdn;
  return countryOf(clientIp(h));
}
