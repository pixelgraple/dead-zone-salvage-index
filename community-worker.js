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
    let res,ack;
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
      else{ack=await res.json().catch(()=>null);if(typeof ack?.saved!=='boolean')return;}
    }
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(['outbox','meta'],'readwrite');
      const store=tx.objectStore('outbox'),q=store.get(payload.receipt);
      if(ack && outbound.items && !outbound.revision && Number.isSafeInteger(ack.rollCount)){
        tx.objectStore('meta').put({count:ack.rollCount,levels:!!outbound.itemLevels},['roll-status',payload.receipt]);
      }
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
async function shareSavedRolls(id){
  const db=await LootJournal.db();
  const report=await new Promise((resolve,reject)=>{
    const q=db.transaction('reports').objectStore('reports').get(id);
    q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
  });
  if(!report?.publicReceipt)return {error:'Only previously contributed missions qualify.'};
  const receipt=report.publicReceipt,rolls=RollStats.extract(report.items);
  if(!rolls.length)return {error:'No recognized equipment rolls.'};
  if((globalThis.canRecordLoot && !await canRecordLoot())||!await LootJournal.itemLevelSharing()||!await LootJournal.rollSharing()){
    return {error:'Enable recording, Share item levels and Share item rolls first.'};
  }
  const res=await fetch(CommunityLoot.endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({receipt,rolls}),signal:AbortSignal.timeout(12000)});
  if(res.status===422)return {error:'The server could not match this report and its item levels. No rolls were added.'};
  if(!res.ok)throw Error();
  const ack=await res.json();
  if(typeof ack.saved!=='boolean'||!Number.isSafeInteger(ack.rollCount)||ack.rollCount<1)throw Error();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction('meta','readwrite');
    tx.objectStore('meta').put({count:ack.rollCount,levels:true},['roll-status',receipt]);
    tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error);
  });
  const channel=new BroadcastChannel('salvage-missions');channel.postMessage('submitted');channel.close();
  return {count:ack.rollCount,saved:ack.saved};
}
chrome.runtime.onMessage.addListener((m,sender,respond)=>{
  if(sender.id!==chrome.runtime.id||sender.url?.split(/[?#]/)[0]!==chrome.runtime.getURL('field-log.html'))return;
  if(m?.type==='district-sharing-changed')void queueCommunity().catch(console.warn);
  if(m?.type==='share-saved-rolls'&&typeof m.id==='string'&&m.id.length<=180){
    shareSavedRolls(m.id).then(respond,()=>respond({error:'Could not confirm the upload. You can safely retry.'}));
    return true;
  }
});
async function startCommunity(){if(!await chrome.alarms.get('salvage-outbox'))await chrome.alarms.create('salvage-outbox',{periodInMinutes:3});await queueCommunity();}
startCommunity().catch(console.warn);
