import { test, expect } from "@playwright/test";
import { blank } from "../src/domain";

test.use({ serviceWorkers: "block" });

const trip = {
  ...blank("Shared Brazil", 2, "2027-01-04", "America/Sao_Paulo"),
  id: "brazil-trip",
  country: "Brazil",
  travellers: [{ id: "guest-1", name: "Alex" }],
  items: [
    {
      id: "hotel",
      day: 1,
      title: "Rio hotel",
      time: "",
      address: "Test hotel address",
      note: "Meet at reception",
    },
  ],
};
test.beforeEach(async ({ page }) => {
  await page.route("**/functions/v1/atlas-publication", async (route) => {
    const origin = "http://127.0.0.1:5318";
    const headers = {
      "access-control-allow-origin": origin,
      "access-control-allow-headers": "content-type,authorization",
      "access-control-allow-methods": "POST,OPTIONS",
    };
    if (route.request().method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    const { cmd, args } = route.request().postDataJSON();
    const result =
      cmd === "public_list"
        ? [
            {
              id: trip.id,
              title: trip.title,
              country: trip.country,
              date: trip.date,
              stops: trip.stops,
            },
          ]
        : ["brazil-trip", "brazil2027", "secret-link"].includes(args?.key)
          ? trip
          : null;
    return route.fulfill({
      status: 200,
      headers,
      contentType: "application/json",
      body: JSON.stringify(result),
    });
  });
});
test("unauthed public trip collection and direct itinerary with no editing", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Public itineraries", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: /View all/ })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Public trips", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Shared Brazil/ }).click();
  await expect(
    page.getByRole("heading", { name: "Shared Brazil", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("Read-only itinerary")).toBeVisible();
  await expect(page.getByText("Alex", { exact: true })).toBeVisible();
  await expect(page.getByText("Test hotel address")).toBeVisible();
  await expect(page.getByText("Meet at reception")).toBeVisible();
  await expect(page.getByRole("button", { name: "Share trip" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add activity" })).toHaveCount(
    0,
  );
  await page.goto("/trips/brazil2027/overview");
  await expect(
    page.getByRole("heading", { name: "Shared Brazil", level: 1 }),
  ).toBeVisible();
});
test("secret link works without sign in, unavailable trips are protected, invite requires an account", async ({
  page,
}) => {
  await page.goto("/shared/secret-link");
  await expect(
    page.getByRole("heading", { name: "Shared Brazil", level: 1 }),
  ).toBeVisible();
  await page.goto("/trips/private-trip/overview");
  await expect(
    page.getByRole("heading", { name: "Trip unavailable" }),
  ).toBeVisible();
  await page.goto("/join/invitation");
  await expect(
    page.getByRole("heading", { name: "Join an Atlas trip" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create an account" }),
  ).toBeVisible();
});

test("shared itinerary uses the overview layout and branded error state", async ({ page }) => {
  await page.goto("/shared/secret-link");
  await expect(page.locator(".overview-hero-copy h1")).toHaveText("Shared Brazil");
  await expect(page.locator(".overview-grid #itinerary")).toBeVisible();
  await expect(page.locator(".overview-grid #trip-map")).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://atlas.nhihadhassan.ca/share-card.png");
  await page.goto("/missing-atlas-page");
  await expect(page.getByRole("heading", { name: "Off the beaten path" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Explore Atlas" })).toBeVisible();
});

test("guest can open a day, refresh the snapshot, and retain an open itinerary during a connection failure", async ({ page }) => {
  await page.goto("/shared/secret-link");
  await expect(page.getByText("Read-only itinerary")).toBeVisible();
  await page.locator(".overview-days li").nth(1).getByRole("link").click();
  await expect(page.locator("#guest-details select")).toHaveValue("2");
  await page.getByRole("link", { name: "Previous day" }).click();
  await expect(page.getByText("Meet at reception")).toBeVisible();
  await page.route("**/functions/v1/atlas-publication", (route) => route.abort());
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByText("Refresh unavailable · Last viewed itinerary")).toBeVisible();
  await expect(page.getByText("Meet at reception")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add activity" })).toHaveCount(0);
});

test("shared route shares the owner's overview rows and preserves private controls", async ({ page }) => {
  await page.goto("/shared/secret-link");
  await expect(page.locator(".overview-days li").first()).toContainText("Rio hotel");
  const guestRows = await page.locator(".overview-days li").allTextContents();
  await page.evaluate(async (value) => {
    const open = indexedDB.open("atlas-local", 2);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const tx = db.transaction("data", "readwrite");
    tx.objectStore("data").put({ trips: [value], saved: [], recent: [] }, "local");
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
    db.close();
  }, trip);
  await page.goto("/trips/brazil-trip/overview");
  await expect(page.locator(".overview-days li").first()).toContainText("Rio hotel");
  expect(await page.locator(".overview-days li").allTextContents()).toEqual(guestRows);
  await expect(page.getByRole("button", { name: "Share trip" })).toBeVisible();
  await page.goto("/shared/secret-link");
  await expect(page.getByRole("button", { name: "Share trip" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Download offline copy" })).toBeVisible();
});

test("refresh replaces the shared snapshot and revoked access removes the displayed itinerary", async ({ page }) => {
  await page.goto("/shared/secret-link");
  await expect(page.getByText("Read-only itinerary")).toBeVisible();
  let available = true;
  await page.route("**/functions/v1/atlas-publication", (route) => route.fulfill({
    status: 200,
    headers: {
      "access-control-allow-origin": "http://127.0.0.1:5318",
      "access-control-allow-headers": "content-type,authorization",
      "access-control-allow-methods": "POST,OPTIONS",
    },
    contentType: "application/json",
    body: JSON.stringify(available ? { ...trip, items: [{ ...trip.items[0], note: "Updated meetup" }] } : null),
  }));
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByText("Updated meetup")).toBeVisible();
  available = false;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Trip unavailable" })).toBeVisible();
  await expect(page.getByText("Updated meetup")).toHaveCount(0);
});
