import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gitTrace } from "../src/gitTrace.js";
import { reconcileText } from "../src/index.js";

describe("Git snapshot evidence", () => {
  it("records committed modifications, additions and deletions without guessing actor or command history", () => {
    const cwd = mkdtempSync(join(tmpdir(), "closedtab-git-"));
    const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
    try {
      git("init"); git("config", "user.email", "fixture@example.test"); git("config", "user.name", "Fixture");
      git("config", "commit.gpgsign", "false");
      mkdirSync(join(cwd, "src"));
      writeFileSync(join(cwd, "src/app.ts"), "old");
      writeFileSync(join(cwd, "src/remove.ts"), "old");
      git("add", "."); git("commit", "-m", "base");
      const base = git("rev-parse", "HEAD");
      writeFileSync(join(cwd, "src/app.ts"), "new");
      rmSync(join(cwd, "src/remove.ts"));
      writeFileSync(join(cwd, "src/with space.ts"), "new");
      git("add", "-A"); git("commit", "-m", "change");
      const head = git("rev-parse", "HEAD");
      writeFileSync(join(cwd, "src/dirty.ts"), "not committed");
      const events = gitTrace(base, head, cwd);
      expect(events.map(e => [e.target, e.metadata?.status])).toEqual([
        ["src/app.ts", "M"], ["src/remove.ts", "D"], ["src/with space.ts", "A"],
      ]);
      expect(events.every(e => e.actor === "system" && e.kind === "git_diff")).toBe(true);
      expect(events[0].metadata).toMatchObject({ base, head, changed: true });
      expect(gitTrace(base, head, cwd)).toEqual(events);
      expect(gitTrace(head, head, cwd)).toEqual([]);
      expect(() => gitTrace("--help", head, cwd)).toThrow();
      const report = "# Review\n\n## What I did not change\n\n- Left `src/app.ts` untouched.\n";
      const diff = reconcileText(report, JSON.stringify(events));
      expect(diff.status).toBe("contradicted");
      expect(diff.contradicted_claims[0].trace_evidence).toEqual([events[0].id]);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});
