import { defineConfig } from "@playwright/test";

const origin = "http://127.0.0.1:4173";
export default defineConfig({
  testDir: ".",
  outputDir: "../.output/results",
  reporter: [
    ["list"],
    [
      "monocart-reporter",
      {
        name: "Portfolio browser tests",
        outputFile: "_tests/.output/report/index.html",
        coverage: {
          entryFilter: (entry) => entry.url.startsWith(origin + "/assets/js/"),
          sourcePath: (path) => path.replace(/^127\.0\.0\.1-4173\//, ""),
          all: { dir: "assets/js", filter: "**/*.js" },
          reports: ["v8", "v8-json", "console-details"],
        },
      },
    ],
  ],
  use: { baseURL: origin, reducedMotion: "reduce", trace: "retain-on-failure" },
  webServer: {
    cwd: process.cwd(),
    command:
      "bundle exec jekyll build --destination _tests/.output/site && python3 -m http.server 4173 --bind 127.0.0.1 --directory _tests/.output/site",
    url: origin,
    reuseExistingServer: false,
  },
});
