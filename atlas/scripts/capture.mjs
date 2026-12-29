import { chromium } from "playwright";
const browser = await chromium.launch();
import { mkdirSync } from "node:fs";
mkdirSync("playwright-report", { recursive: true });
for (const w of [1200, 380, 320, 768, 390, 1440, 1024, 1920]) {
  const page = await browser.newPage({
    viewport: { width: w, height: w === 320 ? 568 : w === 390 ? 844 : 992 },
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => {
    console.log(e.message);
    process.exitCode = 1;
  });
  for (const [i, url] of [
    "/",
    "/destinations/japan",
    "/routes/japan-rail",
    "/customize/japan-rail",
    "/",
    "/surprise",
    "/plan/new",
    "/trips?preview=1",
    "/trips/sample/today",
  ].entries()) {
    await page.goto("http://127.0.0.1:5317" + url);
    await page.locator(".brand").waitFor({ timeout: 3500 });
    if (i === 4 || i === 5) await page.locator(".user button").first().click();
    if (i === 3)
      for (let j = 0; j < 3; j++) await page.getByLabel("Shorten").click();
    await page.evaluate(async () => {
      await document.fonts.ready;
      const backgrounds = new Set(
        Array.from(
          document.querySelectorAll("*"),
          (e) => getComputedStyle(e).backgroundImage,
        ),
      );
      await Promise.all(
        [...backgrounds]
          .filter((v) => v.startsWith("url("))
          .map(async (v) => {
            const img = new Image();
            img.src = v.slice(5, -2);
            await img.decode();
          }),
      );
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
    });
    let overflow = await page.evaluate(
      () => document.body.scrollWidth - innerWidth,
    );
    if (overflow) {
      console.log("overflow", w, i + 1, overflow);
      process.exitCode = 1;
    }
    if (w === 1200 || w === 380)
      await page.screenshot({
        path: "playwright-report/" + (i + 1) + "-" + w + ".png",
      });
  }
  await page.close();
}
await browser.close();
