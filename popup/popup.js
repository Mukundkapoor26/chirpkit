const DEFAULTS = { views: true, hideAds: true, download: true };
chrome.storage.sync.get(DEFAULTS, (s) => {
  document.querySelectorAll('input[data-key]').forEach((input) => {
    input.checked = !!s[input.dataset.key];
    input.addEventListener('change', () => chrome.storage.sync.set({ [input.dataset.key]: input.checked }));
  });
});
