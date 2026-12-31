import { test, expect, type Page } from "@playwright/test";
import { blank } from "../src/domain";
import { emptyDetails } from "../src/overview-model";
import { overviewFixtures } from "./sol-fixtures";
async function seed(
  page: Page,
  fixture: ReturnType<typeof overviewFixtures> & { archive?: string },
) {
  await page.route("**/sol-overview-fixture", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html>Fixture</html>" }),
  );
  await page.goto("/sol-overview-fixture");
  await page.evaluate(async ({ trips, details, archive }) => {
    localStorage.setItem("atlas-network-routes", "off");
    localStorage.setItem("atlasTheme", "dark");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("atlas-local", 2);
      r.onupgradeneeded = () => {
        r.result.createObjectStore("data");
        r.result.createObjectStore("files");
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("data", "readwrite"),
        store = tx.objectStore("data");
      store.put({ trips, saved: [], recent: [], archive }, "local");
      trips.forEach((t, i) => store.put(details[i], "overview:local:" + t.id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, fixture);
}
test("travellers can be added, renamed and removed without an Atlas account", async ({
  page,
}) => {
  await seed(page, overviewFixtures());
  await page.goto("/trips/sol-upcoming/overview");
  const strip = page.locator(".traveller-strip");
  await expect(strip).toContainText("1 person");
  await page.getByRole("button", { name: "Manage group" }).click();
  await page.getByRole("button", { name: "Add traveller" }).click();
  await page.getByLabel("Traveller name").fill("Alex Chen");
  await page
    .getByRole("button", { name: "Add traveller", exact: true })
    .click();
  await expect(page.getByRole("dialog", { name: "Travellers" })).toContainText(
    "Alex Chen",
  );
  await expect(strip).toContainText("2 people");
  await page.getByRole("button", { name: "Add traveller" }).click();
  await page.getByLabel("Traveller name").fill("Jordan Lee");
  await page
    .getByRole("button", { name: "Add traveller", exact: true })
    .click();
  const group = page.getByRole("dialog", { name: "Travellers" });
  await expect(group).toContainText("Jordan Lee");
  await group.getByRole("button", { name: "Options for Alex Chen" }).click();
  await group.getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("Traveller name").fill("Alexandra Chen");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(group).toContainText("Alexandra Chen");
  await group.getByRole("button", { name: "Close", exact: true }).click();
  await expect(strip).toContainText("3 people");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.saving))
    .toBeUndefined();
  await page.reload();
  await expect(strip).toContainText("Alexandra");
  await page.getByRole("button", { name: "Manage group" }).click();
  await expect(group).toContainText("Jordan Lee");
  await group.getByRole("button", { name: "Options for Jordan Lee" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await group.getByRole("button", { name: "Remove traveller" }).click();
  await expect(group).not.toContainText("Jordan Lee");
  await expect(strip).toContainText("2 people");
  await group.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Trip privacy & sharing" }),
  ).toContainText("Sign in and sync your trip");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await page.getByRole("dialog", { name: "Trip privacy & sharing" }).getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Manage group" }).click();
  await expect(group).toBeVisible();
});

test("traveller photos can be uploaded, replaced and removed and persist on reload", async ({
  page,
}) => {
  const fixture = overviewFixtures();
  fixture.trips[0].travellers = [{ id: "friend", name: "Alex Chen" }];
  await seed(page, fixture);
  await page.goto("/trips/sol-upcoming/overview");
  const group = page.getByRole("dialog", { name: "Travellers" });
  const editor = page.getByRole("dialog", { name: "Profile photo" });
  const pick = async (color: string) => {
    const data = await page.evaluate((color) => {
      const canvas = document.createElement("canvas");
      canvas.width = 200;
      canvas.height = 160;
      const context = canvas.getContext("2d")!;
      context.fillStyle = color;
      context.fillRect(0, 0, 200, 160);
      return canvas.toDataURL("image/png").split(",")[1];
    }, color);
    await editor.getByLabel("Choose photo").setInputFiles({
      name: "sample.png",
      mimeType: "image/png",
      buffer: Buffer.from(data, "base64"),
    });
    const preview = editor.getByRole("img", {
      name: "Preview of cropped profile photo",
    });
    await expect(preview).toBeVisible();
    await expect
      .poll(() =>
        preview.evaluate(
          (canvas: HTMLCanvasElement) =>
            canvas.getContext("2d")!.getImageData(200, 200, 1, 1).data[3],
        ),
      )
      .toBe(255);
    await expect(
      editor.getByRole("button", { name: "Save photo" }),
    ).toBeEnabled();
  };
  await page.getByRole("button", { name: "Manage group" }).click();
  await group.getByRole("button", { name: "Change photo for You" }).click();
  await pick("#1456a1");
  await editor.getByRole("button", { name: "Save photo" }).click();
  const self = group
    .getByRole("button", { name: "Change photo for You" })
    .locator("img");
  await expect(self).toHaveCount(1);
  const original = await self.getAttribute("src");
  await group
    .getByRole("button", { name: "Change photo for Alex Chen" })
    .click();
  await pick("#d44023");
  await editor.getByRole("button", { name: "Save photo" }).click();
  await expect(
    group
      .getByRole("button", { name: "Change photo for Alex Chen" })
      .locator("img"),
  ).toHaveCount(1);
  await group.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.locator(".traveller-strip img")).toHaveCount(2);
  await page.reload();
  await expect(page.locator(".traveller-strip img")).toHaveCount(2);
  await page.getByRole("button", { name: "Manage group" }).click();
  await group.getByRole("button", { name: "Change photo for You" }).click();
  await pick("#409740");
  await editor.getByRole("button", { name: "Save photo" }).click();
  await expect(self).not.toHaveAttribute("src", original!);
  await group.getByRole("button", { name: "Change photo for You" }).click();
  await editor.getByRole("button", { name: "Remove photo" }).click();
  await expect(self).toHaveCount(0);
  await group.getByRole("button", { name: "Close", exact: true }).click();
  await page.reload();
  await expect(page.locator(".traveller-strip img")).toHaveCount(1);
});

test("profile photo crop supports zoom, drag and keyboard positioning and saves the visible crop", async ({
  page,
}, testInfo) => {
  await seed(page, overviewFixtures());
  await page.goto("/trips/sol-upcoming/overview");
  await page.getByRole("button", { name: "Manage group" }).click();
  const group = page.getByRole("dialog", { name: "Travellers" });
  await group.getByRole("button", { name: "Change photo for You" }).click();
  const editor = page.getByRole("dialog", { name: "Profile photo" });
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 200;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ec1818";
    ctx.fillRect(0, 0, 110, 200);
    ctx.fillStyle = "#18a818";
    ctx.fillRect(110, 0, 100, 200);
    ctx.fillStyle = "#1818e8";
    ctx.fillRect(210, 0, 110, 200);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await editor.getByLabel("Choose photo").setInputFiles({
    name: "crop.png",
    mimeType: "image/png",
    buffer: Buffer.from(data, "base64"),
  });
  const frame = editor.getByRole("group", { name: "Photo crop" });
  const preview = frame.getByRole("img", {
    name: "Preview of cropped profile photo",
  });
  const slider = editor.getByRole("slider", { name: "Zoom" });
  const pixel = () =>
    preview.evaluate((canvas: HTMLCanvasElement) =>
      Array.from(canvas.getContext("2d")!.getImageData(200, 200, 1, 1).data),
    );
  await expect(frame).toBeVisible();
  await expect.poll(async () => (await pixel())[1]).toBeGreaterThan(140);
  await expect(slider).toHaveValue("1");
  await slider.press("End");
  await expect(slider).toHaveValue("4");
  await editor.getByRole("button", { name: "Zoom out" }).click();
  await expect(slider).toHaveValue("3.75");
  await editor.getByRole("button", { name: "Reset crop" }).click();
  await expect(slider).toHaveValue("1");
  if (testInfo.project.name === "desktop") {
    const chrome = await page.context().newCDPSession(page);
    const bounds = (await frame.boundingBox())!;
    const centerX = bounds.x + bounds.width / 2;
    const centerY = bounds.y + bounds.height / 2;
    await chrome.send("Emulation.setTouchEmulationEnabled", {
      enabled: true,
      maxTouchPoints: 2,
    });
    try {
      await chrome.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          { x: centerX - 30, y: centerY, id: 0 },
          { x: centerX + 30, y: centerY, id: 1 },
        ],
      });
      await chrome.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          { x: centerX - 60, y: centerY, id: 0 },
          { x: centerX + 60, y: centerY, id: 1 },
        ],
      });
      await chrome.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await expect
        .poll(async () => Number(await slider.inputValue()))
        .toBeGreaterThan(1.5);
    } finally {
      await chrome.send("Emulation.setTouchEmulationEnabled", {
        enabled: false,
      });
      await chrome.detach();
    }
    await editor.getByRole("button", { name: "Reset crop" }).click();
  }
  for (let i = 0; i < 4; i++)
    await editor.getByRole("button", { name: "Zoom in" }).click();
  await expect(slider).toHaveValue("2");

  // Drag on desktop/compact, and exercise the keyboard alternative in WebKit.
  if (testInfo.project.name !== "phone") {
    await frame.scrollIntoViewIfNeeded();
    const dimensions = (await frame.boundingBox())!;
    await page.mouse.move(
      dimensions.x + dimensions.width * 0.18,
      dimensions.y + dimensions.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      dimensions.x + dimensions.width * 0.93,
      dimensions.y + dimensions.height / 2,
      { steps: 8 },
    );
    await page.mouse.up();
  } else {
    for (let i = 0; i < 10; i++) await frame.press("Shift+ArrowRight");
  }
  await expect.poll(async () => (await pixel())[0]).toBeGreaterThan(190);
  const expected = await pixel();
  await page.screenshot({ path: testInfo.outputPath("crop-preview.png") });
  await editor.getByRole("button", { name: "Save photo" }).click();
  const saved = group
    .getByRole("button", { name: "Change photo for You" })
    .locator("img");
  await expect(saved).toHaveCount(1);
  const actual = await saved.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = image.naturalWidth;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    return Array.from(
      ctx.getImageData(
        Math.floor(canvas.width / 2),
        Math.floor(canvas.height / 2),
        1,
        1,
      ).data,
    );
  });
  for (let i = 0; i < 3; i++)
    expect(Math.abs(actual[i] - expected[i])).toBeLessThan(15);
});

