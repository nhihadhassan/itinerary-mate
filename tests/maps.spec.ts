import { test, expect } from "@playwright/test";

test("street map handles tile failure and keeps itinerary markers usable", async ({
  page,
}) => {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.abort(),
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
