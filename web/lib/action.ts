// What every Server Action returns. Errors are messages for the person, never
// database or stack details.
export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

export const ok = (message?: string): ActionResult => ({ ok: true, message });
export const fail = (error: string): ActionResult => ({ ok: false, error });

/** In the login error for a banned account; the login form offers an appeal when it sees this */
export const BANNED = "has been banned";
