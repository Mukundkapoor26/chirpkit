// Chirpkit: background service worker. Saves videos with chrome.downloads.
chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== 'x-utility-download' || !Array.isArray(msg.urls)) return;
  const user = String(msg.user || 'x').replace(/[^\w.-]/g, '_');
  const id = String(msg.id || Date.now()).replace(/\D/g, '');
  msg.urls.forEach((url, i) => {
    let ext;
    if (/^https:\/\/video\.twimg\.com\//.test(url)) ext = 'mp4';
    else if (/^https:\/\/pbs\.twimg\.com\/media\//.test(url)) ext = (/[?&]format=(\w+)/.exec(url) || [])[1] || 'jpg';
    else return;
    const suffix = msg.urls.length > 1 ? `_${i + 1}` : '';
    chrome.downloads.download({
      url,
      filename: `Chirpkit/${user}_${id}${suffix}.${ext}`,
      conflictAction: 'uniquify',
    });
  });
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get({ views: true, hideAds: true, hidePaid: false, download: true, transcript: true, card: true, country: false }, (s) => chrome.storage.sync.set(s));
});

// X tabs that were already open when Chirpkit was installed or updated don't
// get the content scripts until they reload. Start Chirpkit in them now, so it
// works without a refresh. A tab where Chirpkit is already running is skipped.
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== 'install' && reason !== 'update') return;
  const cs = chrome.runtime.getManifest().content_scripts;
  let tabs = [];
  try { tabs = await chrome.tabs.query({ url: cs[0].matches }); } catch { return; }
  for (const tab of tabs) {
    if (tab.discarded || !tab.id) continue;
    try {
      // Only a live copy of Chirpkit answers; one left over from before an
      // update or reload can't, so the tab gets a fresh copy.
      const live = await chrome.tabs.sendMessage(tab.id, { type: 'xu-ping' }).catch(() => false);
      if (live) continue;
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', files: cs[0].js });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: cs[1].js });
    } catch { /* tab closed or not scriptable */ }
  }
});
