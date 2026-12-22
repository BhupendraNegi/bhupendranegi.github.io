import { test, expect } from "./fixtures.mjs";

test("project filters select matching cards and clear restores the list", async ({ page }) => {
  await page.goto("/projects/");
  const toggle = page.locator("[data-project-filter-toggle]");
  await toggle.click();
  const rails = page.locator('[data-project-tag="rails"]');
  await rails.click();
  await expect(rails).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".project:visible").first()).toBeVisible();
  await expect(page.locator('.project:not([data-tags*="rails"]):visible')).toHaveCount(0);
  await rails.click();
  await expect(rails).toHaveAttribute("aria-pressed", "false");
  await rails.click();
  await page.locator("[data-project-clear-filters]").click();
  await expect(page.locator(".project[hidden]")).toHaveCount(0);
  await toggle.click();
  await expect(rails).toBeHidden();
});

test("gallery controls switch images, wrap between projects and trap keyboard focus", async ({
  page,
}) => {
  await page.goto("/projects/");
  const trigger = page.locator("button[data-modal-target]").first();
  const first = await trigger.getAttribute("data-modal-target");
  await trigger.click();
  const dialog = page.getByRole("dialog");
  const close = dialog.getByRole("button", { name: "Close dialog" });
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(close).not.toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(dialog.locator(":focus")).toHaveCount(1);
  const status = dialog.locator("[data-carousel-status]");
  await dialog.getByLabel("Next image").click();
  await expect(status).toHaveText(/^2 \/ /);
  await dialog.getByLabel("Previous image").click();
  await expect(status).toHaveText(/^1 \/ /);
  const count = await page.locator("button[data-modal-target]").count();
  for (let index = 0; index < count; index++)
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
  await expect(dialog).toHaveAttribute("id", first.slice(1));
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await trigger.click();
  await close.click();
  await expect(trigger).toBeFocused();
});

test("full search reads and updates a shareable query", async ({ page }) => {
  await page.goto("/search/?q=rails");
  const input = page.locator("[data-search-page-input]");
  const count = page.locator("[data-search-page-count]");
  await expect(input).toHaveValue("rails");
  await expect(count).toContainText("results");
  await input.fill("zz_unmatched");
  await expect(count).toContainText("No matches");
  await expect(page).toHaveURL(/q=zz_unmatched$/);
  await input.fill("");
  await expect(page).toHaveURL(/\/search\/$/);
  await expect(count).toBeEmpty();
});

test("search shows service failure and retries when reopened", async ({ page }) => {
  await page.route("**/search.json", (route) => route.abort());
  await page.goto("/search/?q=ruby");
  await expect(page.locator("[data-search-page-count]")).toContainText("unavailable");
  const open = page.locator("[data-search-open]:visible").first();
  await open.click();
  const state = page.locator("[data-search-state]");
  await expect(state).toContainText("unavailable");
  const input = page.locator("[data-search-input]");
  await input.fill("rails");
  await expect(state).toContainText("unavailable");
  await input.press("ArrowDown");
  await input.press("Escape");
  await expect(open).toBeFocused();
  await page.unroute("**/search.json");
  await page.keyboard.press("Control+k");
  const options = page.getByRole("option");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await input.press("ArrowDown");
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await input.press("ArrowUp");
  await options.nth(2).hover();
  await expect(options.nth(2)).toHaveAttribute("aria-selected", "true");
  await page.locator("button[data-search-close]:visible").last().click();
  await expect(input).toBeHidden();
});

test("resume print control invokes the browser print action", async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => {
      document.title = "Print requested";
    };
  });
  await page.goto("/resume/");
  await page.getByRole("button", { name: "Print" }).click();
  await expect(page).toHaveTitle("Print requested");
});

for (const deepLink of [false, true]) {
  test(`post comments load once on ${deepLink ? "a comment link" : "scroll"}`, async ({ page }) => {
    await page.route("https://*.disqus.com/embed.js", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: 'document.querySelector("#disqus_thread").textContent += "Loaded";',
      })
    );
    await page.goto("/Rails-vs-Node-vs-Go/" + (deepLink ? "#comment-1" : ""));
    const thread = page.locator("#disqus_thread");
    if (!deepLink) {
      await expect(page.locator('script[src$=".disqus.com/embed.js"]')).toHaveCount(0);
      await thread.scrollIntoViewIfNeeded();
    }
    await expect(thread).toContainText("Loaded");
    await expect(page.locator('script[src$=".disqus.com/embed.js"]')).toHaveCount(1);
    await thread.scrollIntoViewIfNeeded();
    await page.locator("#scroll-top").click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });
}
