import { expect, test } from "@playwright/test";

test("home shows the crisis message on top and two doors", async ({ page }) => {
  await page.goto("/");
  const strip = page.getByRole("complementary", { name: "Crisis help" });
  await expect(strip).toContainText("Call or text 988");
  await expect(strip).toContainText("Tagalog interpreter");
  await expect(strip.getByRole("link", { name: "Call 911" })).toHaveAttribute("href", "tel:911");
  await expect(page.getByRole("link", { name: /Help me choose/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Browse/ }).first()).toBeVisible();
});

test("search Tagalog in California, open a profile and its provenance", async ({ page }) => {
  await page.goto("/browse");
  await page.getByLabel("Search by name, place, language or need").fill("Tagalog");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByLabel("Country").selectOption("US");
  await page.getByLabel("Region or state").selectOption("California");
  const results = page.getByRole("list").filter({ has: page.locator("article.card") });
  await expect(results.locator("article.card").first()).toBeVisible();
  const names = await results.locator("article.card h3").allInnerTexts();
  expect(names.length).toBeGreaterThan(0);
  expect(names.every((n) => n.startsWith("Sample"))).toBe(true);
  await expect(page.locator("article.card").first().getByText("Sample listing")).toBeVisible();

  await page.getByRole("link", { name: "Sample Therapist A" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sample Therapist A" })).toBeVisible();
  await expect(page.getByText("This is a sample listing. It is not a real person or place.")).toBeVisible();
  const prov = page.getByRole("button", { name: "Sources for Languages" });
  await prov.click();
  await expect(prov).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("note").filter({ hasText: "Stated by the source" })).toBeVisible();
});

test("Philippine listings say how sure we are about languages and licenses", async ({ page }) => {
  await page.goto("/browse?q=Teresa");
  await page.getByRole("link", { name: "Teresa Q. Lim" }).click();
  await expect(page.getByText("Licensed in the Philippines. Whether they can see clients located in your state is not known yet.")).toBeVisible();
  await expect(page.locator(".lang-chip.ev-inferred").filter({ hasText: "Kapampangan" })).toContainText("likely");
  await expect(page.getByText("This listing was copied from a public directory.")).toBeVisible();
  await page.getByRole("button", { name: "Sources for Languages" }).click();
  await expect(page.getByRole("note")).toContainText("Guessed from the region where they work");
});

test("language filter shows verified or stated and likely counts", async ({ page }) => {
  await page.goto("/browse?lang=pam");
  await expect(page.locator(".results-col .lang-counts")).toContainText(/Showing \d+ verified or stated and [1-9]\d* likely/);
  // Filters live in the URL, and React Router applies the change in a transition, so click and then wait.
  const likely = page.getByLabel("Include likely matches");
  await likely.click();
  await expect(likely).not.toBeChecked();
  await expect(page).toHaveURL(/likely=0/);
  await expect(page.locator(".results-col .lang-counts")).toContainText(/and 0 likely/);
});

test("the Tagalog toggle translates the site and shows the draft note", async ({ page }) => {
  await page.goto("/");
  const tl = page.getByRole("button", { name: /TL/ });
  await expect(tl.locator("svg.flag")).toBeVisible(); // the Philippine flag
  await tl.click();
  await expect(tl).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("sa sarili mong wika");
  await expect(page.getByText("Draft pa ang tekstong Tagalog")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "tl");
});

test("quick feedback is saved anonymously", async ({ page }) => {
  await page.goto("/browse?q=Ligaya");
  await page.getByRole("link", { name: "Ligaya P. Bautista" }).click();
  const form = page.locator(".feedback");
  await form.getByRole("group", { name: "Did this listing work for you?" }).getByLabel("Yes").check();
  await form.getByRole("button", { name: "Continue" }).click();
  await expect(form.getByRole("status")).toContainText("Thank you");
});

test("resources and crisis pages show 988 Tagalog and videophone notes", async ({ page }) => {
  await page.goto("/resources");
  await expect(page.getByRole("heading", { name: "988 Suicide and Crisis Lifeline" })).toBeVisible();
  await expect(page.getByText(/Tagalog interpretation is available 24 hours a day by voice call only/)).toBeVisible();
  await page.goto("/crisis");
  await expect(page.getByText("Tagalog interpretation is by voice call only", { exact: false })).toBeVisible();
  await expect(page.getByText(/videophone/).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "+63 917 899 8727" })).toHaveAttribute("href", "tel:+639178998727");
});
