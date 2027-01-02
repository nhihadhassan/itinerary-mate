import { test, expect, type Page } from "@playwright/test";
const saved = (page: Page) =>
  expect(page.locator("html")).not.toHaveAttribute("data-saving", "true");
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
  await page.getByRole("button", { name: "Add a custom stop" }).click();
  await page.getByLabel("Title").fill("Tsukiji breakfast");
  await page.getByText("Save stop").click();
  await expect(page.locator(".what", { hasText: "Tsukiji" })).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.locator(".what", { hasText: "Tsukiji" })).toBeVisible();
  await page.locator(".what", { hasText: "Tsukiji" }).click();
  await page
    .getByRole("combobox", { name: "Day", exact: true })
    .selectOption("0");
  await page.getByText("Save stop").click();
  await page.getByText("Places", { exact: true }).click();
  await page.getByRole("button", {name:/Saved places/}).click();
  await expect(page.locator(".what", { hasText: "Tsukiji" })).toBeVisible();
});
test("theme, saved, filters, spin and empty results", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Dark mode").click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("Season").selectOption("Winter");
  await expect(page.getByText("Hokkaido in winter")).toBeVisible();
  await page.getByLabel("Save Hokkaido in winter").click();
  await page.getByLabel("Style").selectOption("Nature");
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
  await page.getByRole("radio", {name:/Plan day by day/}).check();
  await page.getByText("Create trip").click();
  await expect(page.locator("h1").first()).toHaveText("Alberta");
  if (browserName === "chromium") {
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator("h1").first()).toHaveText("Alberta");
    await page.getByText("Add stop").click();
    await page.getByRole("button", { name: "Add a custom stop" }).click();
    await page.getByLabel("Title").fill("Lake Louise");
    await page.getByText("Save stop").click();
    await page.waitForTimeout(200);
    await page.reload();
    await expect(page.locator(".entry").getByText("Lake Louise")).toBeVisible();
  }
});
test("travel day and model fallback", async ({ page }) => {
  await page.goto("/trips/sample/today");
  await expect(page.getByRole("heading", { name: "Inca Rail", exact: true })).toBeVisible();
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
  await page.locator("dialog input[type=file]").setInputFiles({
    name: "pilot.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.getByRole("dialog")).toContainText("3 plans · 3 entries");
  await expect(page.getByRole("dialog")).toContainText("Totals to check");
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
  await saved(page);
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
test("reorder, move to a day and change trip length", async ({ page }) => {
  await page.goto("/trips/new");
  await page.getByLabel("Where to?").fill("Reorder");
  await page.getByRole("radio", {name:/Plan day by day/}).check();
  await page.getByText("Create trip").click();
  for (const name of ["First", "Second"]) {
    await page.getByText("Add stop").click();
    await page.getByRole("button", { name: "Add a custom stop" }).click();
    await page.getByLabel("Title").fill(name);
    await page.getByText("Save stop").click();
  }
  const titles = page.locator(".entry b");
  await expect(titles).toHaveText(["First", "Second"]);
  await page.getByRole("button", { name: "Move Second" }).press("ArrowUp");
  await expect(titles).toHaveText(["Second", "First"]);
  const drag = async (name: string, to: string) => {
    const from = (await page
      .getByRole("button", { name: "Move " + name })
      .boundingBox())!;
    const end = (await page.locator(to).boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, {
      steps: 6,
    });
    await page.mouse.up();
  };
  await drag("First", ".entry >> nth=0");
  await expect(titles).toHaveText(["First", "Second"]);
  await drag("Second", '[data-drop="day:2"]');
  await expect(titles).toHaveText(["First"]);
  await page.getByRole("button", { name: "Day 2", exact: true }).click();
  await expect(titles).toHaveText(["Second"]);
  await page.locator("button.back").click();
  for (let i = 0; i < 6; i++)
    await page.getByRole("button", { name: "Fewer days" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "To Unscheduled: Second",
  );
  await page.getByText("Apply new length").click();
  await expect(page.locator(".banner strong")).toContainText("of 1");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".banner strong")).toContainText("of 7");
});
test("new destinations open and show a route", async ({ page }) => {
  await page.goto("/destinations/morocco");
  await page.getByRole("link", { name: /Medinas and desert/ }).click();
  await expect(
    page.getByRole("heading", { name: "Medinas and desert" }),
  ).toBeVisible();
});
test("two tabs keep each other's work", async ({ page, context }) => {
  const other = await context.newPage();
  await page.goto("/");
  await other.goto("/");
  await page.getByLabel("Season").selectOption("Winter");
  await page.getByLabel("Save Hokkaido in winter").click();
  await saved(page);
  await other.getByLabel("Save Japan by Rail").first().click();
  await saved(other);
  await page.goto("/saved");
  await expect(page.getByText("Hokkaido in winter")).toBeVisible();
  await expect(page.getByText("Japan by Rail")).toBeVisible();
});
test("a bad stored date does not blank the app", async ({ page }) => {
  await page.goto("/trips/new");
  await page.getByLabel("Where to?").fill("Alberta");
  await page.getByRole("radio", {name:/Plan day by day/}).check();
  await page.getByText("Create trip").click();
  await saved(page);
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const open = indexedDB.open("atlas-local");
        open.onsuccess = () => {
          const tx = open.result.transaction("data", "readwrite");
          const get = tx.objectStore("data").get("local");
          get.onsuccess = () => {
            get.result.trips[0].date = "March 5, 2030";
            tx.objectStore("data").put(get.result, "local");
          };
          tx.oncomplete = () => done();
        };
      }),
  );
  await page.reload();
  await expect(page.locator("h1").first()).toHaveText("Alberta");
});
test("a ticket from a removed stop stays recoverable in Profile", async ({
  page,
}) => {
  await page.goto("/trips/new");
  await page.getByLabel("Where to?").fill("Ticket test");
  await page.getByRole("radio", {name:/Plan day by day/}).check();
  await page.getByText("Create trip").click();
  await page.getByText("Add stop").click();
  await page.getByRole("button", { name: "Add a custom stop" }).click();
  await page.getByLabel("Title").fill("Train");
  await page.getByText("Save stop").click();
  await saved(page);
  await page.getByText("Travel day").click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("input[type=file]").setInputFiles({
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 synthetic test"),
  });
  await expect(page.getByRole("button", { name: "View ticket" })).toBeVisible();
  await page.getByRole("link", { name: "Plan", exact: true }).click();
  await page.locator(".what", { hasText: "Train" }).click();
  await page.getByText("More options", { exact: true }).click();
  page.once("dialog", d => d.accept());
  await page.getByRole("button", { name: "Remove stop", exact: true }).click();
  await saved(page);
  await page.getByLabel("Account", { exact: true }).click();
  await page.getByText("Offline tickets", { exact: true }).click();
  await expect(page.getByText("test.pdf (removed stop)")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ticket" }).click();
  expect((await download).suggestedFilename()).toBe("test.pdf");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Remove ticket" }).click();
  await expect(
    page.getByText("No tickets stored on this device."),
  ).toBeVisible();
});
