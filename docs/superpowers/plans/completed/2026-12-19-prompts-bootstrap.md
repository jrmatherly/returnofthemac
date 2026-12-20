# The prompts plugin as an optional install, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Setup installs and configures the `prompts@jrmatherly-skills` Claude Code plugin (a prompt library) when the owner's opt-in setting is on. It is off by default for anyone else using or forking these dotfiles. A page documents installing, configuring, managing, maintaining and using it from here.

**Architecture:** Opt-in through env settings, copied from OpenWork sync (`DOTFILES_OPENWORK_SYNC`): a bool `DOTFILES_PROMPTS` and a string `DOTFILES_PROMPTS_REPO`, both defaulting to empty. The owner sets them with `rotm settings set`, which writes `~/.config/rotm/config.override.toml`. The new step sits inside `setup/misc.sh`'s Claude Code config block, after the plugin restore. It refreshes the marketplace, installs the plugin with `--config repo=…`, and on later runs passes a changed repo through `claude plugin configure --values-stdin`. `claude-config save` leaves the plugin out of `agents/claude-plugins.txt` (which installs for everyone) and keeps `pluginConfigs` out of the public `agents/claude-settings.json`. `sysup` already updates every installed plugin (`bin/sysup:896`).

**Tech Stack:** bash 3.2, jq, `claude` CLI 2.1.352, the dotfiles settings registry (Python), Markdown.

**Spec:** `docs/superpowers/specs/completed/2026-12-19-prompt-library.md` in `jrmatherly/skills` (`~/dev/skills`). Read its "Owner's decisions" in full first. That repo's plan, `docs/superpowers/plans/completed/2026-12-19-prompts-plugin.md`, builds the plugin and must be merged to its `main` before Task 2 Step 5 here.

## Global Constraints

- Not a module. Modules are on unless switched off (`bin/lib/rotm-modules:28-30`, `docs/modules.md:3`), so a module would be on for everyone.
- Setting ids, both in section `Agents` with `access = "rw"`, placed after `agents.openwork_org_url` (`settings/registry.toml:1166-1176`):
  - `agents.prompts`: bool, key `DOTFILES_PROMPTS`, `true_value = "true"`, default `""`.
  - `agents.prompts_repo`: string, key `DOTFILES_PROMPTS_REPO`, default `""`.
- `prompts_repo` takes the default sync scope. Non-machine values go to `config.override.toml`, which settings sync carries (`settings/src/dotfiles_settings/adapters/env.py:110-121`). A repository URL is not a secret.
- Plugin id `prompts@jrmatherly-skills`. The marketplace is already added for everyone (`agents/claude-plugins.txt:11`).
- The setup step never uninstalls. When the setting is off and the plugin is installed, it says so and leaves it.
- When `DOTFILES_PROMPTS_REPO` is set, it wins over a repo set by hand with `/plugin configure`. When it is empty, setup leaves the plugin's stored repo alone.
- Never name `prompts` in `agents/catalog/curated.toml` or its `[stack.signals]`. `claude-catalog` exits 1 on a curated name that isn't installed, and claude-stack can't measure a hooks-only plugin. `openwork-sync` needs nothing, because the plugin has no skills.
- Nothing owner-specific goes into a tracked file. The owner's values live only in `~/.config/rotm/config.override.toml`.
- Commit on `main` once `pnpm check` passes (standing approval, `CLAUDE.md`). Run `pnpm check` on its own, then commit in a separate call. Stage files by name.

## Measured for this plan (2026-12-19, this Mac, read-only)

- **`capture` closes stdin** (`setup/misc.sh:63-65`, `"$@" 2>&1 < /dev/null`). So a configure call that reads stdin goes in a function, and `capture` runs the function.
- **`restore_plugins` refreshes a marketplace before the first install from it** (`bin/claude-config:219-228`), because a marketplace copy on the machine may predate a plugin. The new step does the same.
- **`claude plugin install` takes `--config KEY=VALUE`** (2.1.352 `install --help`).
- **`claude plugin configure <p> --json` returns `{schema, inputs, choices, configured, unconfigured}`.** The stored repo is `.inputs.repo`.
- **`claude plugin list --json` is an array of `{id, scope, enabled, installPath, …}`.** "Installed" means `.id == "prompts@jrmatherly-skills" and .scope == "user"`.
- **The live `~/.claude/settings.json` has no `pluginConfigs` key today**, so the new save filter drops nothing in use.
- **SSH remotes go through the 1Password agent** (`tilde/.ssh/config:24-25`), which asks for approval with no announcing line (`.claude/rules/sysup.md`). The plugin pulls in the background, so the owner's repo uses HTTPS.

