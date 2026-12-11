import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { withUserContext } from "@/lib/db/with-user";
import { destinationFor, type ProfileAccess } from "@/lib/auth/destination";

export type CurrentProfile = ProfileAccess & {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
};

// Returns the signed-in user's profile, or null when there is no valid session.
// Verifies the session on the server every time; cookies alone are never trusted.
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  // Read request headers first. This is a request-time API, so the route renders per request
  // and the auth/database code below never runs during prerendering.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;

  const userId = session.user.id;
  const row = await withUserContext(userId, async (client) => {
    const result = await client.query<{
      id: string;
      full_name: string;
      email: string;
      phone: string | null;
      role: "admin" | "employee";
      status: "pending" | "active" | "deactivated";
    }>("select id, full_name, email, phone, role, status from profiles where id = $1", [userId]);
    return result.rows[0] ?? null;
  });

  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    status: row.status,
  };
}

// Used by protected layouts. Redirects to the right screen for anything other than
// an active user with the required role.
export async function requireRole(required: "admin" | "employee"): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (!profile || profile.status !== "active" || profile.role !== required) {
    redirect(destinationFor(profile));
  }
  return profile;
}
