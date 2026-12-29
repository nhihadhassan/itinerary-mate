import { test, expect } from "@playwright/test";
test("discover, adapt, save and edit a trip", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Search destinations or trips").fill("Japan");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Japan", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Japan by Rail/ }).click();
  await page.getByRole("button", { name: "Save Japan by Rail" }).click();
  await page.getByText("Customize trip").click();
  for (let i = 0; i < 3; i++) await page.getByLabel("Shorten").click();
  await page.getByText("Photography").click();
  await page.getByRole("button", { name: "Review changes" }).click();
  await expect(page.getByRole("dialog")).toContainText("11 days");
  await page.getByText("Save my trip").click();
  await page.getByText("Add stop").click();
  await page.getByLabel("Title").fill("Tsukiji breakfast");
  await page.getByText("Save stop").click();
  await expect(page.getByText("Tsukiji breakfast")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Tsukiji breakfast")).toBeVisible();
  await page.getByText("Tsukiji breakfast").click();
  await page
    .getByRole("combobox", { name: "Day", exact: true })
    .selectOption("0");
  await page.getByText("Save stop").click();
  await page.getByText("Places", { exact: true }).click();
  await expect(page.getByText("Tsukiji breakfast")).toBeVisible();
});
test("theme, saved, filters, spin and empty results", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Dark mode").click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("Season").selectOption("Winter");
  await expect(page.getByText("Hokkaido in winter")).toBeVisible();
  await page.getByLabel("Save Hokkaido in winter").click();
  await page.getByLabel("Style").selectOption("Food");
  await expect(page.getByText("No matches")).toBeVisible();
  await page.getByText("Clear filters").click();
  await page.getByText("Surprise me").click();
  await page.getByText("Spin again").click();
  await expect(page.locator("main h1")).not.toHaveText("Lakes & the Alps");
  await page.getByText("Saved", { exact: true }).click();
  await expect(page.getByText("Hokkaido in winter")).toBeVisible();
});
test("new plan survives offline reload", async ({
  page,
  context,
  browserName,
}) => {
  await page.goto("/trips/new");
  await page.getByLabel("Where to?").fill("Alberta");
  await page.getByText("Create trip").click();
  await expect(page.locator("h1").first()).toHaveText("Alberta");
  if (browserName === "chromium") {
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("h1").first()).toHaveText("Alberta");
    await page.getByText("Add stop").click();
    await page.getByLabel("Title").fill("Lake Louise");
    await page.getByText("Save stop").click();
    await page.waitForTimeout(200);
    await page.reload();
    await expect(page.getByText("Lake Louise")).toBeVisible();
  }
});
test("travel day and model fallback", async ({ page }) => {
  await page.goto("/trips/sample/today");
  await expect(page.getByText("Inca Rail")).toBeVisible();
  await page.getByText("Mark done").click();
  await expect(page.locator(".planner h1")).toHaveText("Hotel check-in");
  await page.getByText("Undo").click();
  await expect(page.locator(".planner h1")).toHaveText("Inca Rail");
  await page.goto("/plan/new");
  await page.getByLabel("Your idea").fill("14 days in Japan");
  await page.getByText("Find a match").click();
  await expect(page.locator(".sheet h1")).toHaveText("Japan by Rail");
});
test("motion and reduced motion", async ({ page }) => {
  await page.goto("/");
  const train = page.locator(".hero .train");
  await expect(train).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(train).toHaveCSS("animation-name", "ride");
  const x = await train.evaluate((el) => el.getBoundingClientRect().x);
  await page.waitForTimeout(450);
  expect(
    await train.evaluate((el) => el.getBoundingClientRect().x),
  ).toBeGreaterThan(x);
  await page.getByLabel("Dark mode").click();
  await expect(page.locator(".hero .night")).toHaveCSS("opacity", "1");
});
test("legacy dry run, undo and restore", async ({ page }) => {
  await page.goto("/trips");
  await page.getByLabel("Account", { exact: true }).click();
  const backup = {
    version: 2,
    trips: Object.fromEntries(
      ["japan", "peru", "portugal"].map((country) => [
        country + "-2026",
        {
          title: country + " pilot",
          activities: [{ title: "Station", day: 1 }],
        },
      ]),
    ),
  };
  await page
    .locator("dialog input[type=file]")
    .setInputFiles({
      name: "pilot.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(backup)),
    });
  await expect(page.getByRole("dialog")).toContainText("3 plans · 3 entries");
  await page.getByText("Import missing trips").click();
  await page.getByText("Undo import").click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByText("Recently deleted", { exact: true }).click();
  await expect(page.getByRole("button", { name: /^Restore / })).toHaveCount(3);
  await page
    .getByRole("button", { name: /^Restore / })
    .first()
    .click();
  await expect(page.getByRole("button", { name: /^Restore / })).toHaveCount(2);
  await page.reload();
  await page.getByText("Recently deleted", { exact: true }).click();
  await expect(page.getByRole("button", { name: /^Restore / })).toHaveCount(2);
});
test("privacy policy opens signed out", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Privacy policy" }).click();
  await expect(
    page.getByRole("heading", { name: "Privacy policy" }),
  ).toBeVisible();
  await page.reload();
  await expect(page).toHaveTitle("Atlas · Privacy");
});