test("saved travellers and their photos can be reused across trips without granting access", async ({
  page,
}) => {
  const fixture = overviewFixtures();
  fixture.trips[0].travellers = [
    { id: "alex", name: "Alex Chen" },
    { id: "maya", name: "Maya Patel", subject: "user_maya" },
  ];
  await seed(page, fixture);
  // Model a photo saved by the previous, per-trip avatar storage format.
  const oldPhoto = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#1477b2";
    ctx.fillRect(0, 0, 96, 96);
    const photo = canvas.toDataURL("image/jpeg", 0.7);
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("atlas-local", 2);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction("data", "readwrite");
      tx.objectStore("data").put(
        [{ id: "alex", photo, revision: 1 }],
        "traveller-photos:local:sol-upcoming",
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    database.close();
    return photo;
  });
  // The destination trip has no people. Reuse both prior travellers in one action.
  await page.goto("/trips/sol-active/overview");
  await expect(page.locator(".traveller-strip")).toContainText("1 person");
  await page.getByRole("button", { name: "Manage group" }).click();
  const group = page.getByRole("dialog", { name: "Travellers" });
  await group.getByRole("button", { name: "Reuse travellers" }).click();
  const picker = page.getByRole("dialog", { name: "Saved travellers" });
  await expect(
    picker
      .locator(".saved-traveller-option")
      .filter({ hasText: "Alex Chen" })
      .locator("img"),
  ).toHaveAttribute("src", oldPhoto);
  await picker.getByRole("checkbox", { name: "Select Alex Chen" }).check();
  await picker.getByRole("checkbox", { name: "Select Maya Patel" }).check();
  await picker.getByRole("button", { name: "Add 2 travellers" }).click();
  await expect(group).toContainText("3 people");
  await expect(
    group
      .getByRole("button", { name: "Change photo for Alex Chen" })
      .locator("img"),
  ).toHaveAttribute("src", oldPhoto);
  await expect(
    group.getByRole("button", { name: "Invite", exact: true }),
  ).toHaveCount(2);
  // Removing a person here retains their reusable identity and photo.
  await group.getByRole("button", { name: "Options for Alex Chen" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await group.getByRole("button", { name: "Remove traveller" }).click();
  await expect(group).not.toContainText("Alex Chen");
  await group.getByRole("button", { name: "Close", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.saving))
    .toBeUndefined();
  await page.goto("/trips/sol-undated/overview");
  await page.getByRole("button", { name: "Manage group" }).click();
  await group.getByRole("button", { name: "Reuse travellers" }).click();
  await expect(
    picker
      .locator(".saved-traveller-option")
      .filter({ hasText: "Alex Chen" })
      .locator("img"),
  ).toHaveAttribute("src", oldPhoto);
  await picker.getByRole("checkbox", { name: "Select Alex Chen" }).check();
  await picker.getByRole("button", { name: "Add 1 traveller" }).click();
  await group
    .getByRole("button", { name: "Change photo for Alex Chen" })
    .click();
  const editor = page.getByRole("dialog", { name: "Profile photo" });
  const newImage = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 100;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#ec7925";
    ctx.fillRect(0, 0, 100, 100);
    return c.toDataURL("image/png").split(",")[1];
  });
  await editor
    .getByLabel("Choose photo")
    .setInputFiles({
      name: "new.png",
      mimeType: "image/png",
      buffer: Buffer.from(newImage, "base64"),
    });
  await editor.getByRole("button", { name: "Save photo" }).click();
  const image = group
    .getByRole("button", { name: "Change photo for Alex Chen" })
    .locator("img");
  await expect(image).not.toHaveAttribute("src", oldPhoto);
  const newPhoto = await image.getAttribute("src");
  await group.getByRole("button", { name: "Close", exact: true }).click();
  await page.goto("/trips/sol-upcoming/overview");
  await page.getByRole("button", { name: "Manage group" }).click();
  await expect(
    group
      .getByRole("button", { name: "Change photo for Alex Chen" })
      .locator("img"),
  ).toHaveAttribute("src", newPhoto!);
  // On the source trip the same saved person is excluded from the pick list.
  await group.getByRole("button", { name: "Reuse travellers" }).click();
  await expect(
    picker.getByRole("checkbox", { name: "Select Alex Chen" }),
  ).toHaveCount(0);
});

