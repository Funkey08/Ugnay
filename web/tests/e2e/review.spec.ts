// Milestone 6: a reviewer resolves a duplicate, fixes a MISSING_LOCATION flag and records a verified language,
// and the public profile reflects it after `ugnay build`.
import { expect, test, type Page } from "@playwright/test";
import { REVIEWER, ugnay } from "./support";

async function signIn(page: Page) {
  await page.goto("/review");
  await page.getByLabel("Email").fill(REVIEWER.email);
  await page.getByLabel("Password").fill(REVIEWER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Changes show on the public site after the next ugnay build.")).toBeVisible();
}

test("review work reaches the public site after a build", async ({ page }) => {
  // Before: two Ramos listings, Carmela has no location, Teresa's languages are only likely.
  const ramos = () => page.locator("article.card").filter({ has: page.locator("h3", { hasText: /Ramos$/ }) });
  await page.goto("/browse?q=Ramos");
  await expect(ramos()).toHaveCount(2);

  await signIn(page);

  // 1. Resolve a duplicate.
  await page.getByRole("link", { name: "Possible duplicates" }).click();
  await page.getByRole("button", { name: "Paolo Ramos and Paolo Gabriel D. Ramos" }).click();
  await expect(page.getByRole("table")).toContainText("Iloilo City");
  await page.getByRole("button", { name: /^Merge: same person/ }).click();
  await expect(page.getByRole("button", { name: "Paolo Ramos and Paolo Gabriel D. Ramos" })).toHaveCount(0);
  await page.getByRole("link", { name: "Merge log" }).click();
  await expect(page.getByText(/merge "Paolo Ramos" and "Paolo Gabriel D. Ramos"/)).toBeVisible();

  // 2. Fix a MISSING_LOCATION flag with a verified location.
  await page.getByRole("link", { name: "Flags", exact: true }).click();
  await page.getByRole("button", { name: /^MISSING_LOCATION/ }).click();
  const row = page.getByRole("row").filter({ hasText: "Carmela T. Domingo" });
  await row.getByRole("link", { name: "Fix" }).click();
  await expect(page.getByRole("heading", { name: "Carmela T. Domingo" })).toBeVisible();
  await page.getByLabel("Field").selectOption("locations");
  await page.getByLabel("Value").fill("Marikina City");
  await page.getByLabel("How did you confirm it?").selectOption("phone call");
  await page.getByRole("button", { name: "Save verified fact" }).click();
  await expect(page.getByRole("status")).toContainText("Saved: locations = Marikina City");

  // 3. Record a verified language from the worklist.
  await page.getByRole("link", { name: "Verify languages" }).click();
  await page.getByRole("button", { name: "Teresa Q. Lim" }).click();
  const panel = page.getByLabel("Verify languages for Teresa Q. Lim");
  await panel.getByRole("button", { name: "Kapampangan" }).click();
  await panel.getByRole("button", { name: "Save verified languages" }).click();
  await expect(page.getByRole("status")).toContainText("Saved 1 verified language(s) for Teresa Q. Lim");

  // Rebuild. The pipeline reads the team's work from Firestore and recomputes every record.
  const out = ugnay("build", "--demo");
  expect(out).toContain("1 match decisions");

  // After: one Ramos, Carmela in Marikina City, Teresa's Kapampangan verified.
  await page.goto("/browse?q=Ramos");
  await expect(ramos()).toHaveCount(1);
  await page.goto("/browse?q=Carmela");
  await page.getByRole("link", { name: "Carmela T. Domingo" }).click();
  await expect(page.getByRole("region", { name: "Where", exact: true })).toContainText("Marikina City");
  await page.goto("/browse?q=Teresa");
  await page.getByRole("link", { name: "Teresa Q. Lim" }).click();
  const chip = page.locator(".lang-chip.ev-verified").filter({ hasText: "Kapampangan" });
  await expect(chip).toBeVisible();
  // A verified language shows a check mark icon and says "verified" to screen readers.
  await expect(chip.locator(".ev-icon")).toBeVisible();
  await expect(chip).toContainText("verified");
  await expect(page.getByText("Language unverified")).toHaveCount(0);
  await expect(page.getByText(/Last checked by our team/)).toBeVisible();
});
