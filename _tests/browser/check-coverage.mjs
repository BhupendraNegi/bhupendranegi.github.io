import { readFile, readdir } from "node:fs/promises";

const report = JSON.parse(
  await readFile(new URL("../.output/report/coverage/coverage-report.json", import.meta.url))
);
const scripts = new URL("../../assets/js/", import.meta.url);
const expected = (await readdir(scripts, { recursive: true }))
  .filter((path) => path.endsWith(".js"))
  .map((path) => "assets/js/" + path)
  .sort();
const reported = report.files.map((file) => file.sourcePath).sort();
if (!expected.length || JSON.stringify(expected) !== JSON.stringify(reported)) {
  throw new Error("Coverage must include each site script exactly once: " + reported.join(", "));
}
for (const file of report.files) {
  for (const metric of ["lines", "functions", "branches", "statements", "bytes"]) {
    const { covered, total } = file.summary[metric];
    if (covered !== total) {
      console.error(`${file.sourcePath}: ${total - covered} uncovered ${metric}`);
      process.exitCode = 1;
    }
  }
}
