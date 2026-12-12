'use strict';
const LootJournal = (() => {
  const format='salvage-missions-v1';
  const text=(s,max=180)=>typeof s==='string' && s.length>0 && s.length<=max;
  const whole=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  const list=(v,n)=>Array.isArray(v)&&v.length<=n&&v.every(s=>text(s,1200));
  const resource=i=>/^resources?$/i.test(i.type);
  const full=i=>i.body.some(s=>/\(storage full\)/i.test(s));
  const key=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
  function validate(r){
    if(!r||!text(r.id)||!text(r.building)||!text(r.district)||!whole(r.level,1,999)||!whole(r.ended,1,8640000000000000)||
       !whole(r.reportedCount,0,1000)||!Array.isArray(r.items)||r.items.length>1000)throw Error('Incomplete mission report.');
    for(const i of r.items){
      if(!i||!text(i.name)||!text(i.type)||!whole(i.quantity,1,1000000)||!list(i.extra,8)||!list(i.body,120)||
        (i.image && (typeof i.image!=='string'||i.image.length>80000||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(i.image)))||
        (i.color && !/^rgb\(\d{1,3}, ?\d{1,3}, ?\d{1,3}\)$/.test(i.color)))throw Error('Invalid item card.');
    }
    if(r.items.filter(i=>!resource(i)).length!==r.reportedCount)throw Error('Loot grid and summary counts differ.');
    return r;
  }
  let opening;
  function db(){
    if(!opening)opening=new Promise((resolve,reject)=>{
      const req=indexedDB.open('salvage-field-log',3);
      req.onupgradeneeded=e=>{if(e.oldVersion<1){const s=req.result.createObjectStore('reports',{keyPath:'id'});s.createIndex('fingerprint','fingerprint');}
        if(e.oldVersion<2){req.result.createObjectStore('outbox',{keyPath:'receipt'});const meta=req.result.createObjectStore('meta');meta.put(crypto.randomUUID(),'namespace');}
        if(e.oldVersion<3)req.result.createObjectStore('drafts',{keyPath:'id'});};
      req.onsuccess=()=>{const database=req.result;database.onversionchange=()=>{database.close();opening=null;};resolve(database);};req.onerror=()=>{opening=null;reject(req.error);};
    });
    return opening;
  }
  async function receiptFor(database,id,archive=false){
    const namespace=await new Promise((resolve,reject)=>{const req=database.transaction('meta').objectStore('meta').get('namespace');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(archive?id:namespace+'/'+id));
    return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function pickups(r){
    if(!r || !/^pickup-[a-f0-9-]{36}$/.test(r.id) || !text(r.district) || !text(r.building) || !whole(r.level,1,200) ||
      !Array.isArray(r.events)||!r.events.length||r.events.length>100||r.events.some(e=>!e||!/^\d{1,6}$/.test(e.slot)||
        !text(e.name,160)||!whole(e.quantity,1,100000)))throw Error('Invalid pickup.');
    const database=await db(), receipt=await receiptFor(database,r.id);
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['drafts','reports','outbox'],'readwrite'),drafts=tx.objectStore('drafts');
      const closed=tx.objectStore('reports').get(r.id);
      closed.onsuccess=()=>{
        if(closed.result)return;
        const q=drafts.get(r.id);q.onsuccess=()=>{
          const draft=q.result||{id:r.id,district:r.district,building:r.building,level:r.level,revision:0,slots:{}};
          if(draft.district!==r.district||draft.building!==r.building||draft.level!==r.level){tx.abort();return;}
          let changed=false;
          for(const {slot,name,quantity} of r.events){
            const old=draft.slots[slot];
            if(old?.name===name&&old.quantity===quantity)continue;
            draft.slots[slot]={name,quantity};changed=true;
          }
          if(!changed)return;
          draft.revision++;drafts.put(draft);
          const totals=new Map();
          for(const {name,quantity} of Object.values(draft.slots))totals.set(name,(totals.get(name)||0)+quantity);
          tx.objectStore('outbox').put({receipt,building:r.building,level:r.level,revision:draft.revision,
            items:[...totals].map(([name,quantity])=>({name,quantity}))});
        };
      };
      tx.oncomplete=()=>resolve(true);tx.onerror=tx.onabort=()=>reject(tx.error||Error('Could not store pickups.'));
    });
  }
  async function save(r,contribute=false){
    validate(r);
    const shape=[key(r.district),key(r.building),r.level,r.reportedCount,r.items.map(i=>[i.name,i.quantity,i.extra,i.body])];
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(shape)));
    const fingerprint=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
    const database=await db();
    // Rich archived reports can be recognized across copies. Small/empty reports
    // need a per-profile namespace so unrelated players' returns stay distinct.
    const richArchive=!r.tracked && new Set(r.items.map(i=>i.name)).size>=12 && r.items.filter(i=>i.body.includes('DMG PER SECOND')).length>=2;
    const receipt=await receiptFor(database,richArchive?archiveKey(r):(r.tracked?r.id:fingerprint),richArchive);
    const totals=new Map();for(const i of r.items)totals.set(i.name,(totals.get(i.name)||0)+i.quantity);
    const payload={receipt,building:r.building,level:r.level,items:[...totals].map(([name,quantity])=>({name,quantity}))};
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['reports','outbox','drafts'],'readwrite'),store=tx.objectStore('reports');
      if(contribute&&r.tracked)tx.objectStore('drafts').delete(r.id);
      let added=false;
      function publish(old){
        if(!contribute || old?.publicReceipt)return old?.publicReceipt;
        tx.objectStore('outbox').put(payload);return receipt;
      }
      function keep(old){if(contribute&&!old.publicReceipt)store.put({...old,publicReceipt:publish(old)});}
      const byId=store.get(r.id);
      byId.onsuccess=()=>{if(byId.result){keep(byId.result);return;}
        const byContent=store.index('fingerprint').getAll(fingerprint);
        byContent.onsuccess=()=>{
          const untracked=byContent.result.find(old=>!old.tracked);
          if(byContent.result.length && !r.tracked){keep(byContent.result[0]);return;}
          if(untracked && r.tracked)store.delete(untracked.id);
          store.add({...r,tracked:r.tracked===true,fingerprint,publicReceipt:publish(untracked)});added=!untracked;
        };
      };
      tx.oncomplete=()=>resolve(added);tx.onerror=tx.onabort=()=>reject(tx.error||Error('Report storage failed.'));
    });
  }
  function archiveKey(r){
    const entries=r.items.map(i=>[i.name,i.quantity,i.extra,i.body.includes('DMG PER SECOND')?i.body:[]]);
    return 'archived-return/1/'+JSON.stringify([key(r.district),key(r.building),r.level,entries]);
  }
  async function all(){const database=await db();return new Promise((resolve,reject)=>{
    const q=database.transaction('reports').objectStore('reports').getAll();q.onsuccess=()=>resolve(q.result.sort((a,b)=>b.ended-a.ended));q.onerror=()=>reject(q.error);
  });}
  function rates(reports,term){
    const groups=new Map();
    for(const r of reports){const building=key(r.building);let g=groups.get(building);
      if(!g){g={building:r.building,hits:0,runs:0,units:0};groups.set(building,g);}
      g.runs++;
      const found=r.items.filter(i=>matches(i,term));if(found.length)g.hits++;
      g.units+=found.reduce((sum,i)=>sum+i.quantity,0);
    }
    return [...groups.values()].sort((a,b)=>b.hits/b.runs-a.hits/a.runs||b.runs-a.runs||a.building.localeCompare(b.building));
  }
  function matches(i,term){return key(i.name).includes(key(term));}
  return {format,validate,resource,full,save,pickups,all,rates,matches,db,archiveKey};
})();
