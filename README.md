<p align="center">
  <img src="icons/icon128.png" width="88" alt="X Utility icon">
</p>

<h1 align="center">X Utility</h1>

<p align="center">A tiny Chrome extension that gives X (Twitter) back what it took away.</p>

<p align="center">
  <img src="docs/action-bar.png" alt="Post action bar with the views count back next to likes, plus a download button" width="640">
</p>

## What it does

- **Views are back.** X stopped showing view counts on posts. X Utility puts the 📊 views count back in its old spot, right after likes, on every post in every feed, on profiles and on the opened post. It uses X's own icon and styling, so it looks native.
- **No ads.** Promoted posts are removed from your timelines, replies and search, whatever plan you're on.
- **Video download.** Posts with a video (or a quoted video) get a download button next to Share. One click saves the highest-quality MP4 to `Downloads/X Utility/`.

Each feature can be switched on or off from the toolbar popup.

## Install

X Utility isn't on the Chrome Web Store (yet), so load it unpacked. It takes 30 seconds:

1. [Download the ZIP](../../archive/refs/heads/main.zip) and unzip it (or `git clone` this repo).
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the unzipped `x-utility` folder.
5. Reload x.com.

Works in any Chromium browser: Chrome, Arc, Brave, Edge, Dia, Opera.

## How it works

X's web app still receives the view count, the "promoted" flag and the video files for every post in its API responses. It just doesn't draw them anymore.

- `src/inject.js` runs in the page and reads X's API responses (`fetch` and `XMLHttpRequest`) as they arrive. It collects each post's view count and video links, and removes promoted entries from the response before X renders them.
- `src/content.js` adds the views counter and download button to each post's action bar, built from X's own CSS classes so hover colours and spacing match. As a fallback it also hides any post that renders X's "Ad" label.
- `src/background.js` saves videos with Chrome's downloads API.

Nothing is sent anywhere. There's no server, no analytics and no tracking: everything happens in your browser. The only permissions are `storage` (your toggles) and `downloads` (saving videos).

## Notes

- Posts from before December 2022 have no view count on X, so they show none.
- X changes its web app often. If something breaks, please [open an issue](../../issues).

## License

[MIT](LICENSE)
