import { test, expect } from "./fixtures.mjs";

// Mount small document variants on the same origin as the unmodified site JS.
async function mount(page, markup) {
  await page.route("**/component/", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><meta charset="utf-8">' + markup,
    })
  );
  await page.goto("/component/");
  await page.addScriptTag({ url: "/assets/js/version-3.js" });
}

test("theme controls work when storage is unavailable and repeated setup binds only once", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Storage disabled");
      },
    })
  );
  await mount(page, "<button data-theme-toggle>Theme</button>");
  await page.addScriptTag({ url: "/assets/js/version-3.js" });
  const toggle = page.getByRole("button");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
});

test("table of contents assigns unique anchors and skips empty headings", async ({ page }) => {
  await mount(
    page,
    `<article data-post-content><h2>!!!</h2><h2>Getting Started</h2>
    <h3>Getting Started</h3><h3> </h3></article>
    <nav data-post-toc hidden><ul data-post-toc-list></ul></nav>`
  );
  const links = page.locator("nav a");
  await expect(links).toHaveCount(3);
  await expect(links.nth(0)).toHaveAttribute("href", "#section");
  await expect(links.nth(2)).toHaveAttribute("href", "#getting-started-2");
  await expect(links.nth(2)).toHaveClass(/is-lvl-2/);
});

test("a short article leaves the table of contents hidden", async ({ page }) => {
  await mount(
    page,
    "<article data-post-content><h2>Overview</h2></article><nav data-post-toc hidden><ul data-post-toc-list></ul></nav>"
  );
  await expect(page.locator("nav")).toBeHidden();
  await expect(page.locator("nav a")).toHaveCount(0);
});

test("plaintext examples get a copy fallback and malformed blocks are skipped", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined })
  );
  await mount(
    page,
    `<article data-post-content>
    <div class="highlighter-rouge language-plaintext"><pre>Hello!</pre></div>
    <figure class="highlight"></figure></article>`
  );
  await page.addScriptTag({ url: "/assets/js/version-3.js" });
  await expect(page.locator(".code-card")).toHaveCount(1);
  await expect(page.locator(".code-card-lang")).toHaveText("code");
  await page.getByRole("button", { name: "Copy" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  await expect(page.locator("textarea")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeVisible();
});

test("clipboard rejection leaves a usable copy button", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new Error("Clipboard denied");
        },
      },
    })
  );
  await mount(
    page,
    '<article data-post-content><figure class="highlight"><pre>Example</pre></figure></article>'
  );
  const copy = page.getByRole("button", { name: "Copy", exact: true });
  await copy.click();
  await expect(copy).toBeEnabled();
  await expect(page.locator(".is-copied")).toHaveCount(0);
});

test("active navigation and hover styling survive repeated initialization", async ({ page }) => {
  await mount(
    page,
    '<nav><ul><li><a href="/component/">Current</a><span class="nav-underline"></span></li></ul></nav>'
  );
  await page.addScriptTag({ url: "/assets/js/version-3.js" });
  const line = page.locator(".nav-underline");
  await expect(line).toHaveClass(/nav-underlined/);
  await page.getByText("Current").hover();
  await expect(line).toHaveClass(/nav-hover-underlined/);
  await page.mouse.move(300, 300);
  await expect(line).not.toHaveClass(/nav-hover-underlined/);
});

test("a modal with no next project remains closable and retains focus with no controls", async ({
  page,
}) => {
  await mount(
    page,
    '<a class="modal-trigger" href="#gallery">Open</a><div class="modal" id="gallery"><button class="next">Next</button><div class="carousel"></div></div>'
  );
  await page.getByText("Open").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Next").click();
  await expect(dialog).toBeVisible();
  await dialog
    .locator("button")
    .evaluateAll((buttons) => buttons.forEach((button) => (button.hidden = true)));
  await page.keyboard.press("Tab");
  await expect(dialog).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Open")).toBeFocused();
});

test("contact forms without status or submit controls validate and reset on success", async ({
  page,
}) => {
  await mount(
    page,
    '<form action="/submit" method="post" data-contact-form><input required name="message"></form>'
  );
  await page.route("**/submit", (route) => route.fulfill({ json: {} }));
  const form = page.locator("form");
  await form.dispatchEvent("submit");
  await expect(page.locator("input:invalid")).toHaveCount(1);
  await page.locator("input").fill("Hello");
  await form.dispatchEvent("submit");
  await expect(page.locator("input")).toHaveValue("");
});

test("compact mobile menus support link, toggle and backdrop dismissal", async ({ page }) => {
  await mount(
    page,
    `<button data-mobile-nav-toggle>Menu</button><nav id="mobile-demo">
    <a href="#home">Home</a><button data-mobile-nav-close>Close</button></nav>`
  );
  const menu = page.locator("[data-mobile-nav-toggle]");
  const link = page.getByText("Home");
  await menu.click();
  await expect(link).toBeFocused();
  await link.click();
  await expect(menu).toBeFocused();
  await menu.click();
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await page.getByText("Close").click();
  await expect(menu).toBeFocused();
  await link.evaluate((el) => el.remove());
  await page.getByText("Close").evaluate((el) => el.remove());
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
});

