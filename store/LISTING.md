# Chrome Web Store submission: Chirpkit 1.2.0

Everything the developer console asks for, in order. Files are in this repo.

## 1. Package

Upload `dist/chirpkit-1.2.0.zip` (Build → Package → Upload new package).

## 2. Store listing

**Title** (comes from the manifest): Chirpkit: View Counts, Ad Blocker & Video Downloader for X

**Summary** (comes from the manifest): View and bookmark counts back on X. Hides ads and paid partnerships, downloads videos, exports bookmarks, saves posts as images.

**Description:**

```
X hid view counts on the web. Chirpkit puts them back, right after likes, exactly where they used to be, shows how many people bookmarked each post, and adds the tools X never shipped.

WHAT IT DOES
• View counts back on every post: feed, profiles, replies and the post page, including photo, GIF and video posts.
• Bookmark counts. The bookmark button shows how many people saved the post, and updates when you bookmark it.
• Hide ads on any plan. Promoted posts are removed before they show up.
• Hide paid partnerships. Posts marked as paid promotion fold into a thin strip; click Show to open one.
• Video download. A button next to Share saves the best-quality MP4 of any video or GIF.
• Save as image. Turn any post into a clean card that looks exactly like X, in light, dim or dark. Copy it or download a sharp PNG.
• Bookmark export. Export the last 20, 100, 500 or all bookmarks as CSV, Markdown or JSON, with text, author, date, stats and media links. Cancel or save early at any time.
• Account country. A flag next to the @handle from X's own "Account based in" info. Flags fill in as you browse (X allows about 50 lookups every 15 minutes) and are remembered for 30 days.

Every feature has its own switch in the popup, and changes apply to your open X tab instantly.

PRIVATE BY DESIGN
No server, no analytics, no tracking, no account. Everything runs in your browser on x.com. The code is open source: https://github.com/Mukundkapoor26/chirpkit
Website: https://chirpkit.online

Chirpkit is an independent project and is not affiliated with or endorsed by X Corp.
```

**Category:** Social Networking (or Tools)
**Language:** English

**Graphics** (in `store/out/` unless noted):
- Store icon 128×128: `icons/icon128.png`
- Screenshots 1280×800: `screenshot-1.png` … `screenshot-5.png`
- Small promo tile 440×280: `promo-small.png`
- Marquee promo tile 1400×560: `promo-marquee.png`

**Homepage URL:** https://chirpkit.online
**Official URL:** leave as None (it only lists domains verified in Google Search Console; add chirpkit.online there later if you want the "verified publisher" link)
**Support URL:** https://github.com/Mukundkapoor26/chirpkit/issues

## 3. Privacy practices

**Single purpose:**
```
Chirpkit improves the X (x.com) website: it restores view and bookmark counts on posts and adds related reading and saving tools (hide ads and paid partnerships, download videos, save a post as an image, export bookmarks, show the account's country), each with its own switch.
```

**Permission justifications:**
- `storage`: `Saves the user's on/off settings for each feature and a local cache of account countries so they aren't looked up again.`
- `downloads`: `Saves a video the user chooses to download from a post on x.com to their Downloads folder.`
- **Host permission / content scripts (x.com, twitter.com):** `The extension only works on X. Its content scripts read the post data X already sends to the page to show view counts, hide ads and paid partnerships, and add the download, save-as-image and export buttons.`

**Remote code:** No, I am not using remote code. All code is in the package.

**Data usage:** tick nothing. The extension collects and transmits no user data. Settings stay in Chrome storage; requests go only to x.com with the user's own session, as X's own page does.

Tick all three certifications (no selling data, no unrelated use, no creditworthiness use).

**Privacy policy URL:** https://chirpkit.online/privacy

## 4. Distribution

Free · Public · All regions. Then **Submit for review**.

## Review notes

- The name ends in "for X", the descriptive form Google accepts for other brands; the store images contain no X logo.
- Review usually takes a few days. If a reviewer flags the X name, rename the title to "Chirpkit: View Counts & Video Downloader" and resubmit.
