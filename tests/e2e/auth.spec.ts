import { expect, test, type Page } from "@playwright/test";
import { setProfileStatus, STRONG_PASSWORD, uniqueEmail } from "./helpers";

// Clicks submit until the page leaves the form. A click that lands before React attaches
// its handlers does nothing, so the click is repeated until the navigation happens.
async function submitUntilLeaves(page: Page, button: string, leavePattern: RegExp): Promise<void> {
  await expect(async () => {
    await page.getByRole("button", { name: button }).click();
    await expect(page).not.toHaveURL(leavePattern, { timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
}

// Signing up signs the user in and lands them on the waiting screen.
async function signUp(page: Page, email: string, fullName = "E2E Staff"): Promise<void> {
  await page.goto("/sign-up");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Full name").fill(fullName);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(STRONG_PASSWORD);
  await page.getByLabel("Confirm password").fill(STRONG_PASSWORD);
  await submitUntilLeaves(page, "Create account", /\/sign-up$/);
  await expect(page).toHaveURL(/\/sign-in$/);
}

async function signIn(page: Page, email: string, password = STRONG_PASSWORD): Promise<void> {
  await page.goto("/sign-in");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await submitUntilLeaves(page, "Sign in", /\/sign-in$/);
}

test.describe("sign-up and routing", () => {
  test("a new sign-up waits for approval, and cannot open /admin or /app", async ({ page }) => {
    await signUp(page, uniqueEmail());
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.goto("/app");
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  test("an approved employee reaches /app and is sent away from /admin", async ({ page }) => {
    const email = uniqueEmail();
    await signUp(page, email);
    await setProfileStatus(email, "active");

    await page.goto("/app");
    await expect(page).toHaveURL(/\/app$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/app$/);
  });

  test("a deactivated employee sees the deactivated screen", async ({ page }) => {
    const email = uniqueEmail();
    await signUp(page, email);
    await setProfileStatus(email, "deactivated");
    await page.goto("/go");
    await expect(page).toHaveURL(/\/deactivated$/);
  });

  test("signed-out visitors are sent to sign-in from protected pages", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.goto("/app");
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  // The owner already exists, so the message is "already exists". On a fresh database the
  // reserved-email check gives "cannot be used". Both end with "Sign in instead."
  test("the admin email cannot be used to create a second account", async ({ page }) => {
    const adminEmail = process.env.ADMIN_EMAIL;
    test.skip(!adminEmail, "ADMIN_EMAIL is not set in the environment.");
    await page.goto("/sign-up");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Full name").fill("Impostor");
    await page.getByLabel("Email", { exact: true }).fill(adminEmail!);
    await page.getByLabel("Password", { exact: true }).fill(STRONG_PASSWORD);
    await page.getByLabel("Confirm password").fill(STRONG_PASSWORD);
    // Retry the click until the error shows (see submitUntilLeaves). Repeating is safe here.
    await expect(async () => {
      await page.getByRole("button", { name: "Create account" }).click();
      await expect(page.getByText(/Sign in instead\./)).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
  });

  test("the owner signs in and lands on /admin", async ({ page }) => {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.E2E_ADMIN_PASSWORD;
    test.skip(
      !adminEmail || !adminPassword,
      "Set E2E_ADMIN_PASSWORD (the owner's password) to run this test.",
    );
    await signIn(page, adminEmail!, adminPassword);
    await expect(page).toHaveURL(/\/admin$/);
  });
});
