# Hacker News Power Tools

A Tampermonkey userscript for browsing Hacker News and finding conversations worth reading. By Suresh Veeragoni.

Enable [Tampermonkey](https://www.tampermonkey.net/), [install the userscript](https://raw.githubusercontent.com/veeragoni/hackernews-powertools/refs/heads/main/hackernews-powertools.user.js), then reload [Hacker News](https://news.ycombinator.com/).

[Feature guide with expandable screenshots](https://veeragoni.github.io/hackernews-powertools/)

## Browse stories

Choose a view under **HN settings → Story layout**.

- **Classic** keeps the numbered list. Hover over a front-page comment count to preview the thread. On wide screens, the Discussion guide ranks loaded stories. **Most discussed** uses total comments. **New and active** uses average comments per hour for stories posted in the last 24 hours. Select a title to read it or its rank to jump to the row.
- **Story inbox** opens comments beside a resizable story list. On a phone, switch between the list and the discussion.
- **Story explorer** lets you search, filter and sort stories as cards or as a graph grouped by source, submitter or story type. Ask HN, Show HN and Jobs open their own feeds and show counts for those feeds.

**Default stories per section** starts at 30, applies to all three views and supports per-feed overrides. To change how many threads the Discussion guide shows, open **Settings** beside its heading. The default is five.

## Read discussions

- See participant counts, rank commenters and threads, highlight the original poster, or read comments in chronological order.
- Find each shared URL once and jump to every comment that mentioned it.
- Generate a summary or ask a follow-up question with links to source comments. Use supported on-device browser AI or send discussion excerpts to your configured ChatPanel gateway. Chats can be saved per story. [ChatPanel setup](https://chatpanel.net/docs)

## Make it yours

Choose light, dark or system mode. Set the header accent, edit palettes in Theme Studio, adjust favicons and reading controls, or add custom inbox CSS. Preview changes in HN settings and export or import profiles to share a setup. Press **?** for shortcuts in the current view.

## Develop locally

With Node.js 18 or later, run these commands from the repository root.

```sh
npm ci
npm run build
npm run check
npm test
python3 -m http.server 8000 --bind 127.0.0.1
```

[Install the local build](http://127.0.0.1:8000/hackernews-powertools.user.js) to test changes on Hacker News.
