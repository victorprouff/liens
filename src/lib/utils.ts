import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { getAppUrl } from "@/lib/app-url";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getProfileUrl(username: string): string {
  const appUrl = getAppUrl();
  if (process.env.MULTI_TENANT === "true") {
    const { protocol, host } = new URL(appUrl);
    return `${protocol}//${username}.${host}`;
  }
  return `${appUrl}/${username}`;
}