### Not verified

- Whether `claude plugin install` works while signed out.
- Whether `/usr/bin/jq` exists on the `macos-26` CI runner. Task 2 links the real jq into the test's bin, so CI doesn't depend on that answer.
- Whether a git credential helper for github.com is already configured on this Mac. The auto-mode classifier blocked the read. Task 4 Step 2 checks it.

## Decided while writing this plan

- `claude-config save` gets `optin_plugins() { echo prompts@jrmatherly-skills; }`. The filter at `bin/claude-config:189` becomes `grep -vxFf <(retired_plugins; optin_plugins)`. Restore and retire need nothing: restore installs only listed ids, and retire reads only the retired list.
- `.pluginConfigs` joins `settings_filter` (`bin/claude-config:83-89`). A plugin's non-secret options land there, and the saved file is public.
- The owner's prompts repository is a new private GitHub repository, `jrmatherly/prompts`, used over HTTPS. For a private HTTPS repository the docs give `git config --file ~/.gitconfig.local credential.https://github.com.helper '!gh auth git-credential'`. They don't give `gh auth setup-git`, which writes the tracked `~/.gitconfig` (`CLAUDE.md`, machine-local config).

## Review Focus

1. **`claude` missing.** The Claude Code config block is skipped whole (`misc.sh:843`), so this step is skipped with it, with no extra line. Pinned in Task 2 by the existing skip case.
2. **Opt-in on but `DOTFILES_PROMPTS_REPO` empty.** Expect: the plugin installed, and the step prints the stored `.inputs.repo`, or "no repo configured; set agents.prompts_repo or /plugin configure". Pinned in Task 2.
3. **A save on the owner's Mac.** Expect: `prompts@` absent from the saved plugin list, and no `pluginConfigs` in the saved settings. Pinned in Task 1.
4. **The plugin already installed with the same repo.** Expect: `ok "prompts plugin unchanged"`, with no install and no configure call. Pinned in Task 2.
5. **A fork with the setting off.** Expect: one line naming how to turn it on, and nothing installed. Pinned in Task 2.

---

### Task 1: Keep the plugin and its options out of the saved config

**Files:**
- Modify: `bin/claude-config:83-89` (settings filter), `bin/claude-config:189` (plugin list), and a new `optin_plugins` beside `retired_plugins`
- Test: `bin/lib/test-claude-config`

**Interfaces:**
- Produces: `optin_plugins()` in `bin/claude-config`, one plugin id per line.

- [x] **Step 1: Write the failing checks** in `bin/lib/test-claude-config`, modeled on its settings-filter case (`:58-60`) and its retired-plugin case (`:266-271`):
  - `save drops pluginConfigs`: a settings fixture with `"pluginConfigs":{"prompts@jrmatherly-skills":{"options":{"repo":"https://example.test/p.git"}}}`. After `save`, the saved settings under `$CLAUDE_CONFIG_SAVE_DIR` have no `pluginConfigs`.
  - `save leaves opt-in plugins out`: `installed_plugins.json` lists `prompts@jrmatherly-skills` and `jstack@jrmatherly-skills`. After `save`, `$list` has no `prompts@` line and still has `plugin jstack@jrmatherly-skills`.
- [x] **Step 2: Run and see them fail.** Run: `LC_ALL=en_US.UTF-8 bin/lib/test-claude-config`. Expected: both new checks fail.
- [x] **Step 3: Implement** both changes, with one `#` line each on why (the saved files are public; the plugin is opt-in).
- [x] **Step 4: Run and see them pass.** Run: `LC_ALL=en_US.UTF-8 bin/lib/test-claude-config`.
- [x] **Step 5: Commit.** Run: `pnpm check`. Subject: `Keep opt-in plugins and plugin options out of saved Claude config`.

### Task 2: The settings and the setup step

**Files:**
- Modify:
  - `settings/registry.toml`: two rows after `:1176`.
  - `setup/misc.sh`: the step goes inside the Claude Code config block, between the restore (ends `:867`) and `step catalog` (`:868`).
  - `bin/lib/test-bootstrap`: add both new vars to the `unset` at `:38`, and add cases.
