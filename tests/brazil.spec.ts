import { test, expect } from "@playwright/test";

test("Brazil: calendar, discovery, capture, day proposal and geographic map", async ({
  page,
}) => {
  await page.goto("/trips/new");
  await page.getByLabel("Where to?").fill("Brazil");
  await expect(page.getByText("26 ideas ready to explore.")).toBeVisible();
  await page.getByRole("button", { name: /Start date.*Choose a date/ }).click();
  const todayLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Toronto",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
  await expect(
    page.getByRole("textbox", { name: "Type a date" }),
  ).toHaveAttribute("placeholder", todayLabel);
  await page
    .getByRole("textbox", { name: "Type a date" })
    .fill("January 4, 2027");
  await page.getByRole("button", { name: "Apply date" }).click();
  await expect(
    page.getByText("January 4, 2027", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Time zone")).toHaveValue("America/Sao_Paulo");
  await page.getByRole("button", { name: "Add stay" }).click();
  await page.getByLabel("Nights", { exact: true }).first().fill("4");
  await page.getByLabel("Nights", { exact: true }).last().fill("2");
  await page.getByLabel("Starting area").first().fill("Ipanema");
  await page.getByRole("button", { name: "Create trip" }).click();
  await expect(page.getByLabel("Stay", { exact: true })).toHaveValue("-1");
  await expect(
    page.getByRole("heading", { name: "Discover Brazil" }),
  ).toBeVisible();
  for (const title of [
    "Christ the Redeemer",
    "Pedra do Sal Monday samba",
    "Bar Urca",
    "Sugarloaf Mountain",
    "Ipanema Beach",
    "Ilha Grande · Vila do Abraão",
  ]) {
    await page
      .getByRole("button", { name: "Save " + title, exact: true })
      .click();
  }
  await page
    .getByLabel("Priority for Christ the Redeemer")
    .selectOption("Must do");
  await page.getByRole("button", { name: "Add ideas", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Paste ideas or links" })
    .fill("Street photography at sunset\nhttps://www.tiktok.com/example");
  await page.getByRole("button", { name: "Save ideas" }).click();
  await expect(
    page.locator('a[href="https://www.tiktok.com/example"]'),
  ).toBeVisible();
  await page.getByRole("button", { name: "Plan my days" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Pedra do Sal Monday samba",
  );
  await expect(page.getByRole("dialog")).toContainText("Keep for later");
  await page.getByRole("button", { name: "Apply proposed days" }).click();
  await expect(page.getByText("Choose from Places").first()).toBeVisible();
  await page.getByRole("link", { name: "Map", exact: true }).click();
  await page.getByRole("button", { name: "Detailed map" }).click();
  await expect(
    page.getByRole("button", { name: "Show on map: Christ the Redeemer" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Show on map: Christ the Redeemer" })
    .click();
  await expect(page.locator(".geo-detail")).toContainText(
    "Christ the Redeemer",
  );
  await expect(page.getByText("Locations to resolve")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Detailed map" }).click();
  await expect(
    page.getByRole("button", { name: "Show on map: Christ the Redeemer" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Places", exact: true }).click();
  await page.getByRole("button", { name: /Saved places/ }).click();
  await expect(page.getByLabel("Stay", { exact: true })).toHaveValue("-1");
  await expect(
    page.getByText("Ilha Grande · Vila do Abraão", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("Saved link — www.tiktok.com", { exact: true }).first(),
  ).toBeVisible();
});

test("Places opens across all destinations and excludes overnight transit", async ({
  page,
}) => {
  await page.goto("/trips/new");
  await page.getByLabel("Where to?").fill("Brazil");
  await page.getByLabel("Stay 1", { exact: true }).fill("Overnight flight");
  await page.getByLabel("Nights", { exact: true }).first().fill("1");
  await page.getByRole("button", { name: "Add stay" }).click();
  await page.getByLabel("Stay 2", { exact: true }).fill("Rio de Janeiro");
  await page.getByLabel("Nights", { exact: true }).last().fill("4");
  await page.getByRole("button", { name: "Add stay" }).click();
  await page.getByLabel("Stay 3", { exact: true }).fill("Ilha Grande");
  await page.getByRole("button", { name: "Create trip" }).click();
  const stay = page.getByRole("combobox", { name: "Stay" });
  await expect(stay).toHaveValue("-1");
  await expect(stay.locator("option")).toHaveText([
    "All stops",
    "Rio de Janeiro",
    "Ilha Grande",
  ]);
  await expect(page.locator(".place-scope")).not.toContainText(
    "Overnight flight",
  );
  await expect(
    page.getByRole("button", { name: "Save Christ the Redeemer", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Save Ilha Grande · Vila do Abraão",
      exact: true,
    }),
  ).toBeVisible();
  await stay.selectOption({ label: "Ilha Grande" });
  await expect(
    page.getByRole("button", { name: "Save Christ the Redeemer", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "View trip" }).click();
  await page.getByRole("link", { name: "Places", exact: true }).click();
  await expect(stay).toHaveValue("-1");
});
