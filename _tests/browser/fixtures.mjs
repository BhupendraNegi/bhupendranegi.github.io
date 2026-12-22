import { test as base, expect } from "@playwright/test";
import { addCoverageReport } from "monocart-reporter";

export const test = base.extend({
  // Chromium discards execution counters when a document is replaced.
  saveBeforeNavigation: async ({ page }, use, testInfo) => {
    await use(async () => {
      await addCoverageReport(await page.coverage.stopJSCoverage(), testInfo);
      await page.coverage.startJSCoverage({ resetOnNavigation: false });
    });
  },
  page: async ({ page, context, baseURL }, use, testInfo) => {
    // Exercise the site even when fonts, analytics, and CDN scripts are offline.
    await context.route("**/*", (route) =>
      new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort()
    );
    await page.coverage.startJSCoverage({ resetOnNavigation: false });
    await use(page);
    await addCoverageReport(await page.coverage.stopJSCoverage(), testInfo);
  },
});

export { expect };
