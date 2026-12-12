'use strict';
async function attachToOpenGames(){
  const tabs=await chrome.tabs.query({url:'https://game.deadzonegame.net/*'});
  for(const tab of tabs)await chrome.scripting.executeScript({target:{tabId:tab.id},files:['loot-reader.js','live-pickups.js','loot-collector.js']}).catch(()=>{});
}
chrome.runtime.onInstalled.addListener(async()=>{
  if((await chrome.scripting.getRegisteredContentScripts({ids:['salvage-reader']})).length)
    await chrome.scripting.unregisterContentScripts({ids:['salvage-reader']});
  if(!globalThis.canRecordLoot || await canRecordLoot())await attachToOpenGames();
});
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(sender.id!==chrome.runtime.id||!sender.tab||sender.frameId!==0||sender.origin!=='https://game.deadzonegame.net')return;
  if(message?.type==='pickup-tab'){reply({tab:sender.tab.id});return;}
  const live=message?.type==='save-live-pickups';
  if(!live&&message?.type!=='save-mission-report')return;
  (live?LootJournal.pickups(message.record):LootJournal.save(message.record,true)).then(()=>{
    const channel=new BroadcastChannel('salvage-missions');channel.postMessage('saved');channel.close();
    reply({ok:true});void queueCommunity().catch(console.warn);
  },e=>reply({ok:false,error:e.message}));return true;
});
