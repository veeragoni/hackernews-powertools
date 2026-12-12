# Hacker News Power Tools

Hover over a story’s comment count on the Hacker News front page to open a large thread reader. Pick a top-level comment and read its full reply tree without leaving the list. Website favicons beside the titles help you recognize sources as you scan.

![The Hacker News front page with website favicons and an open comment preview](docs/screenshots/comment-preview.png)

## Install with Tampermonkey

1. Enable Tampermonkey in your browser.
2. Open [hackernews-powertools.user.js](./hackernews-powertools.user.js) and select **Raw**, or visit its raw `.user.js` URL directly.
3. Select **Install** in Tampermonkey, then reload [Hacker News](https://news.ycombinator.com/). Open **HN settings** in the orange navigation bar.

If you used **Hacker News Dark Mode and Discussion Tools**, disable that copy when installing the renamed script. Power Tools reads the same saved HN settings.

For a local checkout, run `python3 -m http.server 8000 --bind 127.0.0.1` in the repository directory, then open the [local raw userscript](http://127.0.0.1:8000/hackernews-powertools.user.js). See the [Tampermonkey installation guide](https://www.tampermonkey.net/faq.php?locale=en&q=Q102) for other install methods.

## Peek into a discussion

Hover over a comment count or **discuss**, or tab to that link. After 100 ms the reader opens the first thread in HN order. The **Top threads** list initially shows four choices. Select a thread to see its full text, links, and nested replies. Click a commenter’s name to collapse or expand that branch.

Use **More threads** to reveal additional threads. If HN paginates a long discussion, **Load next page** brings the next comments into the same reader. Reopening a discussion within one minute reuses the loaded page.

The reader stays open while you scroll. Press **Esc**, select **×**, or click outside to close it. The original comment link and **Open discussion** take you to HN’s standalone discussion page. With the comment link focused, press **↓** to move keyboard focus into the reader.

## Save, switch, and share profiles

A profile stores the reading and discussion settings, favicon preferences, and Theme Studio palettes together. Open **HN settings → Profiles** to manage them.

- **Save your setup.** Adjust the settings, enter a **Profile name**, and select **Save profile**. To update an existing profile, select its name before saving.
- **Switch setups.** Choose a **Saved profile** and select **Apply profile**. The built-in **Thread reader** profile uses full comment text at 16 px and a maximum reader width of 1040 px.
- **Share a setup.** Choose a saved profile, select **Export JSON**, and share the downloaded file.
- **Use someone else’s setup.** Select **Import JSON**, choose the file, then select **Apply profile**. If its name already exists, the imported copy gets a numbered suffix.

![Profile controls for saving, applying, exporting, and importing settings](docs/screenshots/profiles.png)

## Configure story links

Open **HN settings → Story links**. You can turn off either feature, adjust the hover delay, reader width, text size and comment length, or choose a favicon size and provider. You can also choose how many threads appear initially and whether moving the pointer away closes the reader. Select **Save changes** to apply your choices.

![Story links settings for website favicons and comment previews](docs/screenshots/story-settings.png)

Favicons default to 16 px. As a story approaches the viewport, the script sends its hostname to DuckDuckGo or Google to look up the icon. Stories on HN use HN’s own icon. Comment previews load directly from Hacker News.

## Appearance and discussion tools

HN settings also lets you choose a light, dark, or system theme, edit palettes in **Theme Studio**, adjust reading and touch controls, and highlight the original poster. On a discussion page, expand **Hacker News tools** to see participant counts, shared links, commenter and thread rankings, or a timeline.
