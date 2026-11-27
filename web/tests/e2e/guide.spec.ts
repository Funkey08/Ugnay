import { expect, test, type Page } from "@playwright/test";

async function answer(page: Page, label: string) {
  await page.getByLabel(label, { exact: true }).check();
}

async function next(page: Page) {
  await page.getByRole("button", { name: /^(Next|Skip|Continue)$/ }).click();
}

test("answering Yes to the safety question goes straight to the crisis page", async ({ page }) => {
  await page.goto("/guide");
  await expect(page.getByText("Question 1 of 8")).toBeVisible();
  await answer(page, "Yes");
  await next(page);
  await expect(page).toHaveURL(/\/crisis$/);
  await expect(page.getByRole("heading", { level: 1, name: "Crisis help" })).toBeVisible();
});

test("I'm not sure shows the crisis options, then continues", async ({ page }) => {
  await page.goto("/guide");
  await answer(page, "I'm not sure");
  await next(page);
  await expect(page.getByRole("alert")).toContainText("Please reach out now");
  await next(page);
  await expect(page.getByText("Question 2 of 8")).toBeVisible();
});

test("a full path reaches filtered results (the demo caregiver in Daly City)", async ({ page }) => {
  await page.goto("/guide");
  await answer(page, "No");
  await next(page);
  await answer(page, "Me");
  await next(page);
  await page.getByRole("button", { name: "Ilocano", exact: true }).click();
  await page.getByRole("button", { name: "Tagalog", exact: true }).click();
  await next(page);
  await page.getByRole("button", { name: "Family or relationship problems", exact: true }).click();
  await page.getByRole("button", { name: "Stress or burnout", exact: true }).click();
  await next(page);
  await answer(page, "Talking with someone");
  await next(page);
  await answer(page, "Online (video, phone or chat)");
  await page.getByLabel("Where do you live?").selectOption("California");
  await next(page);
  await answer(page, "Free or low cost");
  await next(page);
  await answer(page, "Weekends");
  await next(page);

  await expect(page.getByRole("heading", { level: 1, name: "What we suggest" })).toBeVisible();
  await expect(page.getByText(/we suggest a psychologist, a licensed therapist or a counselor/)).toBeVisible();
  await expect(page.getByRole("status")).toContainText(/listings? match/);
  await expect(page.getByText("If things get worse, call or text 988.")).toBeVisible();
  await page.getByRole("link", { name: "See the listings" }).click();

  await expect(page).toHaveURL(/\/browse\?.*lang=ilo%2Ctgl/);
  await expect(page.getByText("These results come from your answers in Help me choose.")).toBeVisible();
  // Sample Therapist C lists Ilocano and Tagalog, family and stress, a sliding scale, and Sunday hours,
  // so it should be near the top.
  await expect(page.getByRole("link", { name: "Sample Therapist C" })).toBeVisible();
  const top = await page.locator("article.card h3").allInnerTexts();
  expect(top.slice(0, 3)).toContain("Sample Therapist C");
});

test("Talk to a person is a placeholder that collects nothing", async ({ page }) => {
  await page.goto("/guide");
  await page.getByRole("link", { name: "Talk to a person instead" }).click();
  await expect(page.getByText("This is not ready yet, so this page does not collect anything.")).toBeVisible();
  await expect(page.locator("main form")).toHaveCount(0);
});
