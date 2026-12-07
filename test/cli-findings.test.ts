import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
function cli(...args: string[]) {
  return spawnSync(process.execPath, ["--import", "tsx", join(root, "src/cli.ts"), ...args], {
    cwd: root, encoding: "utf8",
  });
}
function fixture(name: string, ...args: string[]) {
  return cli("reconcile", "--testimony", "examples/" + name + "/testimony.md",
    "--trace", "examples/" + name + "/trace.jsonl", ...args);
}

describe("CLI findings exit code", () => {
  it("keeps existing successful report generation at exit 0", () => {
    const result = fixture("contradiction");
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout).status).toBe("contradicted");
  });
  it("opts into exit 1 for review findings and still emits the JSON", () => {
    for (const name of ["contradiction", "unsupported", "omission", "insufficient"]) {
      const result = fixture(name, "--fail-on-findings");
      expect(result.status, result.stderr).toBe(1);
      expect(JSON.parse(result.stdout).status).not.toBe("aligned");
    }
  }, 20000);
  it("exits 0 for an aligned fixture and 2 for invalid input", () => {
    const aligned = fixture("basic", "--fail-on-findings");
    expect(aligned.status, aligned.stderr).toBe(0);
    expect(cli("reconcile", "--fail-on-findings").status).toBe(2);
    expect(cli("trace", "git").status).toBe(2);
  });
});
