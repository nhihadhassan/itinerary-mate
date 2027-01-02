import { test, expect } from "@playwright/test";

test("mixed planning: saved places, booking, gap assignment and undo", async ({
  page,
  context,
  browserName,
}) => {
  await page.goto("/trips/new", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Where to?").fill("Brazil");
  await page.getByLabel("Starting area").fill("Ipanema");
  await page.getByRole("button", { name: "Create trip" }).click();
  await expect(page.getByText("0 planned")).toBeVisible();
  await page
    .getByRole("button", { name: "Save Parque Lage", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save Bar Urca", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save Ipanema Beach", exact: true })
    .click();
  await page.getByLabel("Priority for Parque Lage").selectOption("Must do");
  await expect(page.getByText("0 planned")).toBeVisible();
  await page.getByRole("button", { name: "View trip" }).click();
  await page.getByRole("button", { name: "Day 2", exact: true }).click();
  await page.getByRole("button", { name: "Add stop", exact: true }).click();
  await page.getByRole("button", { name: "Add a custom stop" }).click();
  await page.getByLabel("Title").fill("Sugarloaf Mountain");
  await page.getByText("Time & duration", { exact: true }).click();
  await page.locator("input[name=time]").fill("16:00");
  await page.getByText("More options", { exact: true }).click();
  await page.getByLabel("Booked · keep this day when replanning").check();
  await page.getByRole("button", { name: "Save stop" }).click();
  await page
    .getByText("Day settings & journey estimates", { exact: true })
    .click();
  await expect(
    page.getByText("Before 4:00 PM · Sugarloaf Mountain"),
  ).toBeVisible();
  await page
    .locator(".gap-preview")
    .getByRole("link", { name: "Choose from Places" })
    .click();
  await page.getByRole("button", { name: "Assign Parque Lage to day" }).click();
  await expect(page.getByRole("dialog")).toContainText("Timing needs review");
  await page.getByRole("button", { name: "Assign to day" }).click();
  await page.getByRole("button", { name: "Assign Bar Urca to day" }).click();
  await page.getByRole("button", { name: "Assign to day" }).click();
  await page.getByRole("button", { name: "View trip" }).click();
  await expect(page.locator(".entry b")).toHaveText([
    "Parque Lage",
    "Bar Urca",
    "Sugarloaf Mountain",
  ]);
  await page.locator(".what", { hasText: "Parque Lage" }).click();
  await page.getByText("More options", { exact: true }).click();
  await page.getByRole("button", { name: "Return to Saved places" }).click();
  await expect(page.locator(".entry b")).toHaveText([
    "Bar Urca",
    "Sugarloaf Mountain",
  ]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".entry b")).toHaveText([
    "Parque Lage",
    "Bar Urca",
    "Sugarloaf Mountain",
  ]);
  await expect(page.locator("html")).not.toHaveAttribute("data-saving", "true");
  if (browserName === "chromium") {
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".entry b")).toHaveText([
      "Parque Lage",
      "Bar Urca",
      "Sugarloaf Mountain",
    ]);
    await context.setOffline(false);
  }
  await page.getByRole("link", { name: "Places", exact: true }).click();
  await page.getByRole("button", { name: /Saved places/ }).click();
  await expect(page.getByLabel("Priority for Parque Lage")).toHaveValue(
    "Must do",
  );
});

test("planned blank trip, manual editing across all days and unsupported discovery", async ({
  page,
}) => {
  await page.goto("/trips/new", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Where to?").fill("Unknown test destination");
  await page.getByLabel("Days", { exact: true }).fill("2");
  await page.getByRole("radio", { name: /Plan day by day/ }).check();
  await page.getByRole("button", { name: "Create trip" }).click();
  for (let day = 1; day <= 2; day++) {
    await page.getByRole("button", { name: "Day " + day, exact: true }).click();
    await page.getByRole("button", { name: "Add stop", exact: true }).click();
    await page.getByRole("button", { name: "Add a custom stop" }).click();
    await page.getByLabel("Title").fill("Appointment " + day);
    await page.getByText("Time & duration", { exact: true }).click();
    await page.locator("input[name=time]").fill("09:23");
    await page.getByRole("button", { name: "Save stop" }).click();
    await expect(page.locator(".entry")).toContainText("9:23 AM");
  }
  await page.getByRole("link", { name: "Places", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Find places worth saving" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add ideas", exact: true })
    .first()
    .click();
  await page.getByLabel("Paste ideas or links").fill("Walk in town");
  await page.getByRole("button", { name: "Save ideas" }).click();
  await expect(page.getByText("Walk in town", { exact: true })).toBeVisible();
});

test("new storage reads older trip and blocks stale schema writer", async ({
  page,
}) => {
  await page.route("**/old-shell-fixture", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<html><body>Old shell fixture</body></html>",
    }),
  );
  await page.goto("/old-shell-fixture", { waitUntil: "domcontentloaded" });
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("atlas-local", 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore("data");
        req.result.createObjectStore("files");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const t = {
      id: "old-trip",
      title: "Old trip",
      country: "Japan",
      zone: "Asia/Tokyo",
      style: "Custom",
      season: "",
      date: "",
      pace: "Balanced",
      stops: [{ name: "Tokyo", nights: 0 }],
      ideas: [],
      interests: [],
      items: [
        {
          id: "entry",
          day: 1,
          title: "Legacy booking",
          address: "Tokyo",
          time: "16:06",
          locked: true,
        },
      ],
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("data", "readwrite");
      tx.objectStore("data").put(
        { trips: [t], saved: [], recent: [] },
        "local",
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.goto("/trips/old-trip", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".entry")).toContainText("4:06 PM");
  const oldError = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open("atlas-local", 1);
        req.onerror = () => resolve(req.error?.name);
        req.onsuccess = () => {
          req.result.close();
          resolve("opened");
        };
      }),
  );
  expect(oldError).toBe("VersionError");
});

