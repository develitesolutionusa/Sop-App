import { describe, expect, it } from "vitest";
import { destinationFor } from "@/lib/auth/destination";

describe("destinationFor", () => {
  it("sends signed-out visitors to sign-in", () => {
    expect(destinationFor(null)).toBe("/sign-in");
  });

  it("sends the admin to the admin dashboard", () => {
    expect(destinationFor({ role: "admin", status: "active" })).toBe("/admin");
  });

  it("sends an active employee to the employee dashboard", () => {
    expect(destinationFor({ role: "employee", status: "active" })).toBe("/app");
  });

  it("sends a pending employee to the waiting screen", () => {
    expect(destinationFor({ role: "employee", status: "pending" })).toBe("/pending");
  });

  it("sends a deactivated employee to the deactivated screen", () => {
    expect(destinationFor({ role: "employee", status: "deactivated" })).toBe("/deactivated");
  });
});
