# Which browser

- **The person's tab, a signed-in page or the live site, in OpenWork:** the built-in browser. `browser_tabs` or `browser_open` adds `browser_observe`, `browser_act`, `browser_extract` and `browser_handoff` on the next turn, not this one. List or open the tab, end the turn with a plain reply (a question-tool answer arrives inside the same turn), then use them. Outside OpenWork these tools don't exist.
- **Layout, performance, accessibility or phone widths:** chrome-devtools (`chrome-devtools.md`).
- **Scraping or a bot-protected page:** Scrapling. Its `browser_*` tools drive its own signed-out browser, never the person's tab.
- **agent-browser or browser-use:** only when the person names one. browser-use drives their regular Chrome.
