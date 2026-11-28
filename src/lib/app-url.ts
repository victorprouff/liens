/**
 * Public URL of the app, read at runtime.
 *
 * Next.js inlines NEXT_PUBLIC_* variables at build time, and the Docker build
 * receives no environment, so NEXT_PUBLIC_APP_URL always fell back to its
 * default in production. APP_URL is a plain server-side variable read when the
 * app runs, which lets the same image serve liens.app and a dev environment.
 * NEXT_PUBLIC_APP_URL is still honoured for local setups that set it in .env.
 */
export function getAppUrl(fallback = "https://liens.app"): string {
  return process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || fallback;
}