test("Brazil timing is recalculated from entered legs and a changed origin", async ({
  page,
}) => {
  await page.goto("/trips/new", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Where to?").fill("Brazil");
  await page.getByLabel("Starting area").fill("Ipanema");
  await page.getByRole("radio", { name: /Plan day by day/ }).check();
  await page.getByRole("button", { name: "Create trip" }).click();
  await page.getByRole("button", { name: "Day 2", exact: true }).click();
  await page
    .getByText("Day settings & journey estimates", { exact: true })
    .click();
  await page
    .locator(".timing-origin")
    .getByRole("button", { name: "Change" })
    .click();
  await page.getByLabel("Preview start").fill("11:00");
  await page.getByRole("button", { name: "Save day settings" }).click();
  await page.getByRole("button", { name: "Add stop", exact: true }).click();
  await page.getByRole("button", { name: "Add a custom stop" }).click();
  await page.getByLabel("Title").fill("Sugarloaf Mountain");
  await page.getByText("Time & duration", { exact: true }).click();
  await page.locator("input[name=time]").fill("16:00");
  await page.getByText("More options", { exact: true }).click();
  await page.getByLabel("Booked · keep this day when replanning").check();
  await page.getByRole("button", { name: "Save stop" }).click();
  for (const [title, duration] of [
    ["Parque Lage", "90"],
    ["Bar Urca", "60"],
  ]) {
    await page.getByRole("button", { name: "Add stop", exact: true }).click();
    await page.getByRole("button", { name: "Add a custom stop" }).click();
    await page.getByLabel("Title").fill(title);
    await page.getByText("Time & duration", { exact: true }).click();
    await page.getByLabel("Visit or booking duration (minutes)").fill(duration);
    await page.getByText("More options", { exact: true }).click();
    await page
      .getByLabel("Place before commitment")
      .selectOption({ label: "4:00 PM · Sugarloaf Mountain" });
    await page.getByRole("button", { name: "Save stop" }).click();
  }
  for (const [from, to, duration] of [
    ["Ipanema", "Parque Lage", "15"],
    ["Parque Lage", "Bar Urca", "25"],
    ["Bar Urca", "Sugarloaf Mountain", "5"],
  ]) {
    if ((await page.locator(".day-timing").getAttribute("open")) === null)
      await page
        .getByText("Day settings & journey estimates", { exact: true })
        .click();
    await page
      .getByRole("button", { name: "Journey estimates", exact: true })
      .click();
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("From", { exact: true }).fill(from);
    await sheet.getByLabel("To", { exact: true }).fill(to);
    await sheet.getByLabel("Travel minutes").fill(duration);
    await sheet.getByRole("button", { name: "Save estimate" }).click();
  }
  await expect(page.getByText("105 min open", { exact: true })).toBeVisible();
  await expect(page.locator(".entry b")).toHaveText([
    "Parque Lage",
    "Bar Urca",
    "Sugarloaf Mountain",
  ]);
  await page
    .locator(".timing-origin")
    .getByRole("button", { name: "Change" })
    .click();
  await page.getByLabel("Starting area").fill("Copacabana");
  await page.getByRole("button", { name: "Save day settings" }).click();
  await expect(
    page.getByText("Timing needs review", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".entry").last()).toContainText("4:00 PM");
});

test("Morocco guide has its own stays and a cancellable draft", async ({
  page,
}) => {
  await page.goto("/trips/new", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Where to?").fill("Morocco");
  await page.getByRole("button", { name: "Create trip" }).click();
  await expect(
    page.getByRole("heading", { name: "Discover Morocco" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save Christ the Redeemer", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Save Jemaa el-Fnaa", exact: true })
    .click();
  await page.getByRole("button", { name: "Plan my days" }).click();
  await expect(page.getByRole("dialog")).toContainText("Jemaa el-Fnaa");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByText("0 planned")).toBeVisible();
});

test("planning choices stay aligned and contrast in both themes", async ({
  page,
}) => {
  await page.goto("/trips/new", { waitUntil: "domcontentloaded" });
  const options = page.locator(".planning-option");
  await expect(options).toHaveCount(2);
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (theme) => (document.documentElement.dataset.theme = theme),
      theme,
    );
    const metrics = await options.evaluateAll((cards) =>
      cards.map((c) => {
        const radio = c.querySelector("input")!.getBoundingClientRect();
        const copy = c
          .querySelector(".planning-option-copy")!
          .getBoundingClientRect();
        const card = c.getBoundingClientRect();
        return {
          radioWidth: radio.width,
          copyOffset: copy.left - card.left,
          copyWidth: copy.width,
        };
      }),
    );
    for (const metric of metrics) {
      expect(metric.radioWidth).toBeLessThanOrEqual(20);
      expect(metric.copyOffset).toBeLessThan(100);
      expect(metric.copyWidth).toBeGreaterThan(150);
    }
  }
  await page.getByRole("radio", { name: /Plan day by day/ }).check();
  await expect(options.nth(1)).toHaveAttribute("data-selected", "true");
});

test("destination chips use individual country symbols", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const countryChips = page.locator(".destination-chips a");
  await expect(countryChips).toHaveCount(17);
  await expect(
    page.locator(".destination-chips .destination-icon"),
  ).toHaveCount(17);
  await expect(
    page.locator(".destination-chips .lucide-arrow-up-right"),
  ).toHaveCount(0);
  await countryChips.filter({ hasText: "Portugal" }).click();
  await expect(
    page.getByRole("heading", { name: "Portugal", exact: true }),
  ).toBeVisible();
});