test("day preview follows the space beside the map and retains four days", async ({
  page,
}) => {
  await seed(page, overviewFixtures());
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto("/trips/sol-upcoming/overview");
  await expect(page.locator("#trip-map")).toBeVisible();
  const visibleDays = page.locator(".overview-days li:visible");

  // Model a short map and then an additional map panel appearing.
  const map = page.locator("#trip-map");
  await map.evaluate((element) => {
    element.style.height = "200px";
  });
  await expect(visibleDays).toHaveCount(4);
  await map.evaluate((element) => {
    element.style.height = "1500px";
  });
  await expect(visibleDays).toHaveCount(12);
  await expect(
    page.getByRole("button", { name: "View all 12 days" }),
  ).toBeHidden();
  await map.evaluate((element) => {
    element.style.height = "200px";
  });
  await expect(visibleDays).toHaveCount(4);

  await page.getByRole("button", { name: "View all 12 days" }).click();
  await expect(visibleDays).toHaveCount(12);
  await page.getByRole("button", { name: "Show fewer days" }).click();
  await expect(visibleDays).toHaveCount(4);

  await map.evaluate((element) => {
    element.style.height = "1500px";
  });
  await expect(visibleDays).toHaveCount(12);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(visibleDays).toHaveCount(4);
});

test("adaptive overview, personal travel details, practice and offline access", async ({
  page,
  context,
  browserName,
}, testInfo) => {
  test.setTimeout(60000);
  const fixture = overviewFixtures();
  await seed(page, fixture);
  for (const stage of ["upcoming", "active", "undated", "past"]) {
    await page.goto("/trips/sol-" + stage + "/overview");
    await expect(
      page.getByRole("heading", { name: "Brazil · Rio & Ilha Grande" }),
    ).toBeVisible();
    await expect(page.locator(".overview-hero")).toContainText(
      stage === "upcoming"
        ? "Upcoming"
        : stage === "active"
          ? "Day 4"
          : stage === "undated"
            ? "Dreaming"
            : "Trip recap",
    );
    const visibleDays = page.locator(".overview-days li:visible");
    await expect.poll(() => visibleDays.count()).toBeGreaterThanOrEqual(4);
    const viewAll = page.getByRole("button", { name: "View all 12 days" });
    if (await viewAll.isVisible()) await viewAll.click();
    await expect(visibleDays).toHaveCount(12);
    await expect(page.locator("#preparation details[open]")).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBeTruthy();
    const fewer = page.getByRole("button", { name: "Show fewer days" });
    if (await fewer.isVisible()) await fewer.click();
    if (stage !== "undated")
      await page.screenshot({
        path: testInfo.outputPath(stage + ".png"),
        fullPage: true,
      });
  }
  await page.goto("/trips/sol-upcoming/overview");
  await expect(
    page.getByRole("region", { name: "Interactive trip map" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit budget" }).click();
  await page.getByLabel("Budget", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#budget")).toContainText("over budget");
  await page.getByRole("button", { name: "Add cost" }).click();
  await page.getByLabel("Description").fill("Test meal");
  await page.getByLabel("Actual amount").fill("0");
  await page.getByLabel("Planned amount").fill("12");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("Recorded expenses · 5").click();
  await expect(page.getByText("Test meal")).toBeVisible();
  await page.getByText("Packing list · 2 of 4 packed").click();
  await page.getByRole("checkbox", { name: "Sunscreen" }).check();
  await expect(page.getByText("Packing list · 3 of 4 packed")).toBeVisible();
  await expect(page.locator("#flights")).toContainText("(+1)");
  await page.getByRole("button", { name: "Add flight" }).click();
  await page
    .getByRole("combobox", { name: "Leg", exact: true })
    .selectOption("Connection");
  await page.getByLabel("Carrier").fill("Fixture Air");
  await page.getByLabel("Departure airport").fill("Rio GIG");
  await page.getByLabel("Arrival airport").fill("São Paulo GRU");
  await page
    .getByRole("button", { name: /Departure date.*Choose a date/ })
    .click();
  await page
    .getByRole("textbox", { name: "Type a date" })
    .fill("January 6, 2027");
  await page.getByRole("textbox", { name: "Type a date" }).press("Enter");
  await page.getByLabel("Departure IANA time zone").fill("America/Sao_Paulo");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#flights")).toContainText(
    "Connection · Fixture Air",
  );
  await expect(page.locator("#flights")).toContainText("time unknown");
  await page.getByText("Visa requirements · Brazil", { exact: true }).click();
  await page.getByRole("button", { name: "Add check", exact: true }).click();
  await page.getByLabel("Passport country").fill("Canada");
  await page
    .getByLabel("Official guidance URL")
    .fill("https://travel.gc.ca/destinations/brazil");
  await page
    .getByRole("combobox", { name: "Your review status" })
    .selectOption("Needs review");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#preparation")).toContainText(
    "Brazil · Needs review",
  );
  await page.reload();
  await expect(page.locator("#flights")).toContainText(
    "Connection · Fixture Air",
  );
  await expect(page.getByText("Packing list · 3 of 4 packed")).toBeVisible();
  await page.getByText("Visa requirements · Brazil", { exact: true }).click();
  await expect(page.locator("#preparation")).toContainText(
    "Brazil · Needs review",
  );
  await page.getByText("Visa requirements · Brazil", { exact: true }).click();
  await page.getByRole("button", { name: "Phrase sheet" }).click();
  await expect(page.locator(".phrase-groups .phrase-row")).toHaveCount(25);
  await page.screenshot({
    path: testInfo.outputPath("phrase-sheet.png"),
    fullPage: true,
  });
  await page.locator(".phrase-row button").nth(1).click();
  await expect(page.locator(".practice-answer")).toContainText(
    "Hi, how are you?",
  );
  await expect(page.locator(".practice-answer")).not.toContainText(
    "Oi, tudo bem?",
  );
  await page.getByRole("button", { name: "Show answer" }).click();
  await expect(page.locator(".practice-answer")).toContainText("Oi, tudo bem?");
  await page.getByRole("button", { name: "Next phrase" }).click();
  await expect(page.locator(".practice-answer")).not.toContainText("meu nome");
  await page.getByRole("button", { name: "End practice" }).click();
  await page.getByRole("link", { name: /Day 3/ }).click();
  await expect(page).toHaveURL(/\?day=3/);
  await page.goto("/trips/sol-upcoming/overview?phrases=1");
  await expect(page.locator(".phrase-row")).toHaveCount(25);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  if (browserName === "chromium") {
    await page.reload();
    await expect(page.locator(".phrase-row")).toHaveCount(25);
  }
  await page.locator(".phrase-row button").nth(3).click();
  await expect(page.getByRole("button", { name: "Show answer" })).toBeVisible();
  await context.setOffline(false);
});

test("language catalogue, multilingual and custom phrase sheets", async ({
  page,
  browserName,
}) => {
  const fixture = overviewFixtures();
  const cases = [
    ["Portugal", "Lisbon", "pt-PT"],
    ["Morocco", "Marrakech", "ar-MA"],
    ["Japan", "Tokyo", "ja"],
    ["Canada", "Montréal", "en"],
    ["Portugal & Spain", "Lisbon", "pt-PT"],
    ["Xanadu", "Xanadu", "personal"],
  ];
  for (const [country, city] of cases) {
    const trip = {
      ...blank(country, 1, "", "UTC"),
      id:
        "language-" +
        city.toLowerCase().replace(/[^a-z]/g, "") +
        "-" +
        country.length,
      country,
      stops: [{ name: city, nights: 0 }],
    };
    if (country === "Portugal & Spain")
      trip.stops = [
        { name: "Lisbon", nights: 1 },
        { name: "Madrid", nights: 0 },
      ];
    fixture.trips.push(trip);
    fixture.details.push(emptyDetails());
  }
  await seed(page, fixture);
  for (let i = 0; i < cases.length; i++) {
    const [country, , locale] = cases[i];
    await page.goto(
      "/trips/" + fixture.trips[i + 4].id + "/overview?phrases=1",
    );
    await expect(page.locator(".phrase-sheet-body select").last()).toHaveValue(
      locale,
    );
    if (locale !== "personal")
      await expect(page.locator(".phrase-row")).toHaveCount(25);
    if (country === "Morocco") {
      await expect(
        page.locator(".phrase-row b[lang='ar-MA']").first(),
      ).toBeVisible();
      await page
        .locator(".phrase-sheet-body")
        .getByLabel("Language")
        .selectOption("fr");
      await expect(page.locator(".phrase-sheet h1")).toHaveText("French");
    }
    if (country === "Japan")
      await expect(
        page.locator(".phrase-row .phrase-local small").first(),
      ).toBeVisible();
    if (country === "Canada") {
      await page
        .locator(".phrase-sheet-body")
        .getByLabel("Language")
        .selectOption("fr-CA");
      await expect(page.locator(".phrase-sheet h1")).toHaveText(
        "French (Canada)",
      );
    }
    if (country === "Portugal & Spain") {
      await page
        .locator(".phrase-sheet-body")
        .getByLabel("Destination")
        .selectOption("Spain");
      await expect(page.locator(".phrase-sheet h1")).toHaveText(
        "Spanish (Spain)",
      );
    }
    if (locale === "personal") {
      await expect(page.locator(".phrase-sheet-body")).toContainText(
        "No built-in language sheet",
      );
      await page
        .locator(".phrase-sheet-body")
        .getByRole("button", { name: "Add phrase" })
        .click();
      await page.getByLabel("Local phrase").fill("Salut!");
      await page.getByLabel("English meaning").fill("Hi!");
      await page.getByRole("button", { name: "Save phrase" }).click();
      await expect(page.locator(".phrase-row")).toHaveCount(1);
      await page.locator(".phrase-row button").first().click();
      await expect(page.locator(".practice-answer")).toContainText("Hi!");
      await expect(page.locator(".practice-answer")).not.toContainText(
        "Salut!",
      );
      await page.getByRole("button", { name: "Show answer" }).click();
      await expect(page.locator(".practice-answer")).toContainText("Salut!");
      await page.getByRole("button", { name: "Phrase sheet" }).click();
      await page.reload();
      await expect(page.locator(".phrase-row")).toHaveCount(1);
    }
  }
  await page.goto("/trips/sol-upcoming/overview?phrases=1");
  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.printRequested = "yes";
    };
  });
  await page.getByRole("button", { name: "Print / Save PDF" }).click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-print-requested",
    "yes",
  );
  if (browserName === "chromium") {
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("header")).toBeHidden();
    await expect(page.locator(".phrase-row")).toHaveCount(25);
  }
});

