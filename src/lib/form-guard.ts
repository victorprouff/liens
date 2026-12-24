import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Simple protection of the sign-up form against scripts, without a third
 * party or a puzzle: a hidden field people never see, and the signed time the
 * form was displayed (nobody fills it in under 3 seconds).
 */
export const TRAP_FIELD = "contact_me_by_fax";
export const STAMP_FIELD = "form_stamp";

const MIN_MS = 3_000;
const MAX_MS = 24 * 60 * 60_000;

const sign = (time: string) => createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`form-stamp:${time}`).digest("base64url");

export function formStamp(now = Date.now()): string {
  return `${now}.${sign(String(now))}`;
}

export function looksAutomated(formData: FormData, now = Date.now()): boolean {
  if (formData.get(TRAP_FIELD)) return true;
  const [time = "", signature = ""] = String(formData.get(STAMP_FIELD) ?? "").split(".");
  const expected = Buffer.from(sign(time));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return true;
  const age = now - Number(time);
  return !(age >= MIN_MS && age <= MAX_MS);
}
