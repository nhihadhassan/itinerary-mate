import { test, expect } from "@playwright/test";

test("street map handles tile failure and keeps itinerary markers usable", async ({
  page,
}) => {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.abort(),
  );
  await page.addInitScript(() =>
    localStorage.setItem("atlas-automatic-addresses", "off"),
  );
  await page.goto("/trips/sample/map");
  const map = page.getByRole("region", { name: "Interactive trip map" });
  await expect(map).toBeVisible();
  // WebKit can reuse valid cached tiles even when fresh requests are blocked.
  await expect
    .poll(
      async () =>
        (await page
          .getByRole("status")
          .filter({ hasText: "Some streets are unavailable" })
          .count()) + (await map.locator(".leaflet-tile-loaded").count()),
    )
    .toBeGreaterThan(0);
  await expect(map.locator(".leaflet-marker-icon").first()).toBeVisible();
  await page.getByRole("button", { name: "Offline overview" }).click();
  await expect(map.locator(".leaflet-tile")).toHaveCount(0);
  await expect(map.locator(".leaflet-overlay-pane path").first()).toBeVisible();
  await page
    .getByRole("button", { name: "Show on map: Ollantaytambo" })
    .click();
  await expect(page.locator(".geo-detail")).toContainText("Ollantaytambo");
  await expect(map.locator(".leaflet-marker-icon.selected")).toBeVisible();
  await page.getByRole("button", { name: "Fit all locations" }).click();
  await expect(map.locator(".leaflet-marker-icon").first()).toBeVisible();
  await page.getByRole("button", { name: "Day 4", exact: true }).last().click();
  await expect(
    page.getByRole("button", { name: "Show on map: Ollantaytambo" }),
  ).toBeVisible();
});

test("route preview opens geographic stops and returns to its diagram", async ({
  page,
}) => {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("/routes/japan-rail");
  await page.getByRole("button", { name: "Street map", exact: true }).click();
  const map = page.getByRole("region", { name: "Interactive trip map" });
  await expect(map).toBeVisible();
  await expect(map.locator(".leaflet-marker-icon").first()).toBeVisible();
  await page
    .getByRole("button", { name: "Route diagram", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Street map", exact: true }),
  ).toBeVisible();
});

test("saved addresses are located automatically and reused without a new lookup", async ({
  page,
}) => {
  const street = "Atlas Fixture Road";
  const address = "98765 " + street + ", Toronto, Canada";
  // Use a browser-level fixture so WebKit's service-worker/network cache
  // cannot bypass the intercepted public API.
  await page.addInitScript(
    ({ street }) => {
      const original = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const raw = input instanceof Request ? input.url : String(input);
        if (!raw.startsWith("https://photon.komoot.io/"))
          return original(input, init);
        const queries = JSON.parse(
          sessionStorage.getItem("test-geocode-queries") || "[]",
        );
        queries.push(new URL(raw).searchParams.get("q"));
        sessionStorage.setItem("test-geocode-queries", JSON.stringify(queries));
        return new Response(
          JSON.stringify({
            features: [
              {
                properties: {
                  type: "city",
                  name: "Toronto",
                  country: "Canada",
                },
                geometry: { type: "Point", coordinates: [-79.38, 43.65] },
              },
              {
                properties: {
                  type: "house",
                  street,
                  housenumber: "98765",
                  name: "Toronto City Hall",
                  city: "Toronto",
                  country: "Canada",
                },
                geometry: {
                  type: "Point",
                  coordinates: [-79.3840055, 43.6536032],
                },
              },
            ],
          }),
          { headers: { "content-type": "application/json" } },
        );
      };
    },
    { street },
  );
  const requests = () =>
    page.evaluate(
      () =>
        JSON.parse(
          sessionStorage.getItem("test-geocode-queries") || "[]",
        ) as string[],
    );
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("/trips/new");
  await page.getByLabel("Where to?").fill("Canada");
  await page.getByRole("radio", { name: /Plan day by day/ }).check();
  await page.getByRole("button", { name: "Create trip" }).click();
  await page.getByRole("button", { name: "Add stop", exact: true }).click();
  await page.getByLabel("Title").fill("City Hall visit");
  await page.getByLabel("Address or link").fill(address);
  await page.getByRole("button", { name: "Save stop" }).click();
  await page.getByRole("link", { name: "Map", exact: true }).click();
  const pin = page.getByRole("button", {
    name: "Show on map: City Hall visit",
  });
  await pin.click();
  await expect(page.locator(".geo-detail")).toContainText("Address match");
  await expect(
    page.getByRole("link", { name: "Open directions to City Hall visit" }),
  ).toHaveAttribute("href", /43.6536032%2C-79.3840055/);
  expect(await requests()).toEqual([address]);
  await page.reload();
  await pin.click();
  await expect(page.locator(".geo-detail")).toContainText("Address match");
  expect(await requests()).toEqual([address]);
  await page
    .getByRole("checkbox", { name: "Automatically locate addresses" })
    .uncheck();
  await page.getByRole("button", { name: "View or assign place" }).click();
  await page
    .getByLabel("Address or link")
    .fill("200 Queen Street West, Toronto, Canada");
  await page.getByRole("button", { name: "Save stop" }).click();
  await pin.click();
  await expect(page.locator(".geo-detail")).toContainText("City-level marker");
  await expect(page.locator(".geo-detail")).not.toContainText("Address match");
  expect(await requests()).toEqual([address]);
});
