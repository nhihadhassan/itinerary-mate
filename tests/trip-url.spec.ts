import { test, expect } from "@playwright/test";
import { blank } from "../src/domain";

test("existing trip links redirect, preserving the view, day and hash", async ({ page }) => {
  const trip = { ...blank("Brazil", 3, "2027-02-10", "America/Sao_Paulo"), id: "5ba87232-21c7-4696-ae4f-dd226e843b48" };
  await page.route("**/trip-url-fixture", (route) => route.fulfill({ contentType: "text/html", body: "<html>Fixture</html>" }));
  await page.goto("/trip-url-fixture");
  await page.evaluate(async (trip) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("atlas-local", 2);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("data");
        request.result.createObjectStore("files");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("data", "readwrite");
      tx.objectStore("data").put({ trips: [trip], saved: [], recent: [] }, "local");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, trip);
  await page.goto(`/trips/${trip.id}/overview?day=2#trip-map`);
  await expect(page).toHaveURL(/\/trips\/brazil2027\/overview\?day=2#trip-map$/);
  await expect(page.getByRole("heading", { name: "Brazil", exact: true }).first()).toBeVisible();
  await page.goto("/trips/brazil2027?day=2");
  await expect(page.getByRole("heading", { name: "Brazil", exact: true }).first()).toBeVisible();
  await expect(page).toHaveURL(/\/trips\/brazil2027\?day=2$/);
});