test("archive costs are opt-in, preserve currency and restore with personal backup", async ({
  page,
}) => {
  const fixture = overviewFixtures();
  const trip = {
    ...blank("Portugal", 2, "2026-11-01", "Europe/Lisbon"),
    id: "legacy-portugal-2026",
    country: "Portugal",
  };
  const archive = JSON.stringify({
    version: 2,
    trips: {
      "portugal-2026": {
        activities: [],
        actuals: {
          expenses: [
            {
              title: "Fixture lunch",
              category: "Food",
              amount: 10,
              currency: "EUR",
              cadEquivalent: 16.25,
            },
          ],
        },
      },
    },
  });
  await seed(page, { trips: [trip], details: [emptyDetails()], archive });
  await page.goto("/trips/" + trip.id + "/overview");
  await expect(page.locator("#budget")).toContainText("$0.00 spent");
  await page.getByText("Archived costs · 1 available").click();
  await page.getByRole("button", { name: "Import 1 archived costs" }).click();
  await expect(page.locator("#budget")).toContainText("$16.25 spent");
  await expect(page.locator("#budget")).toContainText(
    "Archived costs · 0 available",
  );
  await page.getByText("Recorded expenses · 1").click();
  await expect(page.locator("#budget")).toContainText(
    "Archived CAD equivalent",
  );
  await page.reload();
  await expect(page.locator("#budget")).toContainText("$16.25 spent");
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export travel details" }).click();
  const file = await downloaded;
  const path = await file.path();
  expect(path).toBeTruthy();
  await page
    .getByRole("button", { name: "Clear travel details" })
    .click({ trial: true });
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Clear travel details" }).click();
  await expect(page.locator("#budget")).toContainText("$0.00 spent");
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator(".overview-import input").setInputFiles(path!);
  await expect(page.locator("#budget")).toContainText("$16.25 spent");
});

