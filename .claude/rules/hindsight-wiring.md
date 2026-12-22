---
paths:
  - 'bin/hindsight-memory'
  - 'bin/lib/test-hindsight-memory'
---

# hindsight-memory

Runtime behavior is in the global rule `tilde/.claude/rules/hindsight.md`. Design, privacy and measured costs: `docs/superpowers/specs/completed/2026-10-24-hindsight-memory.md`. These are the constraints the code doesn't show.

- The hook package's pin is `CODING_AGENTS_VERSION` in the script. The daemon's versions are in `hindsight/pyproject.toml`, and the script reads `EMBED_VERSION` from it. The `uv.lock` beside it is why the daemon does not run through `uvx`: `uvx` re-resolved unbounded dependencies and cached a new environment at each cold start (`docs/superpowers/specs/completed/2026-11-13-hindsight-daemon-environment-and-uv-cache.md`).
- `merge_defaults` is additive and the file is never tracked. Existing keys win, except `embedVersion`, which follows the pin, `embedPackagePath`, and a `pageTriggerCron` still at the old default `0 6 * * *`.
- `embedPackagePath` follows the script on every run. It is unset whenever the installed lock is not the repo's or the environment did not build, so the hook falls back to `uvx`, and in remote mode, which runs no daemon.
- `sessionsApi: true` is the owner's choice for every install (2026-12-21), for the tokens, over keeping tool output off the server. The session store is not redacted, so a server needs `HINDSIGHT_API_SESSION_DROP_SAVED_TURNS=true` (pinned here for the local daemon, the owner's to set on a remote one), which blanks turns after each save (10 turns or 10 idle minutes) in sessions started after it is set; 1.4.0 never purges them otherwise (hindsightai/hindsight#7781), 1.3.3 does after 7 days. A server before 1.3.3 has no sessions and answers 404, so the hook saves per turn as before. Claude Code and Codex sessions left open across the move to 0.10, or across turning the key on, are sent again from their start. `autoInject: "thoughts"` ignores the key (read in hooks 0.10.1 and servers 1.3.3 and 1.4.0, hook side run against a stub).
- Server 1.3.3 migrates a 1.2.0 database at its first start, and there is no way back without a copy of `~/.pg0/instances/hindsight-embed-coding-agent` (tried on a scratch database, 2026-12-21: data kept, same Postgres major).
- The newer-release check uses `npm pack --dry-run --json`, because `npm view` ignores `min-release-age` and named 0.8.3 a week before the pin could install it (checked 2026-10-29).
- A long-lived client (OpenWork's plugin, the MCP server) reads the config once at start, so after a switch it keeps the old server, and in OpenWork a save would start the local daemon again (0.9.1's `createPluginEntry` and `RuntimeCore.retain`). `remote` and `local` say to reopen them.
- `serverMode` in the config is the only record of remote mode. The vendor's installer deletes `apiUrl` when it gets `--server daemon`, so `run_installer` passes the flag unless the config is already remote; with no config and no flag the vendor defaults to its cloud (read in 0.9.1's `configureServer`, 2026-12-20).
- The server's key is in the config because the hooks read it from there or from their environment. So `write_cfg` writes owner-only files, `uninstall` drops the key from the copy it keeps, and the key goes to jq and curl through the environment and stdin, never as an argument.
- Paths are stored as typed, with `$HOME` written as `~` and no `realpath`, because the plugin expands only `~` and tests a literal prefix. `"~${p#"$HOME"}"` is deliberate: bash 3.2 prints a literal backslash for `${p/#$HOME/\~}`.
- `uninstall` moves the config to `coding-agent.json.uninstalled`, which `init` restores, because `sysup` keys the step on the config's presence and a kept config would reinstall the hooks.
- The provider is pinned where the hooks read it, in `tilde/.zshenv` (terminals) and `env` of `agents/claude-settings.json` (app-launched Claude Code), because the daemon starter re-detects it from the hook's environment and rewrites the profile on every cold start.
- The login item runs the vendor's `daemon-start.js`, not `hindsight-api`, so its start path, lock and package path stay the hooks' own; it takes the `HINDSIGHT_` keys of `agents/claude-settings.json` and a PATH with rustup's keg. It has no `KeepAlive`: a hook stops a daemon whose `/health` stalls, and a launchd restart would race the hook's start on the shared Postgres (a concurrent start and stop broke a start on 2026-12-09). `AbandonProcessGroup` keeps launchd from reaping the daemon when the starter exits.
- The models are pinned the same way, because the provider's own default is Sonnet for everything (`claude-sonnet-5-5` in 1.3.3). The starter forwards every `HINDSIGHT_API_*` variable.
