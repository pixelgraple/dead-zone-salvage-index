'use strict';
const site = chrome.runtime.getManifest().optional_host_permissions[0];
const readers = ['loot-reader.js', 'live-pickups.js', 'loot-collector.js'];
globalThis.canRecordLoot = () => chrome.permissions.contains({origins: [site]});
importScripts('assets/revive-rolls.js', 'loot-store.js', 'community.js', 'community-worker.js', 'loot-worker.js');

// This registration survives worker suspensions and is limited to the game.
async function syncReaders() {
  const id = 'opted-in-loot-reader';
  const registered = (await chrome.scripting.getRegisteredContentScripts({ids: [id]})).length > 0;
  if (await canRecordLoot()) {
    if (!registered) await chrome.scripting.registerContentScripts([{id, matches: [site], js: readers, runAt: 'document_idle'}]);
  } else if (registered) {
    await chrome.scripting.unregisterContentScripts({ids: [id]});
  }
}
let syncing = Promise.resolve();
function reconcile() {
  syncing = syncing.catch(console.warn).then(syncReaders);
  return syncing;
}
chrome.permissions.onAdded.addListener(async change => {
  if (!change.origins?.includes(site)) return;
  await reconcile();
  await attachToOpenGames();
  await queueCommunity();
});
chrome.permissions.onRemoved.addListener(async change => {
  if (!change.origins?.includes(site)) return;
  try { await reconcile(); }
  finally { chrome.runtime.reload(); } // Also invalidate readers in already-open tabs.
});
reconcile().catch(console.warn);
