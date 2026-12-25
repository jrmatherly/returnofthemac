# Rectangle

> [!NOTE]  
> Optional and not installed by setup; install it yourself (`mise bootstrap packages apply brew-cask:rectangle`) if you use it. Window management in this setup is handled by Raycast (`help gui/raycast`).

## Import the config

[RectangleConfig.json](RectangleConfig.json) holds the full Rectangle configuration. Either:

- Use the import button in the **App Settings** tab of Rectangle's preferences window, or
- Copy it to `~/Library/Application Support/Rectangle/RectangleConfig.json` before launching Rectangle. It loads the file on launch, then renames it with a date/time stamp so it isn't read again.

(Both methods per the [Rectangle README](https://github.com/rxhanson/Rectangle#import--export-json-config).)

## Shortcuts in this config

- `Maximize`: Cmd + Option + F
- `Left Half`: Cmd + Option + Left
- `Right Half`: Cmd + Option + Right
- `Center`: Cmd + Option + C
- `Toggle Todo`: Ctrl + Option + B; `Reflow Todo`: Ctrl + Option + N (both inactive, because this config leaves the Todo feature off)