test("independent project controls handle untagged cards and a single image", async ({ page }) => {
  await mount(
    page,
    `<button data-project-filter-toggle>Filter</button><div id="tags"><button data-project-tag="ruby">Ruby</button></div>
  <article class="project"><div class="carousel"><div class="carousel-item"></div></div></article>
  <button class="modal-trigger">Unavailable</button><a class="modal-trigger" href="#missing">Missing</a>
  <button class="modal-close">Close</button>`
  );
  await page.addScriptTag({ url: "/assets/js/version-3.js" });
  await page.getByText("Unavailable").click();
  await page.getByText("Missing").click();
  await page.getByText("Close").click();
  await expect(page.locator(".carousel-item")).toHaveClass(/is-active/);
  await expect(page.getByLabel("Next image")).toHaveCount(0);
  await page.locator("[data-project-filter-toggle]").click();
  await page.getByText("Ruby").click();
  await expect(page.locator(".project")).toBeHidden();
});

test("full search tolerates unavailable query parsing and incomplete index entries", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.URLSearchParams = undefined;
  });
  await page.route("**/search.json", (route) =>
    route.fulfill({ json: [{ body: "findme", url: "/about/" }] })
  );
  await mount(
    page,
    '<div data-search-page-url=""><input data-search-page-input><ul data-search-page-results></ul><p data-search-page-count></p></div>'
  );
  await page.locator("input").fill("findme");
  await expect(page.locator("[data-search-page-count]")).toHaveText("1 result for “findme”");
  await expect(page.locator("li a")).toHaveAttribute("href", "/about/");
  await expect(page.locator(".site-search-result-cat")).toHaveText("Page");
});

test("compact search waits for the index and handles malformed responses", async ({ page }) => {
  let release;
  const waiting = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/search.json", async (route) => {
    await waiting;
    await route.fulfill({ json: {} });
  });
  await mount(
    page,
    `<button data-search-open>Search</button><div data-search-overlay hidden>
    <input data-search-input><ul data-search-results></ul><button data-search-close>Close</button></div>
    <div data-search-page-url=""><input data-search-page-input><ul data-search-page-results></ul><p data-search-page-count></p></div>`
  );
  await page.getByText("Search", { exact: true }).click();
  const input = page.locator("[data-search-input]");
  await input.press("Control+k");
  await input.fill("not indexed");
  await input.press("Enter");
  await page.locator("[data-search-page-input]").fill("pending");
  await expect(page.locator("[data-search-page-count]")).toHaveText("Loading…");
  await page.getByText("Close").click();
  await page.locator("[data-search-close]").dispatchEvent("click");
  await page.getByText("Search", { exact: true }).click();
  release();
  await expect(page.locator("[data-search-page-count]")).toContainText("No matches");
  await expect(page.locator("[data-search-results] li")).toHaveCount(0);
});

