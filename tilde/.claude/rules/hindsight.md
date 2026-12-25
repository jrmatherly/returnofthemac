# Hindsight memory

Per-repo long-term memory for Claude Code and Codex. Its hooks and the vendor's `hindsight-coding-agent` skill explain the tools. This rule covers what this machine does differently.

- **Opt-in by path.** Memory is active only under the prefixes in `~/.hindsight/coding-agent.json` (`~/dev` by default). No 🧠 banner at session start means no memory here, so don't call the tools or credit memory.
- **Verify.** Recalled memory and knowledge pages are leads, not evidence (`verify-first.md`). When the code or git contradicts one, write a `Correction: <topic>` document instead of ignoring it.
- **Manage it with `hindsight-memory`** (`help hindsight-memory` lists the commands), never `npx @vectorize-io/hindsight-coding-agents`, which would drift from the pinned version. `dotfiles-settings` changes the kill switch, the survey and the paths through it.
- **Local daemon or your own server.** `hindsight-memory status` says which is in use and lists the last 24 h of model calls. When a server can't be reached, sessions go on without memory: don't start the daemon to fill in, because the two databases don't merge. The server's key is copied into the config once, so after rotating it, run `hindsight-memory remote` again. A local daemon that is down starts with `launchctl kickstart gui/$(id -u)/com.returnofthemac.hindsight-daemon`, never from an OpenWork shell, because it would die when OpenWork quits.
- **Subscription, not an API key.** In local mode, extraction runs through the `claude` CLI. Never set an `*_API_KEY` for it or write one into the config or the daemon profile.
