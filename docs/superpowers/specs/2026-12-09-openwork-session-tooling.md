# OpenWork session tooling: browser tools, the hooks adapter and per-project trimming

Written 2026-12-09 from an OpenWork session in the Assay workspace (OpenWork 0.18.78, engine `opencode2` v2.4.3, Claude agent harness). Every finding below was checked on this Mac that day unless it says otherwise. The [plan](../plans/2026-12-09-openwork-session-tooling.md) builds on it.

## Owner decisions this builds on

- **2026-11-16, decision 5** ([project audit](completed/2026-11-16-project-audit.md), line 33): the CodeGraph prompt hook stays on by default and is switched off per project with `CODEGRAPH_NO_PROMPT_HOOK=1` in a project's `.claude/settings.json` or `.claude/settings.local.json`. Nothing here re-opens that. Finding 3 is about that switch not working in OpenWork.
- **2026-11-15, decision 2** ([context audit](completed/2026-11-15-claude-code-context-audit.md)): the hook is not removed, wrapped or silenced globally. Still holds.
- `2ab2dff` documents that OpenWork's Claude Code mode runs Claude Code with every setting source off. That is the root of finding 3.

## Findings

### 1. The built-in browser's page tools arrive one turn late

Only sometimes: see "Audit in the dotfiles session" below.

`browser_tabs` and `browser_open` add `browser_observe`, `browser_act`, `browser_extract` and `browser_handoff`. They appear on the next turn, not the current one: the tool list is fixed per turn. The `browser_tabs` tool description says so ("Opening or listing a tab adds the tools…"). Observed: on the turn that listed the tab only the two tools existed; on the next user message `browser_observe` read the live `assay.matherly.net/dashboard`. Opening the browser before the session started changed nothing.

An earlier Assay session listed the tab, then asked a question with the question tool (which returns inside the same turn), concluded the tools "never loaded", and deferred a requested UI review. OpenWork's docs page ([Control the browser](https://openworklabs.com/docs/start-here/do-work-with-it/control-the-browser.md)) does not mention the timing. Nothing on this Mac records it, so every workspace can repeat the mistake.

### 2. Five browser stacks, no routing

A session holds OpenWork's built-in browser (`browser_*`), the chrome-devtools MCP, agent-browser, browser-use and Scrapling. When the earlier session looked for a way to read the person's tab it searched the tool catalog and found Scrapling's `browser_observe`, a different, signed-out browser. `tilde/.claude/rules/chrome-devtools.md` says when to use chrome-devtools, but nothing says which stack to use for the person's own signed-in tab.

### 3. Decision 5's per-project switch does nothing in OpenWork

- `agents/openwork-claude-hooks.js:47-55` spawns each hook with `process.env` plus `PATH`, `CLAUDE_PROJECT_DIR` and `CLAUDE_PLUGIN_ROOT`. It reads no `.claude/settings*.json`, and OpenWork's Claude Code mode reads none either (`2ab2dff`).
- No running OpenWork engine process has `CODEGRAPH_NO_PROMPT_HOOK` in its environment (checked with `ps eww` on every `opencode` process).
- In `~/dev/dotfiles`, which sets the switch in its tracked `.claude/settings.json`, `codegraph prompt-hook` (1.6.7) injected 9,245 characters for a test prompt without the variable and 0 with it.
- End to end: a new OpenWork session in the dotfiles workspace got a `CodeGraph` synthetic message (598 characters) before its first prompt. The probe session is archived.

A second idea, skipping the hook for messages another session relayed with `session.send`, is dropped: OpenWork's prompt event gives a plugin only `sessionID` and `prompt` (`text`, `skills`) (read in the bundled `openwork-cloud-skills-v2.js:359`), so nothing marks a relayed message. The per-project switch is the lever.

### 4. Per-project plugin choices never reach OpenWork