test("rehydrating a resume or article keeps a single print and scroll handler", async ({
  page,
}) => {
  await mount(
    page,
    `<textarea></textarea><button data-print-page>Print</button><button id="scroll-top">Top</button>
    <article class="post-article" data-post-content><h2>First</h2><h2>Second</h2></article>
    <div data-post-progress></div><nav data-post-toc><ul data-post-toc-list></ul></nav>`
  );
  await page.addScriptTag({ url: "/assets/js/version-3.js" });
  await page.evaluate(() => window.dispatchEvent(new Event("resize")));
  await expect(page.locator("[data-post-progress]")).toHaveCSS(
    "width",
    await page.locator("body").evaluate((el) => getComputedStyle(el).width)
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator("#scroll-top").dispatchEvent("click");
  await expect(page.locator("#scroll-top")).toBeHidden();
});

test("a script in the head initializes later markup and search Enter follows the active option", async ({
  page,
}) => {
  await page.route("**/early/", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html>
    <script src="/assets/js/version-3.js"></script>
    <main id="details">Details</main><button data-search-open>Search</button>
    <section data-search-overlay hidden><input data-search-input><ul data-search-results></ul></section>`,
    })
  );
  await page.route("**/search.json", (route) =>
    route.fulfill({ json: [{ title: "Details", url: "#details" }] })
  );
  await page.goto("/early/");
  await page.keyboard.press("/");
  const input = page.locator("input");
  await input.fill("Details");
  await expect(page.getByRole("option")).toHaveAttribute("aria-selected", "true");
  await input.press("Enter");
  await expect(page).toHaveURL(/#details$/);
  await input.press("Escape");
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("option")).toBeVisible();
});

test("a failed index request after closing search leaves the overlay closed", async ({ page }) => {
  let release;
  const waiting = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/search.json", async (route) => {
    await waiting;
    await route.abort();
  });
  await page.goto("/");
  await page.keyboard.press("/");
  const input = page.locator("[data-search-input]");
  await expect(input).toBeFocused();
  await input.press("Escape");
  release();
  await expect(input).toBeHidden();
});

test("blog filters can show an empty result without an empty-state element", async ({ page }) => {
  await mount(
    page,
    '<div class="blog-filter"><button data-blog-tag="ruby">Ruby</button></div><div data-blog-list><article class="post-row">Post</article></div>'
  );
  await page.getByText("Ruby").click();
  await expect(page.getByText("Post")).toBeHidden();
});

test("gallery opens without focusable controls and closes after the invoking element disappears", async ({
  page,
}) => {
  await mount(
    page,
    `<button class="modal-trigger" data-modal-target="#solo">Open</button>
    <section class="modal is-open" id="solo"><button class="modal-close-button" hidden></button></section>`
  );
  const button = page.getByText("Open");
  await button.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeFocused();
  await button.evaluate((el) => el.remove());
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("a reader without clipboard support can recover when legacy copying is denied", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
    document.execCommand = () => {
      throw new Error("Copy denied");
    };
  });
  await mount(
    page,
    '<article data-post-content><figure class="highlight"><pre>Try this</pre></figure></article>'
  );
  const copy = page.getByRole("button", { name: "Copy" });
  await copy.click();
  await expect(copy).toBeEnabled();
  await expect(page.locator("textarea")).toHaveCount(0);
});

test("optional navigation controls can disappear between opening and closing", async ({ page }) => {
  await mount(
    page,
    '<button data-mobile-nav-toggle>Menu</button><nav id="mobile-demo"></nav><nav><ul><li><a>Disabled</a><span class="nav-underline"></span></li></ul></nav>'
  );
  await page.keyboard.press("Control+k");
  await page.keyboard.press("/");
  const menu = page.getByText("Menu");
  await menu.click();
  await page.locator("#mobile-demo").evaluate((el) => el.remove());
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
});

test("an existing comments embed is preserved when revisiting a post", async ({ page }) => {
  await page.addInitScript(() => {
    window.disqusShortname = "portfolio";
  });
  await mount(
    page,
    '<div id="disqus_thread" data-version3-comments-loaded="true">Earlier comments</div>'
  );
  await expect(page.getByText("Earlier comments")).toBeVisible();
  await expect(page.locator('script[src$="/embed.js"]')).toHaveCount(0);
});

test("overlay handles a failed search and successful retry with optional links omitted", async ({
  page,
}) => {
  await page.route("**/search.json", (route) => route.abort());
  await mount(
    page,
    `<button data-search-open>Search</button><div data-search-overlay hidden><input data-search-input>
    <ul data-search-results></ul><p data-search-state></p></div>`
  );
  await page.getByText("Search").click();
  const state = page.locator("[data-search-state]");
  await expect(state).toContainText("unavailable");
  const input = page.locator("input");
  await input.fill("");
  await input.dispatchEvent("input");
  await expect(state).toContainText("Type to search");
  await input.fill("find");
  await expect(page.locator("[data-search-results]")).toBeEmpty();
  await expect.poll(() => state.innerText()).toContain("unavailable");
  await input.press("Escape");
  await page.route("**/search.json", (route) =>
    route.fulfill({ json: [{ title: "Find", url: "#result" }] })
  );
  await page.keyboard.press("Control+k");
  const option = page.getByRole("option");
  await expect(option).toBeVisible();
  await option.evaluate((el) => el.remove());
  await input.press("ArrowUp");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/component\/$/);
});

test("reading progress and back-to-top handle a collapsed preview frame", async ({ page }) => {
  await page.route("**/collapsed/", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `
    <!doctype html><style>* {margin:0;padding:0;border:0} body {height:0;overflow:hidden}</style>
    <article class="post-article" data-post-content></article><div data-post-progress></div>
    <button hidden id="scroll-top"></button><script src="/assets/js/version-3.js"></script>`,
    })
  );
  await mount(page, '<iframe height="0" src="/collapsed/"></iframe>');
  const frame = page.frameLocator("iframe");
  await expect(frame.locator("#scroll-top")).toBeHidden();
  await expect(frame.locator("[data-post-progress]")).toHaveAttribute("style", /width: 100%/);
});

test("comments can initialize from a document fragment without a head element", async ({
  page,
}) => {
  await page.route("**/embed.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'document.querySelector("#disqus_thread").textContent = "Comments ready";',
    })
  );
  await page.addInitScript(() => {
    window.disqusShortname = "portfolio";
  });
  await page.route("**/comments/", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: '<main id="disqus_thread"></main><script>document.head.remove()</script><script src="/assets/js/version-3.js"></script>',
    })
  );
  await page.goto("/comments/");
  await expect(page.locator("#disqus_thread")).toHaveText("Comments ready");
});
