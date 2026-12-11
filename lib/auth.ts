import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { getPool } from "@/lib/db/pool";
import { withUserContext } from "@/lib/db/with-user";
import { sendEmail } from "@/lib/email/send-email";

// Creates the app profile row through the database function, which decides the role.
async function upsertProfile(
  user: { id: string; email: string; name: string; phone?: string | null },
  emailVerified: boolean,
): Promise<void> {
  // Runs as the app role (withUserContext), because create_profile is granted to app_user only.
  await withUserContext(user.id, (client) =>
    client.query("select * from create_profile($1, $2, $3, $4, $5)", [
      user.id,
      user.email,
      user.name,
      user.phone ?? null,
      emailVerified,
    ]),
  );
}

function isReservedAdminEmail(email: string): boolean {
  const adminEmail = process.env.ADMIN_EMAIL;
  return Boolean(adminEmail) && email.trim().toLowerCase() === adminEmail?.trim().toLowerCase();
}

// Built on first use so that importing this module (for example during `next build`)
// does not require DATABASE_URL.
function createAuth() {
  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: getPool(),
    user: {
      additionalFields: {
        phone: { type: "string", required: false, input: true },
      },
    },
    emailAndPassword: {
      enabled: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: "Reset your password",
          text: `Use this link to choose a new password:\n${url}`,
        });
      },
    },
    databaseHooks: {
      user: {
        create: {
          // The owner's email is reserved. Without this, a stranger could register it first
          // and block the owner. Set ADMIN_SIGNUP_ENABLED=true only for the first sign-up
          // on a new database, then remove it. See DECISIONS.md.
          before: async (user) => {
            if (isReservedAdminEmail(user.email) && process.env.ADMIN_SIGNUP_ENABLED !== "true") {
              throw new APIError("FORBIDDEN", {
                message: "This email is reserved for the store owner. Sign in instead.",
              });
            }
          },
          // Signing up does not verify the email, so only the reserved owner address can
          // become admin here (the before hook allows it only when ADMIN_SIGNUP_ENABLED=true).
          after: async (user) => {
            await upsertProfile(user, isReservedAdminEmail(user.email));
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type AuthSession = Auth["$Infer"]["Session"];

let cachedAuth: Auth | undefined;

export function getAuth(): Auth {
  cachedAuth ??= createAuth();
  return cachedAuth;
}
