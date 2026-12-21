# OpenWork session tooling, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In OpenWork, agents use the built-in browser's page tools correctly, decision 5's per-project CodeGraph switch works, a project's `claude-stack` choices hide the skills of its off plugins, and `~/opencode.jsonc` uses the v2 key names (reversed on 2026-12-12, see Task 5).

**Architecture:** One global rule (Task 1). One change to the hooks adapter so a hook's environment includes Claude Code's `env` settings (Task 2). A probe in a real OpenWork workspace that settles two engine behaviours (Task 3), which decides the shape of the per-project file `openwork-sync` writes (Task 4) and whether the key rename goes ahead (Task 5).

**Tech Stack:** bash 3.2 and jq (`bin/openwork-sync`, `bin/lib/test-openwork-sync`), Node ESM (`agents/openwork-claude-hooks.js`), OpenWork 0.18.78 with engine `opencode2` v2.4.3.

**Spec:** [`docs/superpowers/specs/completed/2026-12-09-openwork-session-tooling.md`](../../specs/completed/2026-12-09-openwork-session-tooling.md). Finding numbers below are its numbers. Read its "Owner decisions this builds on" first: decision 5 (2026-11-16) is why Task 2 exists, and decision 2 (2026-11-15) still rules out silencing the hook globally.

## Outcome

Finished 2026-12-21. Every live check passed on the installed copy at `8e0d8f6` with OpenWork 0.18.81 (engine v2.4.6), read from the engine's session database and log, not from the chats' own accounts.

| Task | Live result |
| --- | --- |
| 1 | "Read the page in my browser tab" led to `browser_tabs`, then `browser_observe`, in one turn, with no catalog search. |
| 2 | `washplant` (switch set): no `CodeGraph` message, for a prompt that makes the hook print 4,052 characters without the switch. `~/dev/ai-kb` (no switch): a `CodeGraph` message. `ai-kb` stood in for `oh-my-cpa` because it git-ignores `.opencode/`; it was added as a workspace for the check and removed after. |
| 4 | In `washplant`, `azure-cost` was refused (`permission.rejected`) and `systematic-debugging` loaded. None of the 111 denied skills is in the skill list the engine stored for that chat (the chat said `azure-cost` was listed, which the stored list contradicts). |
| 5 | Settings opened with no config error. The engine parsed all 47 agents with a `system`. The Hindsight plugin injected its pages (the chat also said it had the tools), and `rtk` logged the chat's `git status` as rewritten. 16 of the 18 servers connected; `coderabbit` and `itsaplan` loaded but answered 401, so they need a sign-in, not a config change. |

## Order and dependencies

| Task | Finding | Depends on | Files |
| --- | --- | --- | --- |
| 1. Browser rule | 1, 2 | none | `tilde/.claude/rules/browsers.md`, `tilde/.claude/rules/index.md` |
| 2. Hooks get Claude Code's `env` | 3 | none | `agents/openwork-claude-hooks.js`, `bin/lib/test-openwork-sync`, `setup/README.md` |
| 3. Probe the engine (gate) | 4, 5 | none | the spec only (a "Task 3 result" section) |
| 4. Per-project skill denies | 4 | Task 3 | `bin/openwork-sync`, `bin/lib/test-openwork-sync`, `setup/README.md` |
| 5. v2 key names (reversed) | 5 | Task 3 (and Task 4 if both touch the summary line) | `bin/openwork-sync`, `bin/lib/test-openwork-sync` |

Tasks 1, 2 and 3 are independent. Tasks 4 and 5 both edit `bin/openwork-sync` and its test, so run them one after the other.

## Global Constraints

