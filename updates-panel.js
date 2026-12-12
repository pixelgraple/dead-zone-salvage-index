(() => {
  'use strict';
  if (location.protocol !== 'chrome-extension:' || !globalThis.chrome?.runtime?.id) return;
  const byId = id => document.getElementById(id);
  const toggle = byId('updatesToggle');
  const panel = byId('updatePanel');
  const button = byId('checkUpdate');
  const installed = chrome.runtime.getManifest().version;
  byId('installedVersion').textContent = 'Installed ' + installed;
  let busy = false;
  let state = {};

  function render() {
    const {release, checked, error, retryAfter} = state;
    // GitHub tags are normalized to numeric browser versions by the worker.
    const canonical = version => version.replace(/(?:\.0)+$/, '');
    const diff = release ? canonical(release.version).localeCompare(canonical(installed), 'en', {numeric: true}) : 0;
    const update = diff > 0;
    toggle.hidden = false;
    toggle.classList.toggle('available',update);
    toggle.textContent = update ? 'Update available' : 'Updates';
    const link = byId('releaseDownload');
    link.hidden = !update;
    if (update) {
      link.href = release.zip || release.page;
      link.textContent = release.zip ? 'Download ' + release.version + ' ZIP' : 'View ' + release.version + ' release';
    } else link.removeAttribute('href');
    const status = update ? 'Version ' + release.version + ' is available.' :
      diff < 0 ? 'Latest stable release: ' + release.version + '. Your installed version is newer.' :
      release ? 'You have the latest stable version.' : 'Waiting for the first update check.';
    byId('updateMessage').textContent = busy ? 'Checking GitHub…' : error ? [error, update ? status : ''].filter(Boolean).join(' ') : status;
    const formatTime = time => new Date(time).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
    byId('checkTime').textContent = (checked ? 'Last checked ' + formatTime(checked) + '. ' : '') +
      (retryAfter > Date.now() ? 'Try again after ' + formatTime(retryAfter) + '.' : 'Checks hourly while the browser is running.');
    button.disabled = busy;
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.updateState) {
      state = changes.updateState.newValue || {};
      render();
    }
  });
  chrome.storage.local.get('updateState').then(value => { state = value.updateState || {}; render(); }).catch(() => render());
  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) panel.scrollIntoView({block: 'nearest'});
  });
  button.addEventListener('click', async () => {
    busy = true;
    render();
    try {
      const result = await chrome.runtime.sendMessage({type: 'check-stable-release'});
      if (result) state = result;
    } catch {
      state = {...state, error: 'Reopen the extension to check for updates.'};
    } finally {
      busy = false;
      render();
    }
  });
  byId('reloadFiles').addEventListener('click', () => chrome.runtime.reload());
})();
