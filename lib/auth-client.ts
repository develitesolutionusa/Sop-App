import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { Auth } from "@/lib/auth";

// No baseURL: the browser calls the same origin it was loaded from. A build-time
// NEXT_PUBLIC_APP_URL would break when the app is served from another address.
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<Auth>()],
});