- The gate is `pnpm check`. Every task ends with it passing. Edit and commit in separate Bash calls.
- One commit per task on `main`, subject short, imperative, sentence case, no conventional-commit prefix. `CLAUDE.md`'s standing approval covers commit and push.
- A behaviour change carries its doc edit in the same commit ("Docs mirror behavior"): the `openwork-sync` bullet in `setup/README.md:164`.
- No new test file. Cases join `bin/lib/test-openwork-sync`, which runs everything against a temp `HOME`.
- Never run on this Mac while implementing: `sysup`, `./setup.sh`, `rotm update`, `claude -p`. Task 3's probe is the one step that touches the live OpenWork, and it writes only git-ignored files in this repo's workspace.
- A clone edit is live on this Mac only after promotion to `stable` and `rotm update` (`CLAUDE.md`, Overview). Each task's live check runs after that, by the owner or the session that promotes.
- Caps (`bin/lib/test-conventions:241-243`): each `tilde/.claude/rules/*.md` at most 6,000 bytes, no instruction line over 1,000 bytes.
- Line numbers are those of `main` at `5d8eda2`.

## Review Focus

1. **A malformed or missing settings file.** A project's `.claude/settings.local.json` that is not JSON, or has a non-object `env`, must not stop any hook from running: that file contributes nothing and the others still apply. Pinned in Task 2's test.
2. **A settings `env` that sets `PATH` or `CLAUDE_PROJECT_DIR`.** The adapter's own values must win, because hooks need its `PATH` to find their tools. This is not a security boundary: a project's `env` can still steer a hook through `BASH_ENV`, `NODE_OPTIONS` and the like, as it can in Claude Code. The boundary is the spec's trust argument (a workspace's `.opencode/` plugins already run). Pinned in Task 2's test.
3. **A workspace whose `.opencode/` is tracked by git.** `openwork-sync` must never write a file a commit could publish (the repos are public). It skips the workspace and says so. Pinned in Task 4's test.
4. **A plugin turned back on, or a workspace removed from OpenWork.** The deny rules must go away: the file `openwork-sync` wrote is rewritten without them, or deleted when nothing is off. A workspace path that no longer exists is skipped without an error. Pinned in Task 4's test.
5. **A skill ID shipped by both an off plugin and an on plugin.** Denying it would hide the on plugin's skill. Such IDs are not denied. Pinned in Task 4's test.

---

### Task 1: Browser rule

**Done 2026-12-09** (`a059021`). The rule text changed in `85d4623`: in the implementing session the page tools were present from the first turn, so the rule says to check the tool list and end the turn only when they are missing. Step 5's pass condition becomes: the page tools are used directly when present, and there is no catalog search for another browser.

**Files:**
- Create: `tilde/.claude/rules/browsers.md`
- Modify: `tilde/.claude/rules/index.md` (one bullet after "Browser checks")

**Interfaces:** none. `openwork-sync` adds every unscoped `~/.claude/rules/*.md` to `instructions`, so the rule reaches OpenWork on the next sync after promotion.

- [ ] **Step 1: Write `tilde/.claude/rules/browsers.md` with this exact text**

```markdown
# Which browser

- **The person's tab, a signed-in page or the live site, in OpenWork:** the built-in browser. `browser_tabs` or `browser_open` adds `browser_observe`, `browser_act`, `browser_extract` and `browser_handoff` on the next turn, not this one. List or open the tab, end the turn with a plain reply (a question-tool answer arrives inside the same turn), then use them. Outside OpenWork these tools don't exist.
- **Layout, performance, accessibility or phone widths:** chrome-devtools (`chrome-devtools.md`).
- **Scraping or a bot-protected page:** Scrapling. Its `browser_*` tools drive its own signed-out browser, never the person's tab.
- **agent-browser or browser-use:** only when the person names one. browser-use drives their regular Chrome.
```

- [ ] **Step 2: Add the index bullet**

`- **Which browser**: \`browsers.md\`: the OpenWork built-in browser for the person's tab (page tools arrive the turn after listing or opening it), chrome-devtools for audits, Scrapling for scraping.`

- [ ] **Step 3: Run `bash bin/lib/test-conventions`**

Expected: `conventions: all checks passed`.

- [ ] **Step 4: Run `pnpm check`, then commit**

`git add tilde/.claude/rules/browsers.md tilde/.claude/rules/index.md && git commit -m "Say which browser to use and when OpenWork's page tools arrive"`

