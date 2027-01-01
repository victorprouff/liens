import { startAuthentication } from "@simplewebauthn/browser";
import { reauthPasskeyOptionsAction } from "../actions";

/**
 * Accounts without a password: asks for a passkey of the account before a
 * sensitive change. Null when the person closed the prompt; throws when the
 * prompt could not be shown.
 */
export async function askPasskeyProof(): Promise<string | null> {
  const options = await reauthPasskeyOptionsAction();
  if (!options) throw new Error("no passkey options");
  try {
    return JSON.stringify(await startAuthentication({ optionsJSON: options }));
  } catch {
    return null;
  }
}
