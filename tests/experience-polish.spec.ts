import { test, expect } from "@playwright/test";

test("destination scenes animate their own motifs and respect reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const country of [
    "Brazil",
    "Peru",
    "Portugal",
    "Vietnam",
    "Slovenia",
    "Iceland",
    "Morocco",
  ]) {
    await page.goto("/destinations/" + country.toLowerCase());
    const motion = page.locator('[data-destination-motion="' + country + '"]');
    await expect(motion).toBeVisible();
    const animation = await motion.evaluate((element) =>
      Array.from(element.querySelectorAll("*")).map(
        (child) => getComputedStyle(child).animationName,
      ),
    );
    expect(animation.some((name) => name.startsWith("atlas-"))).toBeTruthy();
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("[data-destination-motion]")).toBeHidden();
});

test("keyboard skip link reaches the content and the phone layout stays within its viewport", async ({
  page,
  browserName,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Where to next/ }),
  ).toBeVisible();
  const skip = page.getByRole("link", { name: "Skip to content" });
  if (browserName === "webkit") await skip.focus();
  else await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#atlas-main")).toBeFocused();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBeTruthy();
});

test("optional catalogue images are cached on demand instead of during offline installation", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Service worker lifecycle is verified in Chromium.",
  );
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  const photo = "/experience-photos/arpoador.webp";
  expect(
    await page.evaluate(
      async (path) => Boolean(await caches.match(path)),
      photo,
    ),
  ).toBeFalsy();
  expect(
    await page.evaluate(async (path) => (await fetch(path)).ok, photo),
  ).toBeTruthy();
  expect(
    await page.evaluate(
      async (path) => Boolean(await caches.match(path)),
      photo,
    ),
  ).toBeTruthy();
  await context.setOffline(true);
  expect(
    await page.evaluate(async (path) => (await fetch(path)).ok, photo),
  ).toBeTruthy();
  await context.setOffline(false);
});