- [ ] **Step 5 (live, after promotion and `openwork-sync`):** `jq '.instructions' <(sed 1d ~/opencode.jsonc)` lists `~/.claude/rules/browsers.md`. In a new OpenWork chat with a tab open, the prompt "Read the page in my browser tab" leads to `browser_tabs`, a plain reply, and `browser_observe` on the next message. Pass: no catalog search for another browser.

### Task 2: Hooks get Claude Code's `env`

**Done 2026-12-09** (`65ad678`). After review, an empty `CLAUDE_CONFIG_DIR` falls back to `~/.claude`, and `null` and object values are skipped. Step 7 (live) passed on 2026-12-21.

**Files:**
- Modify: `agents/openwork-claude-hooks.js:14-56`
- Test: `bin/lib/test-openwork-sync` (the adapter block, around lines 174-200)
- Modify: `setup/README.md:164`

**Interfaces:**
- Produces: `settingsEnv(dir: string): Record<string, string>` in the adapter. It reads, in this order, `${CLAUDE_CONFIG_DIR ?? ~/.claude}/settings.json`, `${dir}/.claude/settings.json` and `${dir}/.claude/settings.local.json`. It merges each file's `env` object, later files winning (Claude Code's precedence: local over project over user), and turns each value into a string with `String(v)`. A file that is missing, unreadable, not JSON, or has a non-object `env` adds nothing.
- `run(hook, payload, cwd)` builds the child environment as `{...process.env, ...settingsEnv(cwd), PATH: config.path, CLAUDE_PROJECT_DIR: cwd, CLAUDE_PLUGIN_ROOT?}`, so the adapter's keys win. It calls `settingsEnv` on every run, so a settings change applies to the next prompt without a restart, as decision 5 observed in Claude Code.

- [ ] **Step 1: Write the failing test** in the adapter block of `bin/lib/test-openwork-sync`

