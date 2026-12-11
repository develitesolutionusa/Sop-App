import "server-only";

// Turns a database or unexpected error into a message that is safe to show. Messages raised
// by our SQL functions are written for people, so they pass through. Anything else gets a
// generic message, and the detail is logged on the server only.
const UNIQUE_VIOLATION = "23505";
const PERMISSION_DENIED = "42501";
const NOT_FOUND = "P0002";
const RAISED_MESSAGE = "P0001";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; message: string };

// Thrown by server checks (for example "owner only"). The message is written for people.
export class AccessError extends Error {}

type PgLikeError = { code?: unknown; message?: unknown };

export function toActionError(error: unknown, context: string): { ok: false; message: string } {
  if (error instanceof AccessError) {
    return { ok: false, message: error.message };
  }
  const pg = error as PgLikeError;
  const code = typeof pg.code === "string" ? pg.code : "";

  if (code === UNIQUE_VIOLATION) {
    return { ok: false, message: "Someone has already marked this task done." };
  }
  if (code === PERMISSION_DENIED || code === NOT_FOUND) {
    return { ok: false, message: typeof pg.message === "string" ? pg.message : "Not allowed." };
  }
  if (code === RAISED_MESSAGE && typeof pg.message === "string") {
    // Plain `raise exception` in our SQL functions: the message was written for people.
    return { ok: false, message: pg.message };
  }
  console.error(`[${context}]`, error instanceof Error ? error.name : "unknown error");
  return { ok: false, message: "Something went wrong. Check your connection and try again." };
}
