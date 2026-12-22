<p align="center">
  <img src="icons/icon128.png" width="88" alt="Chirpkit icon">
</p>

<h1 align="center">Chirpkit</h1>

<p align="center"><a href="https://chirpkit.online">chirpkit.online</a></p>
<p align="center">The missing toolkit for X (Twitter): view and bookmark counts back, no ads, video downloads, post images and bookmark export.</p>

<p align="center">
  <img src="docs/action-bar.png" alt="Post action bar with the views count back next to likes, plus a download button" width="640">
</p>

## What it does

- **Views are back.** X stopped showing view counts on posts. Chirpkit puts the 📊 views count back in its old spot, right after likes, on every post in every feed, on profiles and on the opened post. It uses X's own icon and styling, so it looks native.
- **Bookmark counts.** The bookmark button shows how many people saved each post, in X's own style, and updates when you bookmark it.
- **No ads.** Promoted posts are removed from your timelines, replies and search, whatever plan you're on.
- **Hide paid partnerships.** Optionally hide posts that are marked as paid promotion.
- **Media download.** Posts with a video, GIF or photos (or a quoted one) get a download button next to Share. One click saves the highest-quality MP4 or the full-size photos to `Downloads/Chirpkit/`.
- **Video transcript.** Videos that X has captions for get a transcript button. Read along beside the video, click a line to jump to it, then copy the text or save it as TXT or SRT.
- **Save as image.** Turn any post into a clean card (light, dim or dark), then copy it or download it as a PNG.
- **Export bookmarks.** Download all your bookmarks as CSV, Markdown or JSON, with text, author, date, stats and media links.
- **Account country.** Optionally show a flag next to each author's @handle from X's "Account based in" info.

Each feature can be switched on or off from the toolbar popup.

## Install

**[Add Chirpkit from the Chrome Web Store](https://chromewebstore.google.com/detail/chirpkit-x-twitter-view-c/cjpdbojmaojepjpeinbiaaofdenknlie)**. It's free and updates itself.

Or load the source unpacked. It takes 30 seconds:

1. [Download the ZIP](../../archive/refs/heads/main.zip) and unzip it (or `git clone` this repo).
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the unzipped `chirpkit` folder.
5. Reload x.com.

Works in any Chromium browser: Chrome, Arc, Brave, Edge, Dia, Opera.

## How it works

X's web app still receives the view count, the "promoted" and "paid partnership" flags and the video files for every post. It just doesn't draw some of them anymore.

- `src/inject.js` runs in the page. It reads X's API responses (`fetch` and `XMLHttpRequest`) and the first screen that X streams into the HTML on a fresh page load, collects each post's data, and removes promoted entries before X renders them. For bookmark export and account country it replays X's own requests with your session.
- `src/content.js` adds the views counter and buttons to each post's action bar, built from X's own CSS classes so hover colours and spacing match. `src/card.js` draws the image card, `src/export.js` builds the bookmark files.
- `src/transcript.js` finds a video's captions and draws the transcript panel.
- `src/background.js` saves videos with Chrome's downloads API.

**Privacy:** there's no server, no analytics and no tracking. Chirpkit only talks to x.com (with your own session, for the country lookup and bookmark export) and X's video servers (for downloads and captions). See [PRIVACY.md](PRIVACY.md).

## Notes

- Posts from before December 2022 have no view count on X, so they show none.
- X allows 50 country lookups per 15 minutes, so flags fill in gradually and are cached for 30 days.
- Chirpkit is not affiliated with X Corp.
- X changes its web app often. If something breaks, please [open an issue](../../issues).

## License

[MIT](LICENSE)
