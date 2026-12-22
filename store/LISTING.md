# Chrome Web Store submission: Chirpkit 1.3.0

Everything the developer console asks for, in order. Files are in this repo.

## 1. Package

Upload `dist/chirpkit-1.3.0.zip` (Build → Package → Upload new package).

## 2. Store listing

**Title** (comes from the manifest): Chirpkit: X (Twitter) View Counts, Ad Blocker & Video Downloader

**Summary** (comes from the manifest): See view counts on X (Twitter) again. Hide ads, download videos, export bookmarks and save tweets as images. Free and open source.

**Description:**

```
X stopped showing view counts on the web. Chirpkit brings the view count back on every tweet, right after likes, exactly where it used to be. It also shows how many people bookmarked each post, hides ads and paid partnerships, and adds a video downloader, video transcripts, a tweet-to-image tool and a bookmark exporter.

Free, open source, no account and no tracking.

WHAT CHIRPKIT DOES ON X (TWITTER)

👁 View counts are back
See how many views every post has, in your home feed, on profiles, in replies and on the post page, including photo, GIF and video posts. The count uses X's own icon and style, so it looks like it never left.

🔖 Bookmark counts
The bookmark button shows how many people saved the post, and updates when you bookmark it yourself.

🚫 Ad blocker for X
Promoted tweets are removed from your timeline before they show up, on any plan, with no Premium needed. Posts marked as a paid partnership fold into a thin strip, and you can open one with Show.

⬇ Twitter video and image downloader
A download button sits next to Share on every video, GIF and photo. One click saves the best-quality MP4 or the full-size photos straight to your Downloads folder.

💬 X video transcript
Videos that X has captions for get a transcript button. Read along beside the video, click any line to jump to it, then copy the text or save it as TXT or SRT.

🖼 Save a tweet as an image
Turn any post into a clean card that looks exactly like X, in light, dim or dark, with or without the stats. Copy it or download a sharp PNG for slides, threads and newsletters.

📥 Export Twitter bookmarks
Export your last 20, 100, 500 or all bookmarks as CSV, Markdown or JSON, with the text, author, date, stats and media links. Cancel or save early at any time.

🌍 Account country
A small flag next to the @handle shows where an account is based, using X's own "Account based in" info. Flags fill in as you scroll (X allows about 50 lookups every 15 minutes) and are remembered for 30 days.

HOW TO USE IT
1. Add Chirpkit to Chrome.
2. Open x.com. View counts and bookmark counts show up on their own.
3. Click the Chirpkit icon to switch any feature on or off. Changes apply to your open X tab right away.

FAQ
• How do I see views on X again? Install Chirpkit and refresh x.com. The views number appears right after likes on every post.
• Does it work on Twitter.com too? Yes, on x.com, twitter.com and pro.x.com.
• Do I need X Premium to hide ads? No. Chirpkit hides promoted posts on free accounts too.
• Is my data safe? Chirpkit has no server, no analytics and no tracking. Everything runs in your browser on x.com, and it never sees your password.

PRIVATE AND OPEN SOURCE
The full source code is on GitHub: https://github.com/Mukundkapoor26/chirpkit
Website: https://chirpkit.online

Chirpkit is an independent project and is not affiliated with, endorsed by or sponsored by X Corp. X and Twitter are trademarks of X Corp.
```

**Category:** Social Networking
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
Chirpkit improves the X (x.com) website: it restores view and bookmark counts on posts and adds related reading and saving tools (hide ads and paid partnerships, download videos, read video transcripts, save a post as an image, export bookmarks, show the account's country), each with its own switch.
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
