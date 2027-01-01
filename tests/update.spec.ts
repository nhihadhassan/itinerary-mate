import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import type { AddressInfo } from "node:net";

test("a new offline shell waits for an open editor, then reloads automatically", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Service worker lifecycle is exercised in Chromium.");
  const dist = resolve("dist");
  let version = 1;
  const mime: Record<string, string> = {
    ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
    ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg",
    ".woff2": "font/woff2", ".webmanifest": "application/manifest+json",
  };
  const server = createServer((req, res) => {
    const path = new URL(req.url!, "http://localhost").pathname;
    let file = resolve(dist, "." + path);
    if (!file.startsWith(dist + sep) || !existsSync(file) || statSync(file).isDirectory())
      file = resolve(dist, "index.html");
    const contents = readFileSync(file);
    res.setHeader("Content-Type", mime[extname(file)] || "application/octet-stream");
    res.setHeader("Cache-Control", "no-store");
    res.end(path === "/sw.js"
      ? contents.toString().replace(/atlas-shell-[a-f0-9]+/, "atlas-shell-test" + version)
      : contents);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  try {
    const origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
    await page.goto(origin);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await page.getByLabel("Account", { exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    version++;
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    });
    await expect(page.locator(".updateBar")).toBeAttached();
    await page.waitForTimeout(2200);
    await expect(page.getByRole("dialog")).toBeVisible();
    const navigation = page.waitForEvent("framenavigated", {
      predicate: (frame) => frame === page.mainFrame(),
    });
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await navigation;
    await expect(page.locator(".hero")).toBeVisible();
    await expect(page.locator(".updateBar")).toHaveCount(0);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
