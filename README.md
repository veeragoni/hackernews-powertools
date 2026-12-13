# Hacker News Power Tools

By Suresh Veeragoni

Read the front page as a two-pane story inbox, or keep the classic list and hover over a comment count to read its thread. Choose your colors, adjust the layout, and share your setup as a profile.

[Visit the landing page](https://veeragoni.github.io/hackernews-powertools/) · [Install in Tampermonkey](https://raw.githubusercontent.com/veeragoni/hackernews-powertools/refs/heads/main/hackernews-powertools.user.js)

![A Hacker News story inbox with a list on the left and the selected discussion on the right](docs/screenshots/story-inbox.png)

## Install with Tampermonkey

1. Enable Tampermonkey in your browser.
2. Open [hackernews-powertools.user.js](./hackernews-powertools.user.js) and select **Raw**, or visit its raw `.user.js` URL directly.
3. Select **Install** in Tampermonkey, then reload [Hacker News](https://news.ycombinator.com/). Open **HN settings** in the orange navigation bar.

If you used **Hacker News Dark Mode and Discussion Tools**, disable that copy when installing the renamed script. Power Tools reads the same saved HN settings.

For a local checkout, run `python3 -m http.server 8000 --bind 127.0.0.1` in the repository directory, then open the [local raw userscript](http://127.0.0.1:8000/hackernews-powertools.user.js). See the [Tampermonkey installation guide](https://www.tampermonkey.net/faq.php?locale=en&q=Q102) for other install methods.

Open **HN settings → Story layout → Story list** to set **Default stories per section** for Classic, Story inbox, and Story explorer. The default is 30. Under **Story counts by section**, enter a number to override it for a feed. For example, setting New to 75 loads up to 75 stories in each layout. **More** in Classic and **Next** in Inbox or Explorer continue after the last loaded story.

## Navigate the classic story list

On wide screens, **Discussion guide** ranks threads from the loaded stories. It shows up to five by default. Select **Settings** beside the guide heading and set **Threads in the discussion guide** to choose how many appear in either ranking. **Most discussed** uses total comments. **New and active** uses average comments per hour for stories posted in the last 24 hours, with a one-hour minimum age for the calculation. Select a title to open its discussion. Hover or focus a pick to trace it to the list, or use its rank button to jump to the row. Toggle the guide under **HN settings → Story layout → Story list**.

![Discussion guide connecting a ranked thread to story 24 in the Classic list](docs/screenshots/classic-discussion-guide.png)

Press **J** to focus the first story. Use **J / K** or **↓ / ↑** to move between titles. **Enter** follows the focused link. With a story focused, **C** opens its HN discussion. On the front page, **P** opens the comment preview when available and **Esc** closes it.

Use **[ / ]** for the previous or next story page and **H** to return to the front page from a story list, comment preview, or standalone HN discussion. The discussion header shows a clickable **H to go home** hint and a **Shortcuts** button. If you are typing a reply, move focus out of the text box first. Press **?** or select **Shortcuts** in the HN header to see the keys. The classic and inbox layouts each have a keyboard shortcut toggle under **HN settings → Story layout**. Both preferences are saved in profiles.

## Explore a page of stories

Choose **HN settings → Story layout → Story list view → Story explorer**. Search by title, author or domain. The same filter menu appears in each section. **Ask HN**, **Show HN**, and **Job** open their HN feeds. The current list stays visible until the selected feed is ready. Each feed’s count shows how many stories it can load at your saved limit. Browser Back and Forward move between feeds. Within the open feed, counts reflect your current search, source, and comment filters. Combine filters for story type, comment count and source, then sort by HN rank, points or comments. Set your preferred starting order under **Explorer default sort**.

Select a card to read its native HN discussion. **Esc** returns to your filtered results. With inbox shortcuts enabled, **/** focuses search, **↓** moves from search to the first match, and **Enter** opens it. On a phone, tap **Filters** to open the rail. The layout works with your existing color theme and shareable profile.

In Story explorer, switch from **Cards** to **Graph**. Each line connects a story to its source, submitter, or story type. Click a group to focus it, select a story to read its discussion, or choose **Show all groups** to zoom back out. Search and filters apply to both views. You can save **Explorer default view** and **Default graph grouping** in HN settings or a profile.

![Story explorer graph connecting stories to sources](docs/screenshots/story-explorer-graph.png)

![Story explorer with filters, search and story cards](docs/screenshots/story-explorer.png)

## Use the story inbox

Open **HN settings → Story layout**, select **Story inbox**, and save. Click a story to load its native HN discussion alongside the list. HN’s comment navigation, collapse links, reply controls, and Power Tools discussion panel work in the reading pane. **Open in new tab** opens the current discussion separately. On a narrow screen, select a story to read it and use **← Stories** to return.

Press **J** or **K** to select the next or previous story. With a story focused, **↓ / ↑** also move through the list. Press **Enter** to focus the discussion and scroll it with your usual reading keys. **Esc** closes the reading pane and returns focus to the selected story. Press **Enter** to reopen it at the same place. Use **[** and **]** for previous and next story pages. Press **H** from either pane to return directly to the front page. The reading pane also shows **H to go home** and **Shortcuts**, including on narrow screens. The list footer keeps **Home** and the available page links in reach. Press **?** or click **Shortcuts** for the key list. While typing a comment, **Esc** hides the pane and keeps your draft. You can turn them off under **HN settings → Story layout** and save that preference in a profile.

Drag the divider to resize the story list from 20% to 65% of the inbox. You can also focus the divider with **Tab** and use **← / →** for 1% steps or **Shift + ← / →** for 5% steps. The width is saved when you release the divider. Set an exact percentage or change row spacing in **Story layout**. Theme Studio palettes apply to both panes. **Custom inbox CSS** styles the inbox shell, including `.story-list`, `.story-row`, `.story-source`, `.story-title`, `.story-meta`, and `.discussion-header`. For example:

```css
.story-title { font-family: Georgia, serif; font-size: 17px; }
.story-row[aria-current="true"] { border-inline-start-color: #628ce3; }
```

Profiles include the layout, CSS, and palette. Select **Classic with hover reader** to switch back.

## Peek into a discussion

Hover over a comment count or **discuss**, or tab to that link. After 100 ms the reader opens the thread with the most replies on the loaded discussion pages. **Most replies** initially shows four threads. Counts include nested replies, with ties in HN order. A comment with zero replies appears after any thread with replies. Choose **HN settings → Story links → Preview thread order** to switch to HN order. Select a thread to see its full text, links, and nested replies. Click a commenter’s name to collapse or expand that branch.

Use **More threads** to reveal additional threads. If HN paginates a long discussion, **Load next page** brings the next comments into the same reader. Reopening a discussion within one minute reuses the loaded page.

The reader stays open while you scroll. Press **Esc**, select **Close**, or click outside to close it. The original comment link and **Open discussion** take you to HN’s standalone discussion page. With the comment link focused, press **↓** to move keyboard focus into the reader.

![The classic front page with an open comment preview](docs/screenshots/comment-preview.png)

## Navigate a discussion

Press **N / P** to focus the next or previous visible comment. Use **. / ,** to move between top-level threads, **U** to go to the parent comment and **X** to collapse or expand the current branch. These keys work on a discussion page and inside the inbox reading pane. On a standalone discussion page, **J / K** also move between comments. In the inbox, **J / K** switch stories.

Select **Shortcuts** in the discussion header or press **?** for the key list. The **H to go home** link also works with a click or tap.

Enable **Start with Hacker News tools expanded** to open Discussion tools and Shared links together. The comment timeline has its own expansion setting and starts collapsed by default.

In **Hacker News tools → Shared links**, each URL appears once per discussion. Expand **Mentioned in … comments** to open any comment that shared it. Selecting a URL or its source comment opens it in a new tab so you can keep reading. Change this under **HN settings → Hacker News tools → Open shared links and mentions in a new tab**.

## Summarize or chat with a discussion

Open **HN settings → Hacker News tools → AI provider**. Your profile saves the mode, summary length and selected ChatPanel model or agent.

- **Automatic** checks the APIs available in the current browser. It prefers a ready on-device model, using the Summarizer API or the Prompt API. If neither can run, the thread offers ChatPanel.
- **Browser AI only** keeps the discussion on your device. Open **Hacker News tools → Thread summary** and choose **Generate summary**. A browser that needs model files offers a download first. Chrome reuses its model across discussions and may download it again after a low-storage cleanup. Local summaries include published comments across discussion pages and flag pages that could not load. [Chrome model downloads](https://developer.chrome.com/docs/ai/get-started#model_download) · [Summarizer API](https://developer.mozilla.org/en-US/docs/Web/API/Summarizer_API) · [Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
- **ChatPanel** uses the model or agent saved in HN settings. Under **Hacker News tools → ChatPanel**, set **Gateway URL** to your gateway’s base address. It defaults to `http://127.0.0.1:4320`. For a reachable remote gateway, enter its HTTPS address, including any proxy path (for example `https://gateway.example.org/chatpanel`). A forwarded loopback port also works. Select **Load models**, choose a **Summary model or agent**, and **Save changes**. In a discussion, open **Thread summary → Generate summary**. This sends the title and up to 32,000 characters of published comments to the selected model.

For a coding agent, run `chatpanel-gateway pair` on the computer running the selected gateway, then select **Pair browser** in HN settings. Paste the six-digit code with or without the hyphen. Wait for **This browser is paired with ChatPanel**. Tampermonkey stores the pairing separately from your HN profile. Each gateway has its own pairing in each browser. Profiles can include the gateway URL and model. Tampermonkey may ask to allow the selected hostname on first use. **Forget pairing** removes its saved credential. [ChatPanel gateway and pairing](https://chatpanel.net/docs)

Summaries and chat replies render Markdown, including headings, lists, links, tables and code. Open **Hacker News tools → Chat with this discussion** to ask a question, even before generating a summary. Try “Which thread has the most replies, and what did the OP say about it?” Follow the comment citations to check the answer.

On wide screens, **Chat with this discussion** opens on the right of **Hacker News tools**. Shared links, the summary and rankings appear on the left. The open chat fills the height of the tools beside it. The conversation scrolls above the question box. Press **Enter** to send and **Shift+Enter** for a new line. **Ctrl+Enter** and **⌘+Enter** also send. To use plain Enter for new lines, turn off **Press Enter to send chat messages** in HN settings. On a narrow screen or inside a narrow inbox pane, chat stacks below the tools. To keep that arrangement on desktop, choose **HN settings → Hacker News tools → Discussion chat layout → Chat below tools**.

![A question and answer beside the links and rankings on the original Dropbox discussion](docs/screenshots/discussion-chat.png)

Chat uses the published discussion already collected by Power Tools. It includes the submitter, reply relationships, thread and commenter rankings, shared links and selected comment excerpts. In Story Explorer’s graph view, it also includes the selected story’s visible group. For long discussions, each question selects relevant excerpts from across the collected pages. Ask “What did @simonw say across all comments?” to prioritize that author’s own posts and replies before other commenters’ context. The reply shows how many of the author’s collected comments were included and how many were shortened. Follow-ups use recent turns and the latest generated summary. Chat is saved in this browser for each HN item. Refresh the page or reopen the same discussion in Story Inbox to continue. A refresh during a reply preserves the text received so far. **Clear conversation** deletes the saved chat for that item. Turn off **Remember chat for each discussion** in HN settings to pause saving and restoring. Shared profiles include the preference only.

**Browser AI only** uses the on-device Prompt API for chat when available. **ChatPanel** uses your saved model or agent. **Automatic** prefers the browser’s Prompt API and can use your configured ChatPanel model when local chat is unavailable. ChatPanel connects through the configured gateway API. With **Stream discussion chat replies** enabled, chat shows text as the provider sends it. Providers that return a single response display it when ready. **Cancel** keeps the text already received. The chat panel names the provider before you send. In HN settings, **Show discussion chat** and **Show thread summary** can be switched independently.

## Save, switch, and share profiles

A profile stores the reading and discussion settings, favicon preferences, and Theme Studio palettes together. Open **HN settings → Profiles** to manage them.

- **Save your setup.** Adjust the settings, enter a **Profile name**, and select **Save profile**. To update an existing profile, select its name before saving.
- **Switch setups.** Choose a **Saved profile** and select **Apply profile**. The built-in **Thread reader** profile uses full comment text at 16 px and a maximum reader width of 1040 px.
- **Share a setup.** Choose a saved profile, select **Export JSON**, and share the downloaded file.
- **Use someone else’s setup.** Select **Import JSON**, choose the file, then select **Apply profile**. If its name already exists, the imported copy gets a numbered suffix.

![Profile controls for saving, applying, exporting, and importing settings](docs/screenshots/profiles.png)

## Configure story links

Open **HN settings → Story links**. You can turn off either feature, adjust the hover delay, reader width, text size and comment length, or choose a favicon size and provider. You can also choose how many threads appear initially and whether moving the pointer away closes the reader. The page previews your choices as you edit. Select **Save changes** to keep them.

![Story links settings for website favicons and comment previews](docs/screenshots/story-settings.png)

Favicons default to 16 px. As a story approaches the viewport, the script sends its hostname to the selected provider (DuckDuckGo or Google). By default, if that provider cannot supply an icon, the script tries the other one. You can disable this fallback in **Story links**. Icons appear beside story titles in both views. Automatic contrast selects a light or dark backing from the logo’s visible pixels. **Favicon backdrop** also lets you choose a fixed color or transparency. A hostname initial fills the tile while loading or if both lookups fail. Stories on HN use HN’s own icon. Comment previews load directly from Hacker News.

## Appearance and discussion tools

Under **Appearance and reading**, select **Default header accent** to choose a color. An assigned Theme Studio palette uses its own **Header accent**. HN settings also lets you choose a light, dark, or system theme, edit palettes in **Theme Studio**, adjust reading and touch controls, and highlight the original poster. Choose a section in the settings sidebar, or use the section picker on a narrow screen. The HN page behind the dialog updates as you edit. Select **View page** to see the whole preview, then **Back to settings** to continue editing. **Save changes** keeps your edits. Cancel, Escape, or a click outside the dialog restores the previous settings. On a discussion page, **Hacker News tools** starts collapsed. Expand **Hacker News tools** to see participant counts, shared links, commenter and thread rankings, or a timeline.

## Develop and build

The **Contribute on GitHub** link at the top of HN settings opens this repository in a new tab.

The editable userscript is strict TypeScript in [src](src/). The single [installable JavaScript file](hackernews-powertools.user.js) includes all modules and styles. Tampermonkey runs it directly.

With Node.js 18 or later, run these commands from the repository root:

```sh
npm ci
npm run build
npm run check
```

`npm run typecheck` checks types without writing files. `npm run check` also rebuilds in memory and fails if the committed userscript is stale. The build also publishes a copy under `docs/releases/<version>/` and updates the landing page install button. Bump `@version` for each release and commit both generated copies with the source changes.

- [main.ts](src/main.ts) connects settings changes to the page.
- [inbox.ts](src/inbox.ts) and [inbox.css](src/inbox.css) implement the split view. [hover-reader.ts](src/hover-reader.ts) and [discussion.ts](src/discussion.ts) implement the other readers.
- [settings.ts](src/settings.ts), [settings-dialog.ts](src/settings-dialog.ts), and [profiles.ts](src/profiles.ts) define options, the settings form, and portable profiles.
- [metadata.txt](src/metadata.txt) contains the Tampermonkey header and release version. [build.mjs](scripts/build.mjs) bundles the modules and CSS with esbuild.
- GitHub Pages serves the landing page from [docs](docs/) on `main`.
