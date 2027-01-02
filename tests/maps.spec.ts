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
  await page.getByRole("button", { name: "Map layers" }).click();
  await page.getByRole("button", { name: "Street map", exact: true }).click();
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

test("route preview uses illustrated maps with terrain, zoom, layers and dark mode", async ({
  page,
}) => {
  await page.goto("/routes/japan-rail");
  const map = page.getByRole("region", { name: "Interactive trip map" });
  await expect(map).toBeVisible();
  const canvas = page.locator(".geo-canvas");
  await expect(canvas).toHaveAttribute("data-map-mode", "illustrated");
  await expect(map.locator(".leaflet-marker-icon").first()).toBeVisible();
  // Route overlays must have real viewport geometry, not inherit icon sizing.
  await expect
    .poll(async () =>
      map
        .locator(".atlas-sequence-line")
        .evaluateAll((paths) =>
          paths.reduce(
            (width, path) => width + path.getBoundingClientRect().width,
            0,
          ),
        ),
    )
    .toBeGreaterThan(80);
  const initialZoom = Number(await canvas.getAttribute("data-map-zoom"));
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect(canvas).toHaveAttribute(
    "data-map-zoom",
    String(initialZoom + 1),
  );
  await page.getByRole("button", { name: "Dark mode", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-map-theme", "dark");
  await expect(canvas).toHaveAttribute(
    "data-map-zoom",
    String(initialZoom + 1),
  );
  await page.getByRole("button", { name: "Map layers" }).click();
  await page
    .getByRole("button", { name: "Offline overview", exact: true })
    .first()
    .click();
  await expect(canvas).toHaveAttribute("data-map-mode", "offline");
  await expect(map.locator(".leaflet-marker-icon").first()).toBeVisible();
  await page
    .getByRole("button", { name: "Route diagram", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Illustrated map", exact: true }),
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
  await page.getByRole("button", { name: "Add a custom stop" }).click();
  await page.getByLabel("Title").fill("City Hall visit");
  await page.getByLabel("Address or link").fill(address);
  await page.getByRole("button", { name: "Save stop" }).click();
  await page.getByRole("link", { name: "Map", exact: true }).click();
  await expect(
    page.locator(".atlas-tour-label-text").filter({ hasText: "Toronto" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Detailed map" }).click();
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
  await page.getByRole("button", { name: "Detailed map" }).click();
  await pin.click();
  await expect(page.locator(".geo-detail")).toContainText("Address match");
  expect(await requests()).toEqual([address]);
  await page
    .getByRole("checkbox", { name: "Automatically locate addresses" })
    .uncheck();
  await page.getByRole("button", { name: "View or assign place" }).click();
  await page.getByRole("button", { name: "Edit place details" }).click();
  await page
    .getByLabel("Address or link")
    .fill("200 Queen Street West, Toronto, Canada");
  await page.getByRole("button", { name: "Save stop" }).click();
  await expect(pin).toHaveCount(0);
  await expect(page.getByText("Locations to resolve")).toBeVisible();
  expect(await requests()).toEqual([address]);
});

test("unsupported graphics use the street fallback and offline map", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      options?: unknown,
    ) {
      if (type === "webgl2") return null;
      return Reflect.apply(context, this, [type, options]);
    } as typeof context;
  });
  await page.goto("/routes/japan-rail");
  const canvas = page.locator(".geo-canvas");
  await expect(canvas).toHaveAttribute("data-map-mode", "street");
  await expect(
    page.getByText(
      "Illustrated terrain is unavailable. Showing the street map.",
    ),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Offline overview", exact: true })
    .click();
  await expect(canvas).toHaveAttribute("data-map-mode", "offline");
  await expect(canvas.locator(".leaflet-marker-icon").first()).toBeVisible();
  await expect(canvas.locator(".atlas-sequence-line").first()).toBeVisible();
});

test("walking and driving geometries follow the network, with per-leg modes and cache", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("atlas-network-routes", "on");
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const raw = input instanceof Request ? input.url : String(input);
      if (!raw.startsWith("https://routing.openstreetmap.de/"))
        return original(input, init);
      const url = new URL(raw);
      const calls = JSON.parse(
        sessionStorage.getItem("route-fixture-profiles") || "[]",
      );
      calls.push(url.pathname.split("/")[1]);
      sessionStorage.setItem("route-fixture-profiles", JSON.stringify(calls));
      const [a, b] = url.pathname
        .split("/")
        .at(-1)!
        .split(";")
        .map((p) => p.split(",").map(Number));
      return new Response(
        JSON.stringify({
          code: "Ok",
          routes: [
            {
              distance: 1000,
              geometry: {
                type: "LineString",
                coordinates: [a, [a[0], b[1]], b],
              },
            },
          ],
        }),
        { headers: { "content-type": "application/json" } },
      );
    };
  });
  await page.goto("/trips/new");
  await page.getByLabel("Where to?").fill("Canada");
  await page.getByRole("radio", { name: /Plan day by day/ }).check();
  await page.getByRole("button", { name: "Create trip" }).click();
  for (const [title, address] of [
    ["Walk A", "43.650000, -79.380000"],
    ["Walk B", "43.655000, -79.385000"],
  ]) {
    await page.getByRole("button", { name: "Add stop", exact: true }).click();
    await page.getByRole("button", { name: "Add a custom stop" }).click();
    await page.getByLabel("Title").fill(title);
    await page.getByLabel("Address or link").fill(address);
    await page.getByRole("button", { name: "Save stop" }).click();
  }
  await page.getByRole("link", { name: "Map", exact: true }).click();
  await page
    .locator(".map-controls")
    .getByRole("button", { name: "Day 1", exact: true })
    .click();
  const route = page.locator(".atlas-routed-line").first();
  await expect(route).toBeVisible();
  await expect(route).toHaveAttribute("stroke-dasharray", "1 8");
  const path = await route.getAttribute("d");
  expect(path?.match(/L/g)?.length).toBeGreaterThanOrEqual(2);
  await page.locator(".geo-route-details summary").click();
  const mode = page.getByLabel("Travel mode from Walk A to Walk B");
  await mode.selectOption("drive");
  await expect
    .poll(async () => route.getAttribute("stroke-dasharray"))
    .toBeNull();
  const calls = await page.evaluate(
    () =>
      JSON.parse(
        sessionStorage.getItem("route-fixture-profiles") || "[]",
      ) as string[],
  );
  expect(calls).toContain("routed-foot");
  expect(calls).toContain("routed-car");
  await page.reload();
  await page
    .locator(".map-controls")
    .getByRole("button", { name: "Day 1", exact: true })
    .click();
  await expect(route).toBeVisible();
  await page.locator(".geo-route-details summary").click();
  await expect(mode).toHaveValue("drive");
  expect(
    await page.evaluate(() =>
      JSON.parse(sessionStorage.getItem("route-fixture-profiles") || "[]"),
    ),
  ).toEqual(calls);
});
