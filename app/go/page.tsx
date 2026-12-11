import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/server/queries/profile";
import { destinationFor } from "@/lib/auth/destination";

// Landing point after sign-in: sends each user to the screen for their role and status.
// Reads the session from request headers, so it is dynamic; see `instant` in the admin layout.
export const instant = false;

export default async function GoPage() {
  const profile = await getCurrentProfile();
  redirect(destinationFor(profile));
}
