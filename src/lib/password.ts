export const PASSWORD_MIN_LENGTH = 10;

/**
 * A password is accepted when it has at least PASSWORD_MIN_LENGTH characters,
 * at least one letter and at least one digit.
 */
export function isStrongPassword(password: string): boolean {
  return (
    typeof password === "string" &&
    password.length >= PASSWORD_MIN_LENGTH &&
    /\p{L}/u.test(password) &&
    /\d/.test(password)
  );
}
