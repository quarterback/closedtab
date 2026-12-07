import { execFileSync } from "node:child_process";
import type { TraceEvent } from "./types.js";

function git(args: string[], cwd: string): string {
  return execFileSync("git", args, {
    cwd, encoding: "utf8", maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/**
 * Convert the net tree difference between two commits into canonical evidence.
 * This is a snapshot, not an agent execution log. No working tree data, file
 * contents, command history, or inferred actor identity is collected.
 */
export function gitTrace(base: string, head = "HEAD", cwd = process.cwd()): TraceEvent[] {
  if (!base.trim() || !head.trim()) throw new Error("base and head must be commit refs");
  const resolve = (ref: string) =>
    git(["rev-parse", "--verify", "--end-of-options", ref + "^{commit}"], cwd).trim();
  const before = resolve(base);
  const after = resolve(head);
  // No renames: a rename is explicit deletion + addition. NUL delimiters keep
  // spaces, tabs, and newlines in file names intact.
  const raw = git(["diff", "--no-ext-diff", "--no-textconv", "--no-renames",
    "--name-status", "-z", before, after, "--"], cwd);
  if (!raw) return [];
  const fields = raw.split("\0");
  if (fields.pop() !== "" || fields.length % 2 !== 0) {
    throw new Error("unexpected git name-status output");
  }
  const events: TraceEvent[] = [];
  for (let i = 0; i < fields.length; i += 2) {
    const status = fields[i];
    const target = fields[i + 1];
    if (!target || !/^[ADMTUXB]$/.test(status)) throw new Error("unexpected git diff entry");
    events.push({
      id: "git-" + String(events.length + 1).padStart(4, "0"),
      run_id: "git:" + before + ".." + after,
      actor: "system",
      kind: "git_diff",
      target,
      summary: "Git tree difference: " + status + " " + target,
      metadata: { source: "git-commit-diff", base: before, head: after, status, changed: true },
    });
  }
  return events;
}
