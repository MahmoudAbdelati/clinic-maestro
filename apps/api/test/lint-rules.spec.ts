import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findRepoRoot } from "../src/config/load-root-env.js";

// Security rule "Prisma only, no SQL string building" has a test: run the REAL
// lint config on a file of banned code and check that every banned line fails.
const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = findRepoRoot(here);
const fixture = join(here, "lint-fixtures", "unsafe-raw-sql.ts");

// The lines marked "// BANNED" in the fixture (1-based line numbers).
function bannedLines(): number[] {
  return readFileSync(fixture, "utf8")
    .split("\n")
    .flatMap((text, index) => (text.includes("// BANNED") ? [index + 1] : []));
}

interface OxlintReport {
  diagnostics: { code: string; labels: { span: { line: number } }[] }[];
}

function isOxlintReport(value: unknown): value is OxlintReport {
  return (
    typeof value === "object" &&
    value !== null &&
    "diagnostics" in value &&
    Array.isArray(value.diagnostics)
  );
}

describe("lint bans unsafe raw SQL", () => {
  it("fails on every banned line: $queryRawUnsafe, $executeRawUnsafe, .raw under any name", () => {
    if (repoRoot === undefined) throw new Error("repo root not found");
    const oxlint = join(repoRoot, "node_modules", "oxlint", "bin", "oxlint");
    const run = spawnSync(
      process.execPath,
      [oxlint, "-c", join(repoRoot, ".oxlintrc.json"), "-f", "json", fixture],
      { cwd: repoRoot, encoding: "utf8" },
    );

    const report: unknown = JSON.parse(run.stdout);
    if (!isOxlintReport(report)) throw new Error(`unexpected oxlint output: ${run.stdout}`);
    const flaggedLines = report.diagnostics
      .filter((d) => d.code === "eslint(no-restricted-properties)")
      .flatMap((d) => d.labels.map((label) => label.span.line));

    expect(bannedLines()).toHaveLength(3); // the fixture itself is intact
    expect(flaggedLines.toSorted((a, b) => a - b)).toEqual(bannedLines());
    expect(run.status).not.toBe(0); // and lint as a whole fails
  });
});