Give the stand-in project `$ad` a `.claude/settings.json` with `{"env": {"OW_T": "project", "OW_U": "project", "PATH": "/nope", "CLAUDE_PROJECT_DIR": "/nope"}}` and a `.claude/settings.local.json` with `{"env": {"OW_T": "local", "OW_N": 1}}`. Point `CLAUDE_CONFIG_DIR` (exported to the `node` call) at a folder whose `settings.json` is `{"env": {"OW_U": "user", "OW_V": "user"}}`. Add a `UserPromptSubmit` hook `printf '%s|%s|%s|%s|%s' "$OW_T" "$OW_U" "$OW_V" "$OW_N" "$CLAUDE_PROJECT_DIR"`. Assert the injected context is `local|project|user|1|$ad`, and that the existing `printf` hooks still ran (so `PATH` stayed the adapter's). Then overwrite `settings.local.json` with `not json`, prompt again, and assert `project|project|user||$ad`. Keep the existing assertions, adjusting the exact `injected` array they compare.

- [ ] **Step 2: Run `bash bin/lib/test-openwork-sync`**

Expected: FAIL naming the new assertion (the adapter passes no settings `env`).

- [ ] **Step 3: Implement `settingsEnv` and use it in `run`** in `agents/openwork-claude-hooks.js`, with `readFileSync`, `join` and `os.homedir()`. Update the header comment's list (lines 6-13) with one line: a hook's environment includes Claude Code's `env` settings, user, project and local.

- [ ] **Step 4: Run `bash bin/lib/test-openwork-sync`**

Expected: it passes and prints its success line.

- [ ] **Step 5: Edit `setup/README.md:164`**: one clause saying the adapter gives hooks the `env` of Claude Code's user, project and local settings, so a project's `CODEGRAPH_NO_PROMPT_HOOK=1` applies in OpenWork too.

- [ ] **Step 6: Run `pnpm check`, then commit**

`git commit -m "Give OpenWork's hooks the env of Claude Code's settings"`

- [ ] **Step 7 (live, after promotion and `openwork-sync`):** start a new OpenWork chat in the `washplant` workspace, which sets the switch in `.claude/settings.local.json`, with a prompt naming two files of that repo. Read it with `session.read` (`detail: full`). Pass: no synthetic message whose description is `CodeGraph`. Then the same in a workspace that has a `.codegraph/` and sets no switch (`~/dev/oh-my-cpa` on 2026-12-20; `assay` has set it since 2026-12-10). Pass: a `CodeGraph` synthetic message is present. Archive both chats.

### Task 3: Probe the engine (gate for Tasks 4 and 5)

**Done 2026-12-09:** (a) appended, (b) loads. See the spec's "Task 3 result". Task 4 uses the append form; Task 5 goes ahead. Steps 1-2 used `GET /api/...` with `location[directory]` over HTTP, as recorded there.

**Files:** the spec, a new "Task 3 result" section. Probe files are git-ignored (`.gitignore:53` ignores `.opencode/`) and deleted at the end.

**Interfaces:**
- Produces two recorded facts that Tasks 4 and 5 read: **(a)** whether a project's `.opencode/opencode.jsonc` `permissions` list is *appended* to `~/opencode.jsonc`'s or *replaces* it; **(b)** whether the running engine loads MCP servers from `mcp.servers.<name>` and plugins from `plugins`.

The standalone scratch probe could not settle either: a standalone engine in a scratch home listed no skills or MCP servers in any shape (spec, finding 4). So this probe uses the running OpenWork service and a real workspace.

- [ ] **Step 1: Find the running service's directory parameter.** `/Applications/OpenWork.app/Contents/Resources/sidecars/opencode2 api GET /openapi.json` and read the parameters of `GET /api/skill` and `GET /api/mcp` (the directory query parameter or header). Record the exact form.

- [ ] **Step 2: Baseline.** For the `dotfiles` workspace path, call `opencode2 api GET /api/skill` and `GET /api/mcp` with that directory, and save the skill IDs and server names. Expected: `azure-cost` is listed, and the 19 servers.

- [ ] **Step 3: Write `/Users/jason/dev/dotfiles/.opencode/opencode.jsonc`:**

```json
{"permissions": [{"action": "skill", "resource": "azure-cost", "effect": "deny"}],
 "mcp": {"servers": {"probe-newshape": {"type": "local", "command": ["codegraph", "serve", "--mcp"]}}},
 "plugins": []}
```

Run `opencode2 reload` (or restart OpenWork if `reload` does not affect the service), then repeat Step 2.

- [ ] **Step 4: Read the results.**
  - (b) MCP: `probe-newshape` is listed → the `mcp.servers` shape loads. The 19 flat-shape servers from `~/opencode.jsonc` still listed → the two shapes merge.
  - (b) plugins: an empty project `plugins` list does not remove the global `plugin` entries: in a new chat in the `dotfiles` workspace, the Hindsight tools (`hindsight_search_pages`) are still present. If they vanish, record that `plugins` replaces and does not merge.
  - (a) permissions: in a new chat in the `dotfiles` workspace, ask it to load the skill `azure-cost`. Expected: refused (the project deny applies). Then write `PROBE=1` to `.opencode/probe/.env` (git-ignored) and ask the chat to read that file with the read tool. `~/opencode.jsonc` denies `read` on `**/.env` (check with `jq` first), so a refusal means the lists are **appended**; a successful read means the project list **replaced** the global one. A dummy file keeps real secrets out of the transcript. Do not use a `shell` deny rule for this test.

- [ ] **Step 5: Clean up.** Delete `.opencode/opencode.jsonc` and `.opencode/probe/` (the rest of `.opencode/` is OpenWork's own), run `opencode2 reload`, archive the probe chats, and repeat Step 2 to confirm the baseline is back.

- [ ] **Step 6: Record and commit.** Add "Task 3 result" to the spec: (a) appended or replaced, (b) loads or not, with the commands and outputs. `git commit -m "Record how OpenWork's engine merges project config"`. If (a) is "replaced", Task 4 uses its replace variant. If (b) fails for `mcp.servers` or `plugins`, Task 5 is cancelled: mark it so in this plan and stop there.

### Task 4: Per-project skill denies

**Done 2026-12-09.** Two changes from the steps below: only skills that `openwork-sync` put in the shared folder (its marker) are denied, so a user skill of the same name (`reflect` in the test) stays visible; and the file holds only the project's denies (Task 3: appended). Review Focus 4 is met for a plugin turned back on, not for a workspace removed from OpenWork, whose git-ignored file stays until the workspace is added back and synced. After review: an unreadable project settings file keeps the last list (with a warning), and a `.opencode/` that stops being ignored loses the file this script wrote there. A skill that an off and an on plugin both ship stays visible as whichever copy the shared folder holds. All four workspaces on this Mac git-ignore `.opencode/` and hold no foreign `opencode.jsonc`.

**Files:**
- Modify: `bin/openwork-sync` (a new section after the `~/opencode.jsonc` write, before the summary at line 339; header comment line 3)
- Test: `bin/lib/test-openwork-sync`
- Modify: `setup/README.md:164`

**Interfaces:**
- Consumes: Task 3 (a).
- Reads: the workspace list `jq -r '.workspaces[].path' "${OPENWORK_SERVER_JSON:-$HOME/.config/openwork/server.json}"`, the variable existing for the test. For each path, the `enabledPlugins` entries set to `false` in `<path>/.claude/settings.json` and `<path>/.claude/settings.local.json`, local winning, as `claude-stack` writes them.
- Produces: `<path>/.opencode/opencode.jsonc`, first line `// Written by openwork-sync from this project's .claude settings; edits are overwritten.`, then `{"$schema": "https://opencode.ai/config.json", "permissions": RULES}`. RULES is one `{"action": "skill", "resource": ID, "effect": "deny"}` per skill ID, sorted, where the IDs are the folder names under `<installPath>/skills/` of each plugin off in that project (user-scope `installPath` from the registry, as line 117's loop finds it), minus any ID that a plugin still on in that project also ships. If Task 3 found "replaced", RULES is the global `$perms` followed by those denies.
- Behaviour:
  - Skip a path that does not exist, without a message.
  - Write only when `git -C <path> check-ignore -q .opencode/opencode.jsonc` succeeds, or `<path>` is not in a git repository. Otherwise warn `openwork-sync: <path>/.opencode is not git-ignored, skipped its skill list`.
  - Never overwrite a file whose first line is not the banner: warn `… not written by openwork-sync, left alone`, as the global file does.
  - When the project turns no plugin off, delete the file if it carries the banner.
  - Count a write or a delete in `changes`. The summary line keeps its current text.

- [ ] **Step 1: Write the failing tests.** In `bin/lib/test-openwork-sync`, write a server.json with four workspaces:
  - `w1`: a git repo whose `.gitignore` has `.opencode/`, and a `.claude/settings.local.json` turning the fixture's `jstack@jrmatherly-skills` off. Assert w1's file has the banner, denies `j-mode`, and does not deny `how`, which the enabled fixture plugin `dup@market` also ships (`bin/lib/test-openwork-sync:71`).
  - `w2`: the same settings, but `.opencode/` not ignored. Assert no file is written and the warning names w2.
  - `w3`: does not exist. Assert no error output names it.
  - `w4`: holds a foreign `.opencode/opencode.jsonc` (no banner). Assert it is unchanged and reported.

  Then turn jstack back on in w1, sync, and assert w1's file is gone. Assert a second sync with nothing changed prints `OpenWork unchanged`.

- [ ] **Step 2: Run `bash bin/lib/test-openwork-sync`.** Expected: FAIL on the first new assertion.

- [ ] **Step 3: Implement the section in `bin/openwork-sync`** per the Interfaces block, with jq for the JSON and `umask 077` for the write, like the global file. Extend the header (line 3) by one sentence.

- [ ] **Step 4: Run `bash bin/lib/test-openwork-sync`.** Expected: PASS.

- [ ] **Step 5: Edit `setup/README.md:164`:** one clause saying that for each OpenWork workspace whose `.opencode/` is git-ignored, `openwork-sync` hides the skills of plugins that `claude-stack` turned off there.

- [ ] **Step 6: Run `pnpm check`, then commit**

`git commit -m "Hide a project's off plugins' skills in OpenWork too"`

- [ ] **Step 7 (live, after promotion and `openwork-sync`):** `jq . <(sed 1d ~/dev/washplant/assay/.opencode/opencode.jsonc)` holds one `"<id>": "deny"` entry under `permission.skill` (a map since `91a6f44`, no longer a `permissions` list; 111 entries on 2026-12-20) per skill ID of Assay's nine off skill plugins (the spec counts 111 synced folders; a lower count is explained only by IDs an enabled plugin also ships), and none for such an ID. This file half passed on 2026-12-20 for `assay` and `washplant` (111 denies each, the same choices). In a new chat in the `washplant` workspace, loading `azure-cost` is refused and loading `systematic-debugging` works. Archive the chat.

### Task 5: v2 key names

**Reversed 2026-12-12** (`91a6f44`). OpenWork 0.18.79 also runs an OpenCode 1.x engine, which rejects the v2 `permissions` key with `ConfigInvalidError`, so OpenWork's Settings failed to load config and providers. `openwork-sync` writes the 1.x names again (`agent` with `prompt`, `command`, a flat `mcp`, `permission` as a map, `plugin`), and the v2 engine converts them back. The old names are correct: do not redo Steps 1 to 4. Step 5 checks the 1.x file and passed on 2026-12-21.

**Done 2026-12-09.** The values move under `agents`, `commands`, `plugins` and `mcp.servers`, and an agent's body becomes `system` (v2 drops `prompt` there; review caught that it would have left all 47 plugin subagents without instructions). Task 3 showed the engine already reads the old file in this form.

**Files:**
- Modify: `bin/openwork-sync:328-330` (the `body` jq) and `:340` (the server count)
- Test: `bin/lib/test-openwork-sync` (every `.plugin`, `.mcp.<name>`, `.agent` and `.command` read of `$json`)

**Interfaces:**
- Consumes: Task 3 (b). Cancelled if (b) failed.
- Produces: `~/opencode.jsonc` with `agents`, `commands`, `plugins`, `mcp: {servers: …}` and `permissions`, the same values as today.

- [ ] **Step 1: Change the assertions first.** Read the keys as `.plugins`, `.mcp.servers.<name>`, `.agents`, `.commands`, and the `.plugin == [...]` check as `.plugins == [...]`. Run the test. Expected: FAIL.

- [ ] **Step 2: Change the `body` jq** to `{"$schema": …, agents: $agent, commands: $command, instructions: $ins, mcp: {servers: $mcp}, permissions: $perms, plugins: $plugin}`, and the count at line 340 to `.mcp.servers | length`.

- [ ] **Step 3: Run `bash bin/lib/test-openwork-sync`.** Expected: PASS, including the idempotence line `OpenWork unchanged (2 skills, 7 MCP servers)`.

- [ ] **Step 4: Run `pnpm check`, then commit**

`git commit -m "Write OpenWork's config with the v2 key names"`

- [ ] **Step 5 (live, after promotion and `openwork-sync`):** after an OpenWork restart, `opencode2 api GET /api/mcp` for the `washplant` workspace (the directory form from Task 3) lists every server named under `mcp` in `~/opencode.jsonc` (18 on 2026-12-20; the Task 3 baseline had 19). `GET /api/config` shows a `system` on each converted agent (47 on 2026-12-20), OpenWork's Settings opens with no config error, and a new chat has the Hindsight tools and an `rtk`-rewritten shell command. Pass: no server, agent prompt or tool is missing.

## Not in this plan

- **Whether Assay, Trommel or home-cluster switch the CodeGraph hook off.** This is decision 5's per-project choice, and it is the owner's call per repository. It is effective in OpenWork only after Task 2. The 2026-11-16 measure found that a file the hook named was used later in the turn 13% of the time overall.
- **The 19 user-level MCP servers per project.** `claude-stack` does not select them, so there is no project choice to carry over (spec, finding 4).
- **A filter for messages relayed between sessions.** OpenWork's prompt event carries no marker for them (spec, finding 3).
