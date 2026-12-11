import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

// Created on first request so the build does not need database configuration.
type Handlers = ReturnType<typeof toNextJsHandler>;
let handlers: Handlers | undefined;

function getHandlers(): Handlers {
  handlers ??= toNextJsHandler(getAuth());
  return handlers;
}

export function GET(request: Request) {
  return getHandlers().GET(request);
}

export function POST(request: Request) {
  return getHandlers().POST(request);
}