- Test: `settings/tests/test_registry.py` (pattern at `:114-115`), `bin/lib/test-bootstrap` (helpers `fresh`, `mstub`, `misc`, `ran`, `has`, `check_true`; step-assert pattern at `:1291-1306`)

**Interfaces:**
- Consumes: `$claude_bin`, `step`, `ok`, `failed`, `capture` as the block around `:843-867` uses them. `failed` records a warning and `misc.sh` still exits 0.

- [x] **Step 1: Write the failing checks:**
  - `test_registry.py`: `by_id["agents.prompts"]` has `(kind, key, type, default) == ("env", "DOTFILES_PROMPTS", "bool", "")`, and `by_id["agents.prompts_repo"]` has `("env", "DOTFILES_PROMPTS_REPO", "string", "")`.
  - `test-bootstrap`:
    - **Stub setup** for the prompts cases. `fresh()` stubs `jq` as a no-op (`:1047`), so link the real one: `ln -sf "$(command -v jq)" "$tmp/mbin/jq"`. Extend the `claude` stub so that:
      - `plugin list --json` prints `$STATE/plugin-list.json`, or `[]` when that file is missing;
      - `plugin configure … --json` prints `$STATE/plugin-config.json`;
      - a call with `--values-stdin` runs `cat > "$STATE/claude-stdin"`.
    - **off:** the log has `Prompts plugin` and `not installed; to install: rotm settings set agents.prompts true`, and no `plugin install` ran.
    - **on, not installed, repo set:** `plugin marketplace update jrmatherly-skills` ran, then `plugin install --scope user --config repo=https://example.test/p.git prompts@jrmatherly-skills`, in that order.
    - **on, installed, stored repo differs:** `plugin configure prompts@jrmatherly-skills --values-stdin` ran, and `$STATE/claude-stdin` is `{"repo":"https://example.test/p.git"}`.
    - **on, installed, same repo:** no install and no configure, and the log has `prompts plugin unchanged`.
    - **on, repo empty, a repo stored:** no configure, and the log names the stored repo.
    - **on, install fails:** a warning line ending `— run it later: claude plugin install prompts@jrmatherly-skills`, and `misc.sh` exits 0.
- [x] **Step 2: Run and see them fail.** Run: `uv run --project settings pytest settings/tests/test_registry.py -q` and `LC_ALL=en_US.UTF-8 bin/lib/test-bootstrap`.
- [x] **Step 3: Implement.**
  - The two registry rows. Their help text says what the plugin does, that off leaves an installed plugin in place, and that a set repo wins over `/plugin configure`.
  - The step, in the shape of the OpenWork block (`:889-907`). Configuring a changed repo reads stdin, which `capture` closes, so wrap the pipe in a function and capture the function:

    ```bash
    prompts_configure() { jq -nc --arg repo "$DOTFILES_PROMPTS_REPO" '{repo:$repo}' | "$claude_bin" plugin configure prompts@jrmatherly-skills --values-stdin; }
    ```
- [x] **Step 4: Run and see them pass.** Same commands as Step 2.
- [x] **Step 5: Run it for real on this Mac,** after the skills plan has merged and the owner has set Task 4 Step 2's values: `DOTFILES_YES=1 setup/misc.sh` from the clone, on the owner's word. Expected: `claude plugin list | grep prompts` shows it enabled, and `claude plugin configure prompts@jrmatherly-skills --json | jq -r .inputs.repo` prints the owner's URL. Then run it a second time: the step must print `prompts plugin unchanged`, which proves `.inputs.repo` holds the stored repo.
- [x] **Step 6: Commit.** Run: `pnpm check`. Subject: `Install the prompts plugin when its opt-in setting is on`.

### Task 3: Documentation

