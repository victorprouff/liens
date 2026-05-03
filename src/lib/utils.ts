import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getProfileUrl(username: string): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://liens.app";
  if (process.env.MULTI_TENANT === "true") {
    const { protocol, hostname } = new URL(appUrl);
    return `${protocol}//${username}.${hostname}`;
  }
  return `${appUrl}/${username}`;
}
