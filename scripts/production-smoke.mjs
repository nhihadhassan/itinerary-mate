// Exercise only public pages. No login, email delivery or plan writes.
import { chromium, webkit } from "@playwright/test";
import assert from "node:assert/strict";
const origin = "https://atlas.nhihadhassan.ca";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    const mobile = engine === webkit;
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    page.setDefaultTimeout(18000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.name));
    const response = await page.goto(origin + "/trips", {
      waitUntil: "domcontentloaded",
    });
    assert.equal(response.status(), 200);
    assert.equal(new URL(page.url()).origin, origin);
    await page
      .getByRole("heading", { name: "My trips", exact: true })
      .waitFor();
    await page.getByLabel("Account", { exact: true }).click();
    await page.getByText("Sign in to Atlas", { exact: true }).click();
    await page.getByLabel("Email address").first().waitFor();
    assert.equal(
      await page.getByText("Development mode", { exact: true }).count(),
      0,
    );
    assert.equal(
      (await page.getByText("Sign up", { exact: true }).count()) > 0,
      true,
    );
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "anonymous deep link, production login and signup OK",
    );
  } finally {
    await browser.close();
  }
}
