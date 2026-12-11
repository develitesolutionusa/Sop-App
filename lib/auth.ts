import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { getPool } from "@/lib/db/pool";
import { sendEmail } from "@/lib/email/send-email";

// Creates or updates the app profile row through the database function, which
// decides the role. The admin is granted only after a verified email (see 0004).
async function upsertProfile(
  user: { id: string; email: string; name: string; phone?: string | null },
  emailVerified: boolean,
): Promise<void> {
  await getPool().query("select * from create_profile($1, $2, $3, $4, $5)", [
    user.id,
    user.email,
    user.name,
    user.phone ?? null,
    emailVerified,
  ]);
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
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: "Reset your password",
          text: `Use this link to choose a new password:\n${url}`,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: "Confirm your email",
          text: `Confirm your email to finish signing up:\n${url}`,
        });
      },
      afterEmailVerification: async (user) => {
        await upsertProfile(user, true);
      },
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await upsertProfile(user, false);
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
