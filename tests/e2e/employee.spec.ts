import { expect, test, type Browser, type Page } from "@playwright/test";
import { setProfileStatus, STRONG_PASSWORD, uniqueEmail } from "./helpers";

// Runs one at a time, so two tests never pick the same task for the same day.
test.describe.configure({ mode: "serial" });

async function signUpApproved(page: Page, fullName: string): Promise<void> {
  const email = uniqueEmail();
  await page.goto("/sign-up");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Full name").fill(fullName);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(STRONG_PASSWORD);
  await page.getByLabel("Confirm password").fill(STRONG_PASSWORD);
  // Same pattern as auth.spec.ts: repeat the click until the page leaves the form.
  await expect(async () => {
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).not.toHaveURL(/\/sign-up$/, { timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await expect(page).toHaveURL(/\/sign-in$/);
  await setProfileStatus(email, "active");
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app$/);
}

// The first task on the board that is not yet done.
function firstOpenTask(page: Page) {
  return page.getByRole("button", { name: /^Mark done: / }).first();
}

test("one employee's check-off appears live on another employee's screen", async ({
  browser,
}: {
  browser: Browser;
}) => {
  test.setTimeout(120_000);
  const suffix = Math.random().toString(36).slice(2, 7);
  const nameA = `Ali ${suffix}`;

  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  try {
    await signUpApproved(pageA, nameA);
    await signUpApproved(pageB, `Sam ${suffix}`);
    await pageB.goto("/app");

    // A marks the first open task done through the confirm sheet.
    await pageA.goto("/app");
    const button = firstOpenTask(pageA);
    await expect(button).toBeVisible();
    const label = (await button.getAttribute("aria-label")) ?? "";
    const title = label.replace(/^Mark done: /, "");
    await button.click();
    await pageA.getByRole("dialog").getByRole("button", { name: "Mark done", exact: true }).click();

    const rowA = pageA.getByRole("article", { name: title });
    await expect(rowA).toContainText(`Done by ${nameA}`);

    // B's screen refreshes on its own (about every 15 seconds), so the check-off appears without a reload.
    const rowB = pageB.getByRole("article", { name: title });
    await expect(rowB).toContainText(`Done by ${nameA}`, { timeout: 60_000 });

    // A can undo their own check-off within the undo window.
    await rowA.getByRole("button", { name: `Undo ${title}` }).click();
    await expect(rowA.getByRole("button", { name: `Mark done: ${title}` })).toBeVisible();
  } finally {
    await contextA.close();
    await contextB.close();
  }
});

test("an employee sees their history and profile pages", async ({ page }) => {
  await signUpApproved(page, `Riya ${Math.random().toString(36).slice(2, 6)}`);

  await page.goto("/app/history");
  await expect(page.getByRole("heading", { name: "My history" })).toBeVisible();

  await page.goto("/app/profile");
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
  await expect(page.getByLabel("Full name")).not.toHaveValue("");
});

test("an employee cannot show history for a range longer than 93 days", async ({ page }) => {
  await signUpApproved(page, `Ken ${Math.random().toString(36).slice(2, 6)}`);
  await page.goto("/app/history?from=2026-01-01&to=2026-12-31");
  await expect(page.getByRole("alert").filter({ hasText: "93 days" })).toBeVisible();
});
