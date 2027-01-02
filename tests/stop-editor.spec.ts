import { test, expect } from "@playwright/test";

test("search and add a stop, edit a range into confirmed price, update planned budget", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto("/trips/new");
  await page.getByLabel("Where to?").fill("Brazil");
  await page.getByLabel("Starting area").fill("Rio de Janeiro");
  await page.getByRole("radio", { name: /Plan day by day/ }).check();
  await page.getByRole("button", { name: "Create trip" }).click();
  await page.getByRole("button", { name: "Add stop", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search for a place" })
    .fill("Parque Lage");
  await page
    .locator(".stop-result")
    .filter({ hasText: "Parque Lage" })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "Parque Lage" }),
  ).toBeVisible();
  await expect(dialog.locator(".edit-place-photo img")).toBeVisible();
  await dialog.getByText("Cost", { exact: true }).click();
  await dialog.getByLabel("Price status").selectOption("estimate");
  await dialog.getByLabel("Currency", { exact: true }).selectOption("CAD");
  await dialog.getByLabel("From", { exact: true }).fill("40");
  await dialog.getByLabel("To", { exact: true }).fill("70");
  await dialog.getByLabel("Price is for").selectOption("group");
  await dialog.getByRole("button", { name: "Save stop" }).click();
  await expect(page.locator(".entry")).toContainText("CAD 40–70 est.");
  await expect(page.locator(".plan-map-column")).toBeAttached();
  await expect(page.locator("html")).not.toHaveAttribute("data-saving", "true");
  await page.goto(
    page
      .url()
      .split("?")[0]
      .replace(/\/overview$/, "") + "/overview",
  );
  await expect(page.locator("#budget")).toContainText("40.00");
  await expect(page.locator("#budget")).toContainText("70.00");
  await page
    .locator("#budget")
    .getByRole("link", { name: "Edit stop" })
    .click();
  await dialog.getByText("Cost", { exact: true }).click();
  await dialog.getByLabel("Price status").selectOption("confirmed");
  await dialog.getByLabel("Confirmed amount").fill("55");
  await dialog.getByRole("button", { name: "Save stop" }).click();
  await expect(page.locator(".entry")).toContainText("CAD 55 confirmed");
  await expect(page.locator("html")).not.toHaveAttribute("data-saving", "true");
  await page.goto(
    page
      .url()
      .split("?")[0]
      .replace(/\/overview$/, "") + "/overview",
  );
  await expect(page.locator("#budget")).toContainText("55.00");
});

test("online place lookup can populate coordinates and a free Commons image, with automatic budget conversion", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.addInitScript(() => {
    localStorage.setItem("atlas-automatic-addresses", "off");
    localStorage.setItem("atlas-network-routes", "on");
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      const json = (value: unknown) =>
        new Response(JSON.stringify(value), {
          headers: { "content-type": "application/json" },
        });
      if (url.startsWith("https://photon.komoot.io/"))
        return json({
          features: [
            {
              properties: {
                name: "Fixture Museum",
                street: "Rua Fixture",
                housenumber: "10",
                city: "Rio de Janeiro",
                country: "Brazil",
                type: "house",
                osm_value: "museum",
              },
              geometry: { type: "Point", coordinates: [-43.201, -22.899] },
            },
          ],
        });
      if (url.startsWith("https://en.wikipedia.org/"))
        return json({
          query: {
            pages: [
              {
                pageimage: "Fixture.jpg",
                coordinates: [{ lon: -43.201, lat: -22.899 }],
              },
            ],
          },
        });
      if (url.startsWith("https://commons.wikimedia.org/"))
        return json({
          query: {
            pages: [
              {
                imageinfo: [
                  {
                    mime: "image/jpeg",
                    thumburl:
                      "https://upload.wikimedia.org/wikipedia/commons/thumb/fixture/Fixture.jpg",
                    descriptionurl:
                      "https://commons.wikimedia.org/wiki/File:Fixture.jpg",
                    extmetadata: {
                      Artist: { value: "Fixture photographer" },
                      LicenseShortName: { value: "CC BY 4.0" },
                      LicenseUrl: {
                        value: "https://creativecommons.org/licenses/by/4.0/",
                      },
                    },
                  },
                ],
              },
            ],
          },
        });
      if (url.startsWith("https://routing.openstreetmap.de/")) {
        const coordinates = new URL(url).pathname
          .split("/")
          .at(-1)!
          .split(";")
          .map((pair) => pair.split(",").map(Number));
        return json({
          code: "Ok",
          routes: [
            {
              distance: 153,
              duration: 420,
              geometry: { type: "LineString", coordinates },
            },
          ],
        });
      }
      if (url.startsWith("https://www.bankofcanada.ca/"))
        return json({
          observations: [
            {
              d: new Date().toISOString().slice(0, 10),
              FXBRLCAD: { v: "0.25" },
            },
          ],
        });
      return original(input, init);
    };
  });
  await page.route("https://upload.wikimedia.org/**", (route) =>
    route.fulfill({
      path: "public/experience-photos/parque-lage.webp",
      contentType: "image/webp",
    }),
  );
  await page.goto("/trips/new");
  await page.getByLabel("Where to?").fill("Brazil");
  await page.getByLabel("Starting area").fill("Rio de Janeiro");
  await page.getByRole("radio", { name: /Plan day by day/ }).check();
  await page.getByRole("button", { name: "Create trip" }).click();
  await page.getByRole("button", { name: "Add stop", exact: true }).click();
  await page.getByRole("button", { name: "Add a custom stop" }).click();
  await page.getByLabel("Title").fill("Previous stop");
  await page.getByLabel("Address or link").fill("-22.9, -43.2");
  await page.getByRole("button", { name: "Save stop" }).click();
  await page.getByRole("button", { name: "Add stop", exact: true }).click();

  await page
    .getByRole("textbox", { name: "Search for a place" })
    .fill("Fixture Museum");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page
    .locator(".stop-result")
    .filter({ hasText: "Fixture Museum" })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Rua Fixture 10");
  await expect(dialog.locator(".stop-journey")).toContainText(
    "7 min · 0.2 km",
    { timeout: 15000 },
  );
  await expect(dialog.locator(".photo-credit")).toContainText(
    "Fixture photographer",
  );
  await dialog.getByText("Cost", { exact: true }).click();
  await expect(dialog.getByLabel(/Optional budget exchange rate/)).toHaveValue(
    "0.25",
  );
  await dialog.getByLabel("From", { exact: true }).fill("40");
  await dialog.getByLabel("To", { exact: true }).fill("70");
  await dialog.getByLabel("Number of people").fill("2");
  await dialog.getByRole("button", { name: "Save stop" }).click();
  await expect(
    page.locator(".entry").filter({ hasText: "Fixture Museum" }),
  ).toContainText("BRL 40–70 est.");
  await expect(page.locator("html")).not.toHaveAttribute("data-saving", "true");
  await page.goto(page.url().split("?")[0] + "/overview");
  await expect(page.locator("#budget")).toContainText("20.00");
  await expect(page.locator("#budget")).toContainText("35.00");
});
