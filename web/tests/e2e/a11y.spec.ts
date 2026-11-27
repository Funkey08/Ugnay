import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES: [string, string, string][] = [
  ["Home", "/", "h1"],
  ["Browse", "/browse?lang=tgl", "article.card"],
  ["Profile", "/browse?q=Sample%20Therapist%20A", "article.card"],
  ["Guide", "/guide", "h1"],
  ["Crisis", "/crisis", "h1"],
  ["Resources", "/resources", "article.card"],
  ["About", "/about", "h1"],
];

for (const [name, path, ready] of PAGES) {
  test(`${name} has no serious accessibility problems`, async ({ page }) => {
    await page.goto(path);
    await page.locator(ready).first().waitFor();
    if (name === "Profile") {
      await page.getByRole("link", { name: "Sample Therapist A" }).click();
      await page.getByRole("heading", { level: 1 }).waitFor();
      await page.getByRole("button", { name: "Sources for Languages" }).click();
    }
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes, e.g. ${v.nodes[0]?.target.join(" ")})`)).toEqual([]);
  });
}

test("mobile Browse works with the filter panel toggle", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/browse");
  const toggle = page.getByRole("button", { name: /^Filters/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await page.getByRole("button", { name: "Ilocano", exact: true }).click();
  await page.getByRole("button", { name: "Show results" }).click();
  await expect(page.getByRole("button", { name: "Filters (1)" })).toBeVisible();
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(result.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});
