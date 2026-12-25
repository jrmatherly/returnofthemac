---
name: docs-audit
description: Audit this repo's Markdown docs, agent instructions and project memory files against the scripts, configs, installed tools and vendor docs they describe, one area per pass, and report mismatches (never edits). Use after changing setup scripts, the package list, mise config or bin/ scripts, or before a docs pass.
argument-hint: '[area name, doc path or directory; default: every area]'
---

Requested: $ARGUMENTS

One pass is one `docs-auditor` agent on one area, because a single agent given every doc skipped several. For an area name, run that area. For a path, run the areas that hold its files, each limited to those files; files in no area share one pass. With no argument, run every area, one agent each, in parallel.

| Area | Files |
| --- | --- |
| `setup` | `setup/README.md` |
| `guides` | `README.md`, `docs/README.md`, `docs/installation.md`, `docs/updating.md`, `docs/modules.md`, `docs/forking.md`, `docs/local-customizations.md`, `docs/settings-sync.md`, `docs/menu-bar.md` |
| `tools` | every other page directly in `docs/` |
| `gui` | `docs/gui/*.md` |
| `readmes` | every other `*/README.md` |
| `instructions` | every `CLAUDE.md`, `agents/instructions.md`, `.claude/rules/*.md`, `tilde/.claude/rules/*.md`, `.claude/skills/*/SKILL.md`, `tilde/.claude/skills/*/SKILL.md`, `.claude/agents/*.md`, `.serena/memories/*.md` |
| `memory` | every `*.md` in this project's auto-memory directory, the absolute path your system prompt gives. Skip the area and say so when there is none |

Never in scope: `docs/superpowers/` (plans and specs argue from a point in time), `node_modules/` and `obsidian/.obsidian/plugins/`.

1. List each area's files with `git ls-files -co --exclude-standard` (`ls` for `memory`), so a page not yet added to git is included.
2. Start the agents. Each prompt holds only its area's name and its full file list.
3. Compare each report's `Audited` list with the list you sent. Send a file that is missing to a new agent.
4. Check each finding at the source it cites and drop the ones that don't hold.
5. Report one table per area, the unverifiable claims, and any area that didn't run. Edit nothing. Memory findings stay in the conversation: those files are private and this repo is public.
