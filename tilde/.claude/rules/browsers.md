# Which browser

- **The person's tab, a signed-in page or the live site, in OpenWork:** the built-in browser. Its page tools (`browser_observe`, `browser_act`, `browser_extract`, `browser_handoff`) are direct tools, so a Code Mode `search` never lists them; check your own tool list. If they're missing, `browser_tabs` or `browser_open` adds them on the next turn: end the turn with a plain reply (a question-tool answer arrives inside the same turn), then use them. A subagent reports that back instead of ending its run. Outside OpenWork these tools don't exist.
- **Layout, performance, accessibility or phone widths:** chrome-devtools (`chrome-devtools.md`).
- **Scraping or a bot-protected page:** Scrapling. Its `browser_*` tools drive its own signed-out browser, never the person's tab.
- **agent-browser or browser-use:** only when the person names one. browser-use drives their regular Chrome.
