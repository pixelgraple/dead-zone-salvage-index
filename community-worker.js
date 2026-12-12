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
    let res;
    try{res=await fetch(CommunityLoot.endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(10000)});}catch{return;}
    if(!res.ok){if(res.status!==422)return;console.warn('Unsupported mission data excluded from community results.');}
    else{const ack=await res.json().catch(()=>null);if(typeof ack?.saved!=='boolean')return;}
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('outbox','readwrite'),store=tx.objectStore('outbox'),q=store.get(payload.receipt);
      q.onsuccess=()=>{if(q.result&&q.result.revision===payload.revision)store.delete(payload.receipt);};
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
    });
    if(res.ok){const c=new BroadcastChannel('salvage-missions');c.postMessage('submitted');c.close();}
  }
  if(pending.length===24)requested=true;
}
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='salvage-outbox')queueCommunity().catch(console.warn);});
async function startCommunity(){if(!await chrome.alarms.get('salvage-outbox'))await chrome.alarms.create('salvage-outbox',{periodInMinutes:3});await queueCommunity();}
startCommunity().catch(console.warn);
