// Chirpkit: background service worker. Saves videos with chrome.downloads.
chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== 'x-utility-download' || !Array.isArray(msg.urls)) return;
  const user = String(msg.user || 'x').replace(/[^\w.-]/g, '_');
  const id = String(msg.id || Date.now()).replace(/\D/g, '');
  msg.urls.forEach((url, i) => {
    if (!/^https:\/\/video\.twimg\.com\//.test(url)) return;
    const suffix = msg.urls.length > 1 ? `_${i + 1}` : '';
    chrome.downloads.download({
      url,
      filename: `Chirpkit/${user}_${id}${suffix}.mp4`,
      conflictAction: 'uniquify',
    });
  });
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get({ views: true, hideAds: true, hidePaid: false, download: true, card: true, country: false }, (s) => chrome.storage.sync.set(s));
});
