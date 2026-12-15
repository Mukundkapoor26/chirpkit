const DEFAULTS = { views: true, hideAds: true, hidePaid: false, download: true, card: true, country: false };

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
        hint.hidden = false; hint.textContent = 'Open x.com in this tab first, then export.';
        hint.className = 'hint warn';
        return;
      }
      hint.hidden = false; hint.textContent = 'Exporting in your X tab. You can save early or cancel there.';
      hint.className = 'hint ok';
      document.querySelectorAll('[data-format]').forEach((b) => { b.disabled = true; });
    });
  });
});
