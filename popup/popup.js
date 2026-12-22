const DEFAULTS = { views: true, bookmarks: true, hideAds: true, hidePaid: false, download: true, transcript: true, card: true, country: false };

document.getElementById('ver').textContent = 'v' + chrome.runtime.getManifest().version;

chrome.storage.sync.get(DEFAULTS, (s) => {
  document.querySelectorAll('input[data-key]').forEach((input) => {
    input.checked = !!s[input.dataset.key];
    input.addEventListener('change', () => chrome.storage.sync.set({ [input.dataset.key]: input.checked }));
  });
});

const hint = document.getElementById('exportHint');
let limit = 0;
const limits = document.querySelectorAll('[data-limit]');
function showLimit() { limits.forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.limit) === limit))); }
chrome.storage.local.get({ 'xu-export-limit': 0 }, (s) => { limit = Number(s['xu-export-limit']) || 0; showLimit(); });
limits.forEach((b) => b.addEventListener('click', () => {
  limit = Number(b.dataset.limit);
  chrome.storage.local.set({ 'xu-export-limit': limit });
  showLimit();
}));
document.querySelectorAll('[data-format]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;
    chrome.tabs.sendMessage(tab.id, { type: 'xu-export', format: btn.dataset.format, limit }, (res) => {
      if (chrome.runtime.lastError || !res || !res.ok) {
        hint.textContent = 'Open x.com first';
        hint.className = 'hint warn';
        return;
      }
      hint.textContent = 'Running in your X tab';
      hint.className = 'hint ok';
      document.querySelectorAll('[data-format]').forEach((b) => { b.disabled = true; });
    });
  });
});

// ---------------------------------------------------------------- is Chirpkit running in this tab?
// Two things stop it silently: Chrome's site access for the extension set to
// "On click" (or a list without x.com), and an X tab that was open before
// Chirpkit was installed or updated. The popup checks both and offers the fix.
const X_SITE = /^https:\/\/(x\.com|twitter\.com|pro\.x\.com)\//;
const alertBox = document.getElementById('alert');
function showAlert(text, label, onClick) {
  document.getElementById('alertText').textContent = text;
  const btn = document.getElementById('alertBtn');
  btn.textContent = label;
  btn.onclick = onClick;
  alertBox.hidden = false;
}
(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !X_SITE.test(tab.url || '')) return;
  const origin = new URL(tab.url).origin + '/*';
  const allowed = await chrome.permissions.contains({ origins: [origin] }).catch(() => true);
  if (!allowed) {
    showAlert('Chrome is blocking Chirpkit on this site.', 'Allow', async () => {
      const ok = await chrome.permissions.request({ origins: [origin] }).catch(() => false);
      if (ok) { chrome.tabs.reload(tab.id); window.close(); }
    });
    return;
  }
  const live = await chrome.tabs.sendMessage(tab.id, { type: 'xu-ping' }).catch(() => false);
  if (!live) {
    showAlert('Chirpkit isn\'t running in this tab yet.', 'Refresh', () => { chrome.tabs.reload(tab.id); window.close(); });
  }
})();
