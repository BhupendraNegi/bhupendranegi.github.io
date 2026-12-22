import { test, expect } from "./fixtures.mjs";

async function enableMotion(page, plugins = ["gsap", "ScrollTrigger", "SplitText"]) {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const plugin of plugins) {
    await page.route(`**/gsap@*/dist/${plugin}.min.js`, (route) =>
      route.fulfill({
        path: `node_modules/gsap/dist/${plugin}.min.js`,
        contentType: "application/javascript",
      })
    );
  }
}

for (const url of ["/", "/about/"]) {
  test(`animated title on ${url} restores the original heading markup`, async ({ page }) => {
    await enableMotion(page);
    await page.goto(url);
    const heading = page.locator("h1").first();
    await expect
      .poll(() =>
        page.evaluate(() => Boolean(window.gsap && window.ScrollTrigger && window.SplitText))
      )
      .toBe(true);
    await expect(heading).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => window.ScrollTrigger.getAll().length))
      .toBeGreaterThan(0);
    await expect(heading.locator("div")).toHaveCount(0);
    await expect(heading).not.toBeEmpty();
  });
}

test("translated titles stay intact and filtered blog cards finish visible", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([{ name: "googtrans", value: "/en/hi", url: baseURL }]);
  await enableMotion(page);
  await page.goto("/blog/");
  await expect(page.locator("h1 div")).toHaveCount(0);
  await page.locator('[data-blog-tag="ruby"]').click();
  const row = page.locator(".post-row:visible").first();
  await expect(row).toHaveCSS("opacity", "1");
});

test("headings and cards stay readable when animation plugins are unavailable", async ({
  page,
}) => {
  await enableMotion(page, ["gsap"]);
  await page.goto("/");
  await expect(page.locator(".hero-name")).toBeVisible();
  await expect.poll(() => page.evaluate(() => gsap.getTweensOf(".hero-social").length)).toBe(0);
  await expect(page.locator(".home-section [data-reveal]").first()).toHaveClass(/is-revealed/);
});

for (const reduced of ["reduce", "no-preference"]) {
  test(`content remains visible without motion.js with ${reduced} motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: reduced });
    await page.route("**/assets/js/motion.js", (route) => route.abort());
    await page.goto("/about/");
    const card = page.locator("[data-reveal]").last();
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveClass(/is-revealed/);
  });
}

test("smooth scrolling respects valid anchors and leaves unrelated clicks alone", async ({
  page,
}) => {
  await enableMotion(page);
  await page.route("**/anchors/", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `
    <a href="#read">Read</a><a href="#">Top</a><a href="#missing">Missing</a>
    <a class="modal-trigger" href="#gallery">Gallery</a><button>Other</button>
    <section class="home-section" data-reveal></section><section class="home-section"></section>
    <div style="height:2000px"></div><h2 id="read">Read here</h2><div style="height:1000px"></div>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/ScrollTrigger.min.js"></script>
    <script src="/assets/js/motion.js"></script>`,
    })
  );
  await page.goto("/anchors/");
  for (const name of ["Other", "Top", "Missing", "Gallery", "Read"])
    await page.getByText(name, { exact: true }).click();
  await expect
    .poll(() => page.locator("#read").evaluate((el) => Math.round(el.getBoundingClientRect().top)))
    .toBe(80);
  // Filtering an empty list, or a list with no matches, should remain safe.
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.evaluate(() => {
    const item = document.querySelector("[data-reveal]");
    item.hidden = true;
    for (const detail of [null, { container: item }, { container: document.body }])
      document.dispatchEvent(new CustomEvent("aurora:refilter", { detail }));
  });
  expect(errors).toEqual([]);
});

test("switching languages during the intro restores the heading immediately", async ({ page }) => {
  await enableMotion(page);
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const select = document.createElement("select");
      document.body.append(select);
      select.dispatchEvent(new Event("change", { bubbles: true }));
      select.className = "goog-te-combo";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  });
  await page.goto("/");
  await expect(page.locator(".hero-name div")).toHaveCount(0);
  await expect(page.locator(".hero-name")).toContainText("Bhupendra");
  await expect
    .poll(() => page.evaluate(() => window.gsap.getTweensOf(".hero-social").length))
    .toBe(0);
});

for (const failure of ["empty", "constructor", "revert"]) {
  test(`title stays readable when SplitText reports ${failure}`, async ({ page }) => {
    await enableMotion(page, ["gsap"]);
    await page.addInitScript((mode) => {
      window.SplitText = class {
        constructor(element) {
          if (mode === "constructor") throw new Error("Split unavailable");
          this.chars = mode === "empty" ? [] : [element];
        }
        revert() {
          document.body.dataset.revertAttempted = "true";
          throw new Error("Already reverted");
        }
      };
    }, failure);
    await page.goto("/about/");
    const title = page.locator("h1");
    await expect(title).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => window.gsap.isTweening(document.querySelector("h1"))))
      .toBe(false);
    if (failure === "revert")
      await expect(page.locator("body")).toHaveAttribute("data-revert-attempted", "true");
    await expect(title).toHaveCSS("opacity", "1");
  });
}

test("a title-only header animates even when optional plugin registration fails", async ({
  page,
}) => {
  await enableMotion(page, ["gsap"]);
  await page.route("**/minimal-title/", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `
    <main class="page-hero"><h1 class="page-hero-title">Solo title</h1></main>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js"></script>
    <script>
      window.SplitText = class { constructor(el){ this.chars=[el] } revert(){ document.body.dataset.done="true" } };
      gsap.registerPlugin = () => { throw new Error("Registration unavailable") };
    </script>
    <script src="/assets/js/motion.js"></script>`,
    })
  );
  await page.goto("/minimal-title/");
  await expect(page.locator("body")).toHaveAttribute("data-done", "true");
  await expect(page.locator("h1")).toHaveCSS("opacity", "1");
});
