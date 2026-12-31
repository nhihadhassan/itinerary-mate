import { test, expect } from "@playwright/test";

test("trip plan keeps a complete map and checklist accessible on every screen size", async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);
  await page.addInitScript(() => {
    localStorage.setItem("atlas-automatic-addresses", "on");
    const fetchOriginal = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (!url.startsWith("https://photon.komoot.io/"))
        return fetchOriginal(input, init);
      const location = (
        district: string,
        housenumber: string,
        coordinates: number[],
      ) => ({
        properties: {
          type: "house",
          street: "Rua Atlas Fixture",
          district,
          housenumber,
          city: "Rio de Janeiro",
          country: "Brazil",
        },
        geometry: { type: "Point", coordinates },
      });
      const query = new URL(url).searchParams.get("q") || "";
      const point = (
        properties: Record<string, string>,
        coordinates: number[],
      ) => ({
        properties: {
          city: "Rio de Janeiro",
          country: "Brasil",
          ...properties,
        },
        geometry: { type: "Point", coordinates },
      });
      const features = query.includes("Aeroporto")
        ? [
            point(
              {
                name: "RIOgaleão - Aeroporto Internacional Atlas Fixture",
                osm_key: "aeroway",
                type: "house",
                district: "Galeão",
              },
              [-43.2585631, -22.8112259],
            ),
          ]
        : query.includes("Posto 9")
          ? [
              point(
                {
                  name: "Praia de Ipanema",
                  district: "Ipanema",
                  type: "other",
                },
                [-43.2021257, -22.9873109],
              ),
              point(
                { name: "Posto 9", district: "Ipanema", type: "house" },
                [-43.2041898, -22.9867653],
              ),
            ]
          : query.includes("Rua Atlas Lodging")
            ? [
                point(
                  {
                    name: "Rua Atlas Lodging",
                    district: "Tijuca",
                    type: "street",
                  },
                  [-43.23, -22.93],
                ),
                point(
                  {
                    name: "Rua Atlas Lodging",
                    district: "Ipanema",
                    type: "street",
                  },
                  [-43.2, -22.982],
                ),
              ]
            : [
                location("Tijuca", "4", [-43.23, -22.93]),
                location("Ipanema", "5", [-43.21, -22.98]),
                location("Ipanema", "4", [-43.2, -22.98]),
              ];
      return new Response(JSON.stringify({ features }), {
        headers: { "content-type": "application/json" },
      });
    };
  });
  await page.route("**/overview-fixture", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html>Fixture</html>" }),
  );
  await page.goto("/overview-fixture");
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("atlas-local", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("data");
        request.result.createObjectStore("files");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const trip = {
      id: "overview-trip",
      title: "Brazil · Rio & Ilha Grande",
      country: "Brazil",
      style: "Custom",
      season: "",
      zone: "America/Sao_Paulo",
      date: "2027-01-04",
      pace: "Balanced",
      interests: [],
      ideas: [],
      stops: [
        { name: "Rio de Janeiro", nights: 7, origin: "Ipanema" },
        { name: "Ilha Grande", nights: 4 },
      ],
      items: [
        {
          id: "flight",
          day: 1,
          title: "Flight to Rio",
          address: "",
          time: "18:10",
          locked: true,
        },
        {
          id: "arrival",
          day: 2,
          title: "Arrive at GIG",
          address: "Aeroporto Internacional Tom Jobim, Rio de Janeiro",
          time: "06:30",
          locked: true,
        },
        {
          id: "airport-alias",
          day: 1,
          title: "Airport fixture",
          address: "Aeroporto Internacional Atlas Fixture, Rio de Janeiro",
          time: "",
        },
        {
          id: "beach",
          day: 2,
          title: "Ipanema Beach",
          address: "Rua Atlas Fixture 4, Ipanema, Rio de Janeiro, Brazil",
          time: "",
        },
        {
          id: "lodging",
          day: 2,
          title: "Hotel check-in",
          address: "Rua Atlas Lodging 4, Ipanema, Rio de Janeiro, Brazil",
          time: "15:00",
        },
        {
          id: "posto",
          day: 2,
          title: "Posto 9",
          address: "Posto 9, Praia de Ipanema, Rio de Janeiro",
          time: "",
        },
        {
          id: "island",
          day: 12,
          title: "Island walk",
          address: "-23.14,-44.16",
          time: "",
        },
        {
          id: "task",
          day: 0,
          title: "Ask Airbnb host about bag drop",
          address: "",
          time: "",
          idea: { category: "Booking & planning", priority: "Interested" },
        },
      ],
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("data", "readwrite");
      tx.objectStore("data").put(
        { trips: [trip], saved: [], recent: [] },
        "local",
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.goto("/trips/overview-trip?day=1");
  await expect(
    page.getByRole("heading", { name: "Brazil · Rio & Ilha Grande" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Directions to Flight to Rio" }),
  ).toHaveCount(0);
  await expect(page.getByText("Photo unavailable")).toHaveCount(0);
  await expect(page.locator(".gap-preview").first()).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Whole trip" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".tour-overview")).toBeVisible();
  await expect(
    page
      .locator(".atlas-tour-label-text")
      .filter({ hasText: "Rio de Janeiro" }),
  ).toBeVisible();
  await expect(
    page.locator(".atlas-tour-label-text").filter({ hasText: "Ilha Grande" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Detailed map" }).click();
  await expect(page.locator(".overview-map-caption")).toContainText(
    "6 planned stops mapped",
    { timeout: 20000 },
  );
  await expect(
    page.getByRole("button", { name: "Day 12", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Jump to day").selectOption("12");
  await expect(page.locator(".entry")).toContainText("Island walk");
  await page.getByRole("button", { name: "Selected day" }).click();
  await expect(
    page.getByRole("button", { name: "Selected day" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Jump to day").selectOption("2");
  await expect(
    page.getByRole("button", { name: "Selected day" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByText("Day settings & journey estimates", { exact: true })
    .click();
  await expect(page.locator(".timing-origin")).toContainText(
    "Aeroporto Internacional Tom Jobim",
  );
  await page
    .getByText("Day settings & journey estimates", { exact: true })
    .click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("trip-plan.png"),
    fullPage: true,
  });
  await page.getByRole("link", { name: "Explore full map" }).click();
  await page.getByRole("button", { name: "Detailed map" }).click();
  await page
    .getByRole("button", { name: "Show on map: Ipanema Beach" })
    .click();
  await expect(
    page.getByRole("link", { name: "Open directions to Ipanema Beach" }),
  ).toHaveAttribute("href", /-22.98%2C-43.2/);
  await page
    .getByRole("button", { name: "Show on map: Arrive at GIG" })
    .click();
  await expect(
    page.getByRole("link", { name: "Open directions to Arrive at GIG" }),
  ).toHaveAttribute("href", /-22.8112259%2C-43.2585631/);
  await page.getByRole("button", { name: "Show on map: Posto 9" }).click();
  await expect(
    page.getByRole("link", { name: "Open directions to Posto 9" }),
  ).toHaveAttribute("href", /-22.9867653%2C-43.2041898/);
  await page
    .getByRole("button", { name: "Show on map: Hotel check-in" })
    .click();
  await expect(page.locator(".geo-detail")).toContainText(
    "Street-level estimate",
  );
  await expect(
    page.getByRole("link", { name: "Open directions to Hotel check-in" }),
  ).toHaveAttribute("href", /Rua%20Atlas%20Lodging%204/);
  await page.getByRole("link", { name: "Places", exact: true }).click();
  await page.getByRole("button", { name: /Saved places/ }).click();
  await expect(
    page.getByRole("heading", { name: "Planning checklist" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Complete Ask Airbnb host about bag drop" })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Restore Ask Airbnb host about bag drop",
    }),
  ).toHaveAttribute("aria-pressed", "true");
});
