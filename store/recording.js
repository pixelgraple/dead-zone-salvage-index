'use strict';
const access = {origins: chrome.runtime.getManifest().optional_host_permissions};
const toggle = document.getElementById('toggle');
const status = document.getElementById('recording-status');
let enabled = false;
async function render() {
  enabled = await chrome.permissions.contains(access);
  toggle.textContent = enabled ? 'Turn off mission recording' : 'Enable recording and sharing';
  status.textContent = enabled ? 'Recording and sharing are on.' : 'Recording and sharing are off.';
  toggle.disabled = false;
}
toggle.addEventListener('click', async () => {
  toggle.disabled = true;
  try {
    if (enabled) await chrome.permissions.remove(access);
    else await chrome.permissions.request(access);
    await render();
  } catch {
    status.textContent = 'Reopen this page to check your game-site permission.';
    toggle.disabled = false;
  }
});
window.addEventListener('focus', render);
render();
