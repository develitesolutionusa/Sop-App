export type ProfileAccess = {
  role: "admin" | "employee";
  status: "pending" | "active" | "deactivated";
};

// Where a signed-in user should land. Pure function so it can be unit tested.
export function destinationFor(profile: ProfileAccess | null): string {
  if (!profile) return "/sign-in";
  if (profile.status === "deactivated") return "/deactivated";
  if (profile.status === "pending") return "/sign-in";
  return profile.role === "admin" ? "/admin" : "/app";
}