**Files:**
- Create: `docs/prompts.md`
- Modify:
  - `README.md:101` (link beside jstack's)
  - `docs/README.md:12` (help row)
  - `agents/README.md:12`, `:16` (beside the jstack paragraph) and `:50` (name the two new rows)
  - `settings/README.md:49` (the Agents env rows now include the two prompts rows)
  - `setup/README.md` (a bullet beside OpenWork, `:164`)
  - `docs/privacy.md` (beside `:26-30`): the plugin clones the configured repository with your git credentials; SnippetsLab is read only when a folder is named; prompt text goes to the model as your own words

- [x] **Step 1: Write `docs/prompts.md`,** modeled on `docs/jstack.md:1-12`, using the **technical-writing** skill (jstack):
  - **What it is.** Link the plugin README in `jrmatherly/skills` for usage.
  - **Turn it on:** `rotm settings set agents.prompts true` and `rotm settings set agents.prompts_repo <https url>`, then `rotm update` (or **More ▸ Run Setup Again…** in the menu bar app).
  - **Change the repository:** set the setting and rerun setup. A set repo wins over `/plugin configure`. A changed setting reaches the plugin at setup or `rotm update`, not at `sysup`.
  - **Updates:** `sysup` updates it with every plugin.
  - **Turn it off:** set the setting to off, then `claude plugin uninstall prompts@jrmatherly-skills` by hand. Setup never uninstalls. An uninstall leaves `pluginConfigs` and the plugin's data folder behind.
  - **Where things live:** the clone under `~/.claude/plugins/data/`, the scratchpad in the plugin's store.
  - **Private repositories:** HTTPS with the `~/.gitconfig.local` credential helper line from "Decided while writing this plan". SSH works too, but each background pull asks the 1Password agent.
- [x] **Step 2: Make the edits** listed under Files.
- [x] **Step 3: Check.** Run: `pnpm check`. Expected: pass.
- [x] **Step 4: Commit.** Subject: `Document the prompts plugin opt-in`.

### Task 4: Turn it on for this Mac and promote (owner)

- [x] **Step 1: Owner creates the private repository** `jrmatherly/prompts`, with a `README.md` and two or three prompts copied from SnippetsLab ("AI Prompts", "Mise Prompt"), one `.md` per prompt.
- [x] **Step 2: Set the owner's values** (machine-local, never committed):
  - `rotm settings set agents.prompts true`
  - `rotm settings set agents.prompts_repo https://github.com/jrmatherly/prompts.git`

  Then check that git can read it without a prompt: `GIT_TERMINAL_PROMPT=0 git ls-remote https://github.com/jrmatherly/prompts.git HEAD`. If that fails, add the credential helper line to `~/.gitconfig.local`.
- [x] **Step 3: Promote** `main` to `stable` on the owner's word, after CI's `check` passes on the commit. Then on this Mac run `rotm update`, which runs setup. Expected: `claude plugin list` shows `prompts@jrmatherly-skills` enabled, and in a new Desktop Code tab session `/p status` shows the clone and the prompts.
- [x] **Step 4: Close out.** Fill in Outcome, move this plan to `plans/completed/`, and remove its row from `docs/superpowers/plans/README.md`. Tell the owner whether `AI-OS/references/cross-repo.md` needs an entry for this coupling to the plugin's `repo` key in `jrmatherly/skills`.

## Outcome

- Task 1 landed as `57b5cab`. Tasks 2 and 3 landed together as `e791b8b`, because the setup rule wants `setup/README.md` in the same commit as the step, and that bullet links `docs/prompts.md`.
- Review added two guards: an unreadable `claude plugin list --json` skips the step with a notice instead of reinstalling, and a stored repo URL prints without its `user@` part.
- The plugin README says `claude plugin uninstall` deletes the plugin's data folder unless `--keep-data` is given, so `docs/prompts.md` says that rather than "left behind".
- Task 4 Steps 1 and 2: `jrmatherly/prompts` got its first commit (`e243534`: a README and four prompts, `review`, `thorough`, `mise-review` and `docs-update`, two of them from SnippetsLab's "Mise Prompt" and "AI Structured Research Coding Assistant Prompt"). `GIT_TERMINAL_PROMPT=0 git ls-remote` reads it through the existing git credential manager, already set up in `~/.gitconfig.local`, so no new helper line was needed.
- Task 4 Step 3: `stable` was promoted to `10b5176` after CI's `check` passed, and `rotm update` printed the off line before the settings were set.
- Task 2 Step 5 (measured 2026-12-19, Claude Code 2.1.353): the first `setup/misc.sh` run printed `↻ Prompts plugin installed (https://github.com/jrmatherly/prompts.git)`, the second `✔ … prompts plugin unchanged`. The plugin is enabled at user scope, `.inputs.repo` holds the URL, the options sit in `pluginConfigs` in `~/.claude/settings.json`, and the library clone under `~/.claude/plugins/data/prompts-jrmatherly-skills/library` has the four prompts. A `claude-config save` into a scratch folder left out both the plugin and `pluginConfigs`.
- Task 4 Step 3, last check (2026-12-19, plugin `e87102bb7ed2`): in a new Desktop Code tab session `/p sync` printed `Synced.` and `/p status` printed `scratch: 0`, `library: 18` and the repo's last sync time.
