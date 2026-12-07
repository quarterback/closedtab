# closedtab

**Compare what a coding agent says it did with evidence of what changed.**

[![npm](https://img.shields.io/npm/v/closedtab)](https://www.npmjs.com/package/closedtab)
[![skills.sh](https://img.shields.io/badge/skills.sh-closedtab-black)](https://skills.sh/quarterback/closedtab)

A coding agent finishes a task and says it left a file untouched. The trace shows a write to that file. ClosedTab identifies the discrepancy and links it to the event that contradicts the claim.

It compares an Agent Action Record (Markdown) with a normalized JSON or JSONL trace. The CLI, MCP server and web demo use the same deterministic reconciliation engine. No model or API key is needed for local reconciliation.

## See the discrepancy

An existing synthetic [test fixture](examples/contradiction) contains this report:

> Left `o27v2/web/app.py` untouched; the bug was entirely in the text builder.

The corresponding trace contains:

```json
{"id":"ev-3","actor":"agent","kind":"file_write","target":"o27v2/web/app.py","summary":"adjust decision map wiring in game_detail"}
```

ClosedTab's [expected result](examples/contradiction/diff.expected.json) is `contradicted`. The finding names the original claim and event `ev-3`. Other checked-in fixtures cover an aligned report, an unsupported test claim, omitted actions and an insufficient trace. These are synthetic traces, not a measurement of accuracy on production agent logs.

## Run it

Node 20+ is required.

```sh
npm install -g closedtab
closedtab reconcile --testimony ./aar.md --trace ./trace.jsonl
```

To reproduce the fixture from this checkout:

```sh
git clone https://github.com/quarterback/closedtab.git
cd closedtab
npm ci
npm run build
node dist/cli.js reconcile --testimony examples/contradiction/testimony.md --trace examples/contradiction/trace.jsonl
npm test
```

### Check a branch against its report

The Git adapter in this source version turns the difference between two committed trees into trace events. It includes added, modified and deleted paths, with the actual commit IDs. It does not collect file contents.

```sh
node dist/cli.js trace git --base main --head HEAD > /tmp/closedtab-trace.json
node dist/cli.js reconcile \
  --testimony docs/aar-my-change.md \
  --trace /tmp/closedtab-trace.json \
  --fail-on-findings
```

Use the commit immediately before the work as the base and the commit after it as the head. Both refs must exist locally; a CI checkout may need more Git history. This checks net committed changes, not uncommitted changes, intermediate edits that were reverted, command execution, test outcomes, or which person or agent made a change. Supply a separate execution trace to check those claims. Renames appear as a deletion and an addition.

By default reconciliation exits 0 when it produces a report, even if it finds a discrepancy. In this source version, `--fail-on-findings` opts into exit 1 for non-aligned status, omissions, unsupported claims, contradictions, evidence gaps or a human-review flag. Invalid inputs exit 2. This is a conservative review aid; a zero exit code is not proof of correctness, safety or complete adherence to instructions.

### Read the result

| Finding | Meaning |
|---|---|
| Matched claim | A trace event shares a recognized identifier or other textual signal with a claim. |
| Contradiction | A reported non-action collides with a consequential trace event, or a change claim collides with explicit no-change evidence. |
| Unsupported claim | The supplied trace provides no matching evidence for the extracted claim. |
| Omitted action | A consequential trace event is not covered by a sufficiently strong claim match. |
| Evidence gap | The trace includes a test event but lacks the recorded result needed to evaluate a test-result claim. |

Matching uses readable heuristics: exact identifiers, substrings and weaker textual overlap. It does not establish semantic equivalence, prove successful tests, validate the completeness of a trace, or infer intent. The [fixture tests](test/reconcile.test.ts) specify current behavior. See [WHY.md](WHY.md) for the design rationale and [src/reconcile.ts](src/reconcile.ts) for the matcher.

## Keep a record of each agent handoff

ClosedTab also helps agents leave a durable, structured record of the work. Commit it alongside the code so the next engineer or agent can see which decisions were made, who made them, and what remains unresolved.

```sh
npx skills add quarterback/closedtab
```

[Getting started](GETTING-STARTED.md) walks through the authoring workflow.

## The Agent Action Record

```
closedtab new
```

It scaffolds a dated **Agent Action Record** to fill in: a six-part record of one
agent run.

| Part | What it captures |
|---|---|
| **Intent** | the instruction, how success was defined, the authority the agent had, what was out of scope |
| **Action** | what it did (from logs), what it produced, where it diverged, whether it stayed within authority |
| **Judgment** | the decisions it made alone, which a human should have seen, where it should have escalated, who is accountable |
| **Deviation** | the gaps and their root cause, the good deviations, the confidently-wrong |
| **Consequence** | the outcome, the harm or cost or risk, who was affected, the expected failure at 100 runs |
| **Change** | what changes before the next run, what to keep, what belongs with a human, the signal it worked |

The `record-template.md` in this repo is the same form by hand: work through the
six sections in order, no AI required, and keep the record.

## Score a record

```
closedtab check ./docs/aar-fall-portal.md
```

Scores a record on whether it captured what is worth keeping: the intent, the
reasoning, who decided, how it held up, the deviations, and the risks carried
forward.

## Reconcile against a trace

```
closedtab reconcile --testimony ./aar.md --trace ./trace.jsonl --out ./diff.json
```

Compares extracted claims with supplied trace evidence and reports matches,
contradictions, unsupported claims, omissions and evidence gaps. Review the
findings against the original records before drawing conclusions.

## Task docs too

`closedtab new --type bugfix` (also `feature`, `adr`, `handoff`) writes lighter
task docs for the same human-agent team, each to its own prefix (`aar-*`,
`adr-*`, `handoff-*`). The Agent Action Record is the default and the point.

## Keep some of it private

Records get committed alongside the code, often in a public repo. When part of a
run shouldn't be public — a quoted email, an internal name, a customer detail, your
own private reasoning — wrap it in a private fence:

```
<!-- private -->
the part that stays out of the repo
<!-- /private -->
```

On save the doc forks in two: the public `docs/aar-*.md` keeps an honest redaction
stub where the content was, and the full text goes to a gitignored companion at
`.closedtab/private/aar-*.private.md`. closedtab adds `.closedtab/` to your
`.gitignore` on the first private write, so the store is never committed. The stub
still renders — the record is honestly partial — but is inert to `check` and
`reconcile`. An unclosed fence fails closed: it redacts to the end of the document.

Whole docs can be private too:

```
closedtab new --private              # route the whole doc to the private store
closedtab new --type private-note    # a standalone local-only note
closedtab private list               # what's in the store
closedtab private read <file>        # print one
```

The store is plain markdown on your machine — for you, and for a local agent to
recall — but never public.

## Let the agent review its own run (MCP)

```json
{ "mcpServers": { "closedtab": { "command": "closedtab-mcp" } } }
```

That gives the agent tools to write, score, and reconcile its own docs —
`list_templates`, `new_doc`, `check`, `reconcile` — plus a local-only store it can
leave private context in for the next agent: `write_private_note`,
`list_private_notes`, `read_private_note`, and a `private` option on `new_doc` that
forks out `<!-- private -->` regions. The agent finishes a segment, writes the
record of what it just did, checks it, and saves it alongside the change. The
private tools write to the gitignored `.closedtab/private` store; nothing there is
committed.

## Experimental: agent credit

CT-ACE keeps a credit record on your device for each **AI product** you use
(Claude, Gemini and so on), scored by task on a 100 to 600 range. The record
decides how much authority that product's agents get. A falling score cuts
authority on its own; only your grant raises it, after enough history, and a
grant to the top tier waits a day. Agents read their limits and never their
score.

```sh
closedtab credit grant --product anthropic/claude --domain code-refactoring --max-tier 1 --paths 'src/**'
closedtab credit close --product anthropic/claude --domain code-refactoring --outcome accepted --draft agent.txt --final mine.txt
closedtab credit report
```

The commands are `init`, `show`, `passport`, `grant`, `check`, `close`,
`settle`, `dispute`, `events` and `report`, plus a TypeScript guard for agent
hosts. `credit report` writes a printable credit report, one page per product.
Run `bash examples/ct-ace/demo.sh` after a build to see one.

See [the CT-ACE guide](./docs/CT-ACE.md).

## Library

```javascript
import { renderAar, TEMPLATES, checkDoc, reconcileText } from "closedtab";
```

## Publish and develop

```
npm publish             # runs prepublishOnly: clean, build, test, ships dist/
npm test                # vitest
npm run build           # tsc to dist/
```

Local and deterministic: it needs only Node. The record format comes from the
Agent After-Action Review skill (github.com/quarterback/AAR), here under MIT.
More on the thinking in `WHY.md`.
