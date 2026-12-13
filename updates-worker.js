'use strict';
importScripts('assets/revive-rolls.js','loot-store.js','community.js','community-worker.js','loot-worker.js');

const repo = 'pixelgraple/dead-zone-salvage-index';
const endpoint = 'https://api.github.com/repos/' + repo + '/releases/latest';
const github = 'https://github.com/' + repo + '/releases/';
const alarmName = 'check-stable-release';
const hour = 60 * 60 * 1000;
const installed = chrome.runtime.getManifest().version;
let pending;

function compareVersions(a, b) {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] || 0) - (right[i] || 0);
    if (diff) return diff;
  }
  return 0;
}

function stableRelease(data) {
  const tag = data.tag_name;
  if (data.draft !== false || data.prerelease !== false || typeof tag !== 'string' ||
      !/^v?\d{1,5}(?:\.\d{1,5}){1,3}$/.test(tag) || !Array.isArray(data.assets)) {
    throw new Error('Unexpected release metadata.');
  }
  const version = tag.replace(/^v/, '');
  const name = 'Dead-Zone-Salvage-Index-' + version + '.zip';
  const url = github + 'download/' + tag + '/' + name;
  const hasZip = data.assets.some(asset => asset.name === name && asset.state === 'uploaded' && asset.browser_download_url === url);
  return {version, page: github + 'tag/' + tag, zip: hasZip ? url : null};
}

async function setBadge(state) {
  const available = state.release && compareVersions(state.release.version, installed) > 0;
  await chrome.action.setBadgeText({text: available ? 'NEW' : ''});
  if (available) await chrome.action.setBadgeBackgroundColor({color: '#ce1c22'});
  await chrome.action.setTitle({title: available ? 'Salvage Index ' + state.release.version + ' is available' : 'Open Dead Zone Salvage Index'});
}

async function runCheck(trigger) {
  const {updateState: previous = {}} = await chrome.storage.local.get('updateState');
  const now = Date.now();
  // An hourly alarm stays on schedule even if someone recently checked by hand.
  if ((previous.retryAfter || 0) > now || (trigger === 'startup' && now - (previous.attempt || 0) < hour)) {
    await setBadge(previous);
    return previous;
  }
  const state = {...previous, attempt: now, retryAfter: 0, error: ''};
  try {
    const response = await fetch(endpoint, {
      credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(12000), headers: {Accept: 'application/vnd.github+json'}
    });
    if (response.status === 429 || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')) {
      const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000;
      const retrySeconds = Number(response.headers.get('retry-after'));
      state.retryAfter = Math.max(now + 60000, reset || 0, now + (retrySeconds > 0 ? retrySeconds * 1000 : 0));
      state.error = 'GitHub temporarily limited update checks.';
    } else {
      if (!response.ok) throw new Error('GitHub returned ' + response.status);
      state.release = stableRelease(await response.json());
      state.checked = now;
    }
  } catch {
    state.error = 'Couldn’t check GitHub. Item searches still work offline.';
  }
  await chrome.storage.local.set({updateState: state});
  await setBadge(state);
  return state;
}

function check(trigger = 'startup') {
  if (!pending) pending = runCheck(trigger).finally(() => { pending = undefined; });
  return pending;
}

async function ensureAlarm() {
  if (!await chrome.alarms.get(alarmName)) {
    await chrome.alarms.create(alarmName, {delayInMinutes: 60, periodInMinutes: 60});
  }
}

chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === alarmName) check('alarm').catch(console.error);
});
chrome.runtime.onStartup.addListener(() => check().catch(console.error));
chrome.runtime.onInstalled.addListener(() => check().catch(console.error));
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || message?.type !== 'check-stable-release') return;
  check('manual').then(respond, () => respond({error: 'Update check unavailable. Reopen the extension and try again.'}));
  return true;
});
// When a distribution channel has already staged an update, let the browser apply it.
chrome.runtime.onUpdateAvailable.addListener(() => chrome.runtime.reload());
ensureAlarm().catch(console.error);
