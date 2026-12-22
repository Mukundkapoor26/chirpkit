# Privacy policy

_Last updated: December 22, 2026_

Chirpkit is a browser extension that changes how x.com looks and adds a few tools to it. It is open source: every line of code is public on GitHub.

## What it collects

Nothing. Chirpkit has no server, no analytics, no tracking and no ads. The developer never receives any data from you.

## What it does with your data, on your device

- **Reads the data x.com already loads in your browser** (posts, view and bookmark counts, video links, ad and paid-partnership flags) so it can show views and bookmark counts, hide ads and add the download and image buttons.
- **Makes requests to x.com on your behalf, using your existing x.com session**, only when you use these features:
  - **Account country:** looks up the "Account based in" country of authors on screen, using X's own "About this account" request. Results are cached on your device for up to 30 days.
  - **Bookmark export:** pages through your bookmarks using X's own bookmarks request and saves the file to your computer.
- **Downloads video files** from X's video servers (video.twimg.com) when you click the download button.
- **Reads captions** from X's video servers (video.twimg.com): it checks whether the videos on screen have captions, and loads them when you open a transcript. You can switch this off in the popup.
- **Stores your settings** with Chrome's storage (synced by Chrome if you use Chrome Sync) and the country cache in local storage.

None of this data is sent anywhere other than x.com and X's own media servers, and nothing is shared with or sold to anyone.

## Permissions

- `storage`: saves your switches and the country cache.
- `downloads`: saves videos you choose to download.
- Access to `x.com` and `twitter.com`: needed to change those pages.

## This website

The extension collects nothing. This website (chirpkit.online) uses Google Analytics to count visits and see which pages people read. Google Analytics sets cookies and receives your IP address, browser and pages viewed. You can block it with any ad blocker or Google's opt-out add-on: https://tools.google.com/dlpage/gaoptout

## Contact

Open an issue at https://github.com/Mukundkapoor26/chirpkit/issues

Chirpkit is not affiliated with, endorsed by or sponsored by X Corp.