test("malformed personal records remain recoverable without replacing stored data", async ({
  page,
}) => {
  await seed(page, overviewFixtures());
  const damaged = {
    currency: "CAD",
    budget: -1,
    unexpected: "keep this original",
  };
  await page.evaluate(async (damaged) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("atlas-local", 2);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction("data", "readwrite");
      tx.objectStore("data").put(damaged, "overview:local:sol-upcoming");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    database.close();
  }, damaged);
  await page.goto("/trips/sol-upcoming/overview");
  await expect(
    page.getByRole("heading", {
      name: "Personal travel details need recovery",
    }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export recovery record" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("atlas-personal-recovery.json");
  const remaining = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("atlas-local", 2);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const result = await new Promise((resolve, reject) => {
      const request = database
        .transaction("data")
        .objectStore("data")
        .get("overview:local:sol-upcoming");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return result;
  });
  expect(remaining).toEqual(damaged);
  await page.getByRole("link", { name: "Open plan", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Brazil · Rio & Ilha Grande" }),
  ).toBeVisible();
});

test("imported past Peru recap has highlights, descriptive days and airport codes", async ({
  page,
}) => {
  const fixture = overviewFixtures();
  const trip = fixture.trips[3];
  Object.assign(trip, {
    title: "Peru Trip",
    country: "Peru",
    stops: [{ name: "Peru Trip", nights: 15 }],
    zone: "America/Lima",
    items: [
      [1, "Toronto Pearson International Airport"],
      [1, "Cancun International Airport"],
      [1, "New Jorge Chávez International Airport"],
      [1, "Alejandro Velasco Astete International Airport"],
      [2, "Qorikancha"],
      [2, "Saqsaywaman"],
      [3, "Parque Arqueológico Pisac"],
      [3, "Awana Kancha"],
      [4, "Zona Arqueologica Moray"],
      [4, "Maras"],
      [4, "Ollantaytambo Archeological Site"],
      [5, "Historic Sanctuary of Machu Picchu"],
      [6, "Vinicunca"],
      [8, "Ausangate 7 Lagunas"],
      [10, "Arequipa Colca Canyon | Private Transportation Perú"],
      [11, "Mirador Cruz del Cóndor"],
      [11, "Ruta del Sillar"],
      [14, "Islas Ballestas"],
      [14, "Huacachina Oasis"],
    ].map(([day, title], i) => ({
      id: "peru-" + i,
      day,
      title,
      time: "",
      address: "",
    })),
  });
  await seed(page, fixture);
  await page.goto("/trips/sol-past/overview");
  const highlights = page.locator("#highlights");
  for (const title of [
    "Machu Picchu",
    "Huacachina Oasis",
    "Colca Canyon",
    "Rainbow Mountain",
    "Ausangate Seven Lakes",
    "Ballestas Islands",
    "Sacred Valley",
  ]) {
    await expect(
      highlights.getByRole("link", { name: new RegExp(title) }),
    ).toBeVisible();
  }
  await expect(
    page.getByText(/confirmed visits|Add places with catalogue photography/),
  ).toHaveCount(0);
  const dayOne = page.locator(".overview-days li").first();
  await expect(dayOne).toContainText("YYZ → CUN → LIM → CUZ");
  await expect(dayOne).not.toContainText("International Airport");
  await expect(page.locator(".overview-days li").nth(1)).toContainText(
    "Cusco’s Inca sites",
  );
  await expect(page.locator(".overview-days li").nth(2)).toContainText(
    "Pisac & Awana Kancha",
  );
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBeTruthy();
  await expect(
    highlights.getByRole("link", { name: /Machu Picchu/ }),
  ).toHaveAttribute("href", /\/trips\/[^?]+\?day=5$/);
});

test("new destinations automatically gain a recap when their trip ends", async ({
  page,
}) => {
  const fixture = overviewFixtures();
  const trip = fixture.trips[0];
  Object.assign(trip, {
    title: "Iceland Trip",
    country: "Iceland",
    date: "2027-06-01",
    stops: [{ name: "Iceland Trip", nights: 2 }],
    zone: "Atlantic/Reykjavik",
    items: [
      {
        id: "airport",
        day: 1,
        title: "Keflavik International Airport",
        time: "07:00",
        address: "",
      },
      {
        id: "lodging",
        day: 1,
        title: "Reykjavik Hotel",
        time: "",
        address: "",
      },
      { id: "pool", day: 1, title: "Sky Lagoon", time: "", address: "" },
      {
        id: "waterfall",
        day: 2,
        title: "Gullfoss Waterfall",
        time: "",
        address: "",
        idea: { category: "Nature", priority: "Must do" },
      },
      {
        id: "park",
        day: 2,
        title: "Thingvellir National Park",
        time: "",
        address: "",
      },
      {
        id: "beach",
        day: 3,
        title: "Reynisfjara Beach",
        time: "",
        address: "",
      },
    ],
  });
  await seed(page, fixture);
  await page.clock.setFixedTime(new Date("2027-05-30T12:00:00Z"));
  await page.goto("/trips/sol-upcoming/overview");
  await expect(page.locator(".overview-hero")).toContainText("Upcoming");
  await page.clock.setFixedTime(new Date("2027-06-04T12:00:00Z"));
  await page.reload();
  await expect(page.locator(".overview-hero")).toContainText("Trip recap");
  const highlights = page.locator("#highlights");
  for (const title of [
    "Gullfoss Waterfall",
    "Thingvellir National Park",
    "Reynisfjara Beach",
    "Sky Lagoon",
  ]) {
    await expect(
      highlights.getByRole("link", { name: new RegExp(title) }),
    ).toBeVisible();
  }
  await expect(highlights.getByText("Reykjavik Hotel")).toHaveCount(0);
  await expect(
    page.getByText(/confirmed visits|Add places with catalogue photography/),
  ).toHaveCount(0);
  const days = page.locator(".overview-days li");
  await expect(days.nth(0)).toContainText("KEF");
  await expect(days.nth(0)).not.toContainText("International Airport");
  await expect(days.nth(1)).toContainText("Gullfoss Waterfall");
});
