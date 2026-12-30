import { test, expect } from "@playwright/test";

test("trip plan keeps a complete map and checklist accessible on every screen size", async ({
  page,
}, testInfo) => {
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
      return new Response(
        JSON.stringify({
          features: [
            location("Tijuca", "4", [-43.23, -22.93]),
            location("Ipanema", "5", [-43.21, -22.98]),
            location("Ipanema", "4", [-43.2, -22.98]),
          ],
        }),
        { headers: { "content-type": "application/json" } },
      );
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
          address: "-22.81,-43.25",
          time: "06:30",
          locked: true,
        },
        {
          id: "beach",
          day: 2,
          title: "Ipanema Beach",
          address: "Rua Atlas Fixture 4, Ipanema, Rio de Janeiro, Brazil",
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
  await expect(page.locator(".overview-map-caption")).toContainText(
    "3 planned stops mapped",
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
  await expect(page.locator(".timing-origin")).toContainText("-22.81,-43.25");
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
  await page
    .getByRole("button", { name: "Show on map: Ipanema Beach" })
    .click();
  await expect(
    page.getByRole("link", { name: "Open directions to Ipanema Beach" }),
  ).toHaveAttribute("href", /-22.98%2C-43.2/);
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
