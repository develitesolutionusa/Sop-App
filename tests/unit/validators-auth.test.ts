import { describe, expect, it } from "vitest";
import { signUpSchema } from "@/lib/validators/auth";

const valid = {
  fullName: "Ali Khan",
  email: "ali@example.com",
  phone: "",
  password: "correct-horse-1",
  confirmPassword: "correct-horse-1",
};

describe("signUpSchema", () => {
  it("accepts a complete sign-up", () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects passwords shorter than 10 characters", () => {
    expect(
      signUpSchema.safeParse({ ...valid, password: "abc123", confirmPassword: "abc123" }).success,
    ).toBe(false);
  });

  it("requires both a letter and a number", () => {
    expect(
      signUpSchema.safeParse({ ...valid, password: "onlyletters", confirmPassword: "onlyletters" })
        .success,
    ).toBe(false);
    expect(
      signUpSchema.safeParse({ ...valid, password: "1234567890", confirmPassword: "1234567890" })
        .success,
    ).toBe(false);
  });

  it("rejects mismatched passwords", () => {
    expect(signUpSchema.safeParse({ ...valid, confirmPassword: "different-1" }).success).toBe(
      false,
    );
  });

  it("rejects an invalid phone number but accepts an empty one", () => {
    expect(signUpSchema.safeParse({ ...valid, phone: "abc" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, phone: "+1 (312) 555-0100" }).success).toBe(true);
  });
});