- `claude-stack apply` (and the `/project-stack` skill) turns plugins off in a project's git-ignored `.claude/settings.local.json`. Assay's turns off 14, among them aspire, azure, cloudflare, logfire, qdrant-skills, workos and resume.
- `bin/openwork-sync` reads only the user `settings.json` `enabledPlugins` (lines 117, 185) and writes one global skills folder, so this Assay session still listed the skills of all 14. 111 of the 260 synced skill folders belong to plugins Assay has off (mapped through each `SKILL.md` link into the plugin cache): azure 27, cloudflare 22, resume 22, qdrant-skills 13, pydantic-ai 9, aspire 8, logfire 6, preset-cli-skills 2, workos 2. The five voltagent plugins Assay turns off ship agents, not skills.
- OpenCode v2 has the lever: a `permissions` rule `{"action": "skill", "resource": "<id>", "effect": "deny"}` hides a skill from the model and refuses to load it ([skills docs](https://opencode.ai/docs/skills/), "Permissions"). `openwork-sync` already writes one such rule globally (`bin/lib/test-openwork-sync`, the Desktop-only skill).
- A project's `.opencode/opencode.jsonc` is read on top of `~/opencode.jsonc`. Checked with `opencode2 debug config --standalone` in a scratch tree: both files are listed as sources, the project one last. The docs say the nearest file and every `.opencode/` file take precedence. **Not known:** whether a project's `permissions` list adds to the global list or replaces it. The docs do not say, and a standalone engine in a scratch home listed no skills or MCP servers at all (`/api/skill`, `/api/mcp` empty), so that probe settled nothing. Plan Task 3 settles it in a real workspace.
- Each synced skill folder links its files into the plugin's cache folder (`SKILL.md -> ~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/skills/<id>/SKILL.md`), and the registry's `installPath` gives each plugin's `skills/` folder, so the skill IDs of an off plugin can be listed exactly.
- Assay's `.opencode/` is git-ignored (`.gitignore:69`). Another repo's may not be.
- Out of scope: the 19 user-level MCP servers from `~/.claude.json`. `claude-stack` does not select them, so there is no per-project choice to carry over.

### 5. `openwork-sync` writes keys the v2 schema marks deprecated

**Superseded 2026-12-12** (`91a6f44`): OpenWork 0.18.79 also runs an OpenCode 1.x engine that rejects the v2 names, so the deprecated names stay on purpose.

From `https://opencode.ai/config.json` on 2026-12-09: `agent`, `command`, `plugin` and `permission` are deprecated in favour of `agents`, `commands`, `plugins` and `permissions`. The flat `mcp.<name>` form is deprecated in favour of `mcp.servers.<name>`. `~/opencode.jsonc` uses `agent`, `command`, `plugin` and the flat `mcp` form; its `permissions` is already the current key. Everything still loads today: all 19 MCP servers are in the session's catalog. The risk is an engine release that drops the deprecated forms and silently loses every server. The scratch probe loaded a new-shape `agents` entry (`debug agents` listed it) but could not show MCP servers in either shape, so the MCP shape is unproven until Task 3.

## Audit in the dotfiles session

Re-checked the same day against `main` at `5d8eda2`, before any task ran.

- Every line number the plan cites matches. The Task 4 fixture holds: the test's `jstack` and `dup` plugins both ship `how` (`bin/lib/test-openwork-sync:54,71`).
- Finding 1 holds only sometimes. In this session the page tools were in the direct tool list from the first turn, before any tab existed, and `browser_observe` read a tab opened in the same turn. A Code Mode `search` for `browser_observe` returns only Scrapling's, because the built-in tools are direct tools, not catalog ones. That search is how the earlier Assay session went wrong. The rule therefore says to check the tool list first, and to end the turn only when the page tools are missing.
- Finding 3, trust: reading a workspace's `.claude/settings*.json` adds no new trust. OpenWork already runs the plugins in that workspace's `.opencode/`, and a workspace exists only because the owner added it.
- Finding 5: the schema's `mcp.servers` entries (`Mcp.LocalConfigEncoded`, `Mcp.RemoteConfigEncoded`) use `disabled` where the flat form used `enabled`. The live servers use only `command`, `environment`, `type` and `url`, which both shapes accept. Agents are different: the v2 `agents` entry (`Config.AgentEncoded`, no extra properties) takes the body as `system`, not `prompt`. The engine moves an old `agent.*.prompt` to `system` (its `/api/config` parse of the live file), but under `agents` a `prompt` is dropped. The rename therefore writes `system` (found in review). `plugins` accepts plain strings.
- Task 3 changed: the permissions probe reads a dummy git-ignored `.env` instead of `~/.ssh/config`, so no real file enters a transcript.

## Task 3 result

Probed on 2026-12-09 against the running OpenWork engine (`opencode2 serve`, the port from `lsof`; HTTP basic auth, user `opencode`, the password from the process's `OPENCODE_PASSWORD`). Requests name the workspace with the query parameter `location[directory]=<path>`, and `POST /api/location/reload` reloads it. `GET /api/skill` lists denied skills too, so it can't show a deny; the checks ran in this dotfiles session, which the reload updated in place.

- Baseline: 306 skills, `azure-cost` among them; 19 MCP servers connected.
- Probe file `.opencode/opencode.jsonc`: a project `azure-cost` skill deny, one server under `mcp.servers`, and `"plugins": []`.
- **(a) Appended.** With the probe loaded, `azure-cost` was refused, and so were the global deny rules: the `morning` skill (denied only by `~/opencode.jsonc`) and reading a git-ignored `.opencode/probe/.env` (global `**/.env` read deny). Task 4 writes only the project's denies.
- **(b) Loads.** The `mcp.servers` probe server connected and its tools appeared. `GET /api/config` lists each config source with its parsed `info`: the engine already reads `~/opencode.jsonc` as `agents`, `commands`, `plugins` and `mcp.servers` (19), and OpenWork's own config (`~/.config/openwork/opencode-v2/state/config/opencode.json`) loads its working plugins from `plugins`. An empty project `plugins` list left the global plugins running (the Hindsight tools still answered). Task 5 goes ahead.
- After cleanup and a reload the baseline was back. The reload left two servers failed: `coderabbit` (HTTP 429, the known rate limit) and `serena` (an MCP protocol-version handshake error). `POST /api/experimental/mcp/<name>/connect` brought both back.

## Also checked, no action

- The permissions key is right: v2 uses `permissions` (an ordered rule list), and the deny rules apply.
- `~/.config/opencode/opencode.json` (Jean's file, 11 `.bak` copies) is not read by OpenWork (`OPENCODE_CONFIG_DIR` points at OpenWork's own folder), so its `jean` server is absent from OpenWork. Known and intended (`bin/openwork-sync` comment on `~/.config/opencode`). Jean, that file and agent-browser were removed from this Mac on 2026-12-12.
- OpenWork 0.18.78 is newer than the docs changelog's latest entry (0.18.72).
