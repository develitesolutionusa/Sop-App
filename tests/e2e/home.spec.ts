import { expect, test } from "@playwright/test";

test.describe("placeholder home page", () => {
  test("renders the heading and a labelled theme toggle in light mode", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  test("applies the dark theme when the user toggles it", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  });
});
