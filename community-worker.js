'use strict';
let drainingCommunity,requested=false;
function queueCommunity(){
  requested=true;
  if(!drainingCommunity)drainingCommunity=(async()=>{
    while(requested){requested=false;await flushCommunity();}
  })().finally(()=>{drainingCommunity=null;});
  return drainingCommunity;
}
async function flushCommunity(){
  const db=await LootJournal.db();
  const pending=await new Promise((resolve,reject)=>{
    const req=db.transaction('outbox').objectStore('outbox').getAll(null,24);
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  for(const payload of pending){
    if(globalThis.canRecordLoot && !await canRecordLoot())return;
    const outbound={...payload};
    if(!await LootJournal.districtSharing())delete outbound.district;
    if(outbound.itemLevels && !await LootJournal.itemLevelSharing()){
      delete outbound.itemLevels;
      outbound.items=outbound.items.map(({name,quantity})=>({name,quantity}));
    }
    if(outbound.rolls && (!outbound.itemLevels || !await LootJournal.rollSharing()))delete outbound.rolls;
    let res;
    if(outbound.items || outbound.district){
      const send=()=>fetch(CommunityLoot.endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json'},body:JSON.stringify(outbound),signal:AbortSignal.timeout(10000)});
      try{
        res=await send();
        // Optional fields must never prevent a normal find-rate contribution.
        if(outbound.rolls && [413,422].includes(res.status)){
          delete outbound.rolls;
          if(globalThis.canRecordLoot && !await canRecordLoot())return;
          if(!await LootJournal.districtSharing())delete outbound.district;
          if(!await LootJournal.itemLevelSharing()){
            delete outbound.itemLevels;
            outbound.items=outbound.items.map(({name,quantity})=>({name,quantity}));
          }
          res=await send();
        }
      }catch{return;}
      if(!res.ok){if(res.status!==422)return;console.warn('Unsupported mission data excluded from community results.');}
      else{const ack=await res.json().catch(()=>null);if(typeof ack?.saved!=='boolean')return;}
    }
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(['outbox','meta'],'readwrite');
      const store=tx.objectStore('outbox'),q=store.get(payload.receipt);
      q.onsuccess=()=>{
        const queued=q.result;
        if(!queued || queued.revision!==payload.revision || Boolean(queued.items)!==Boolean(payload.items))return;
        if(!queued.district || queued.district===outbound.district){
          store.delete(payload.receipt);
          return;
        }
        // A player can enable zone sharing while a building-only upload is in flight.
        const sharing=tx.objectStore('meta').get('shareDistricts');
        sharing.onsuccess=()=>{
          if(sharing.result===true)requested=true;
          else store.delete(payload.receipt);
        };
      };
      tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error);
    });
    if(res?.ok){const c=new BroadcastChannel('salvage-missions');c.postMessage('submitted');c.close();}
  }
  if(pending.length===24)requested=true;
}
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='salvage-outbox')queueCommunity().catch(console.warn);});
chrome.runtime.onMessage.addListener((m,sender)=>{
  if(m?.type==='district-sharing-changed' && sender.id===chrome.runtime.id && sender.url?.split('?')[0]===chrome.runtime.getURL('field-log.html'))void queueCommunity().catch(console.warn);
});
async function startCommunity(){if(!await chrome.alarms.get('salvage-outbox'))await chrome.alarms.create('salvage-outbox',{periodInMinutes:3});await queueCommunity();}
startCommunity().catch(console.warn);
