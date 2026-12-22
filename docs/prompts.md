# prompts

The prompts plugin is a library of saved prompts for Claude Code. `/p <name>` puts a prompt in the prompt box, in the Desktop Code tab and in the terminal. The prompts come from your own git repository, a local folder, your named clippings and, if you name one, a SnippetsLab folder. It is maintained in [jrmatherly/skills](https://github.com/jrmatherly/skills) (`plugins/prompts`, MIT). For how to write and use prompts, read the [plugin README](https://github.com/jrmatherly/skills/blob/main/plugins/prompts/README.md), or run `/p help` in a session for the cheat sheet.

This page covers what setup does with it. Setup installs it only when you turn it on, so a fork of these dotfiles never gets it by default. That is also why `agents/claude-plugins.txt` does not list it.

## Turn it on

1. Run `rotm settings set agents.prompts true`.
2. Run `rotm settings set agents.prompts_repo <https url>` with your prompt repository.
3. Run `rotm update` (in a clone, `./setup.sh`), or click **More ▸ Run Setup Again…** in the menu bar app.
4. Start a new Claude Code session, then run `/p status`.

Setup refreshes the `jrmatherly-skills` marketplace, then installs `prompts@jrmatherly-skills` with your repository as its `repo` option. With `agents.prompts_repo` empty, the plugin has only your clippings until you set a repository.

## Change the repository

Set `agents.prompts_repo` again and rerun setup. A repository set here wins over one set with `/plugin configure`. The new value reaches the plugin when setup runs (`rotm update`, or `./setup.sh` in a clone), not at `sysup`.

To set other options, such as `branch`, `folder` or `snippetslab_folder`, use `/plugin configure prompts@jrmatherly-skills`. Setup writes only `repo`.

## Private repositories

Use HTTPS. The plugin pulls in the background with every git prompt turned off, so git must find the credentials on its own. To let git use your `gh` login for github.com, add a credential helper to the machine-local `~/.gitconfig.local`:

```shell
git config --file ~/.gitconfig.local credential.https://github.com.helper '!gh auth git-credential'
```

The plugin README suggests `gh auth setup-git`. Here that command writes the tracked `~/.gitconfig`, so use the line above instead.

To check that git can read the repository without a prompt, run:

```shell
GIT_TERMINAL_PROMPT=0 git ls-remote https://github.com/you/prompts.git HEAD
```

SSH works too. Each background pull then goes through the 1Password SSH agent, which asks for approval.

## Updates

`sysup` updates the plugin with every other plugin. Run `/reload-plugins` in open sessions afterwards.

## Turn it off

1. Run `rotm settings set agents.prompts false`.
2. Run `claude plugin uninstall prompts@jrmatherly-skills`.

Setup never uninstalls the plugin. With the setting off, the setup step only says whether the plugin is installed. The uninstall also deletes the plugin's data folder, which holds the copy of your repository. Add `--keep-data` to keep it.

## Where things live

- The settings: `~/.config/rotm/config.override.toml`, carried to your next Mac by settings sync.
- The plugin's options: `pluginConfigs` in `~/.claude/settings.json`. `claude-config save` leaves them out of the public `agents/claude-settings.json`.
- The copy of your repository: `~/.claude/plugins/data/prompts-jrmatherly-skills/library`.
- Your clippings: the plugin's own store on this Mac, not synced to another one.
