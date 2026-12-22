import { test, expect } from "./fixtures.mjs";

test("first visit uses light mode and a saved dark choice survives reload", async ({
  page,
  saveBeforeNavigation,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "light");
  await page.locator("#theme-toggle").click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await saveBeforeNavigation();
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#theme-toggle")).toHaveAttribute("aria-pressed", "true");
});

test("keyboard search handles no matches and opens a cheatsheet section", async ({
  page,
  saveBeforeNavigation,
}) => {
  await page.goto("/");
  await page.keyboard.press("/");
  const input = page.locator("[data-search-input]");
  await expect(input).toBeFocused();
  await input.fill("no_such_section_49318");
  await expect(page.locator("[data-search-state]")).toContainText("No matches");
  await input.fill("Resume a Codex session");
  await expect(page.getByRole("option").first()).toHaveAttribute(
    "href",
    "/cheatsheet/#resume-a-codex-session"
  );
  await saveBeforeNavigation();
  await input.press("Enter");
  await expect(page).toHaveURL(/\/cheatsheet\/#resume-a-codex-session$/);
  await expect(page.locator(":target")).toHaveText("Resume a Codex session");
});

test("mobile visitor can dismiss the menu and navigate to About", async ({
  page,
  saveBeforeNavigation,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const menu = page.locator("[data-mobile-nav-toggle]");
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await saveBeforeNavigation();
  await page.locator(".mobile-nav-links").getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/\/about\/?$/);
});

test("copy button writes the selected cheatsheet block to the clipboard", async ({
  page,
  context,
  baseURL,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
  await page.goto("/cheatsheet/");
  const card = page.locator(".code-card").first();
  const expected = (await card.locator("pre").innerText()).trimEnd();
  await card.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(card.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
});

test("company links open a separate tab and preserve the About page", async ({ page }) => {
  await page.goto("/about/");
  for (const company of ["ClearStack", "eLitmus"]) {
    const link = page.getByRole("link", { name: company, exact: true }).first();
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /\bnoopener\b/);
    const url = await link.getAttribute("href");
    await page.context().route(url, (route) => route.fulfill({ body: "Company homepage" }));
    const popup = page.waitForEvent("popup");
    await link.click();
    const tab = await popup;
    await expect(tab).toHaveURL(url);
    await tab.close();
    await expect(page).toHaveURL(/\/about\/?$/);
  }
});

test("filtering by Rails hides unrelated posts and All restores them", async ({ page }) => {
  await page.goto("/blog/");
  const rows = page.locator(".post-row");
  const total = await rows.count();
  const matching = await page.locator('.post-row[data-tags~="rails"]').count();
  expect(matching).toBeGreaterThan(0);
  expect(matching).toBeLessThan(total);
  await page.getByRole("button", { name: "Rails", exact: true }).click();
  await expect(page.locator(".post-row:visible")).toHaveCount(matching);
  await expect(page.locator('.post-row:not([data-tags~="rails"]):visible')).toHaveCount(0);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.locator(".post-row:visible")).toHaveCount(total);
});

test("contact form preserves the message on failure and confirms a successful retry", async ({
  page,
}) => {
  await page.goto("/contact/");
  const form = page.locator("[data-contact-form]");
  const endpoint = await form.getAttribute("action");
  await page.route(endpoint, (route) => route.fulfill({ status: 503, json: {} }));
  const message = form.locator("textarea");
  await form.locator('input[type="email"]').fill("visitor@example.com");
  await message.fill("Testing the contact form");
  const submit = form.getByRole("button", { name: "Send message" });
  await submit.click();
  await expect(form.locator("[data-contact-status]")).toContainText("Please try again");
  await expect(message).toHaveValue("Testing the contact form");
  await page.route(endpoint, (route) => route.fulfill({ status: 200, json: {} }));
  await submit.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(message).toHaveValue("");
});
