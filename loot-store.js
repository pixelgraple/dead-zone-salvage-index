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
  async function sharingSetting(name){
    const database=await db();
    return new Promise((resolve,reject)=>{
      const q=database.transaction('meta').objectStore('meta').get(name);
      q.onsuccess=()=>resolve(q.result===true);q.onerror=()=>reject(q.error);
    });
  }
  const districtSharing=()=>sharingSetting('shareDistricts');
  const itemLevelSharing=()=>sharingSetting('shareItemLevels');
  const rollSharing=()=>sharingSetting('shareRolls');
  const setItemLevelSharing=enabled=>setSharing('shareItemLevels',enabled);
  const setRollSharing=enabled=>setSharing('shareRolls',enabled);
  async function setSharing(name,enabled){
    const database=await db();
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['meta','outbox'],'readwrite'),meta=tx.objectStore('meta');
      if(name==='shareRolls' && enabled){
        const q=meta.get('shareItemLevels');
        q.onsuccess=()=>{if(q.result===true)meta.put(true,name);else tx.abort();};
      }else meta.put(enabled===true,name);
      if(!enabled){
        // Remove queued optional data too. Re-enabling only covers future reports.
        meta.put(false,'shareRolls');
        const q=tx.objectStore('outbox').openCursor();
        q.onsuccess=()=>{
          const c=q.result;if(!c)return;
          const entry=c.value;
          delete entry.rolls;
          if(name==='shareItemLevels' && entry.itemLevels){
            delete entry.itemLevels;
            entry.items=entry.items.map(({name,quantity})=>({name,quantity}));
          }
          c.update(entry);c.continue();
        };
      }
      tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error);
    });
  }
  const cardLevel=RollStats.level;
  // A compact local projection keeps images and descriptions out of popup queries.
  // Keyed by the same report ID, including old and imported complete reports.
  const rollKey=id=>['rolls-v1',id];
  async function localRolls(){
    const database=await db();
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['meta','reports'],'readwrite');
      const meta=tx.objectStore('meta'),reports=tx.objectStore('reports'),rows=[];
      const q=reports.openKeyCursor();
      q.onsuccess=()=>{
        const c=q.result;if(!c)return;
        const k=rollKey(c.primaryKey),cached=meta.get(k);
        cached.onsuccess=()=>{
          if(cached.result){rows.push(...cached.result);c.continue();return;}
          const full=reports.get(c.primaryKey);
          full.onsuccess=()=>{
            const cards=RollStats.extract(full.result.items);
            rows.push(...cards);meta.put(cards,k);c.continue();
          };
        };
      };
      tx.oncomplete=()=>resolve(rows);tx.onabort=tx.onerror=()=>reject(tx.error);
    });
  }
  function sharedItems(items,includeLevels){
    const groups=new Map();
    for(const i of items){
      const itemLevel=includeLevels?cardLevel(i):null;
      const id=JSON.stringify([i.name,itemLevel]);
      if(!groups.has(id))groups.set(id,{name:i.name,quantity:0,...(itemLevel && {itemLevel})});
      groups.get(id).quantity+=i.quantity;
    }
    return [...groups.values()];
  }
  function enqueue(tx,payload,district){
    const setting=tx.objectStore('meta').get('shareDistricts');
    setting.onsuccess=()=>tx.objectStore('outbox').put(setting.result===true?{...payload,district}:payload);
  }
  async function setDistrictSharing(enabled){
    const database=await db();
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['meta','reports','outbox'],'readwrite');
      tx.objectStore('meta').put(enabled===true,'shareDistricts');
      if(enabled===true){
        const out=tx.objectStore('outbox'),cursor=tx.objectStore('reports').openCursor();
        cursor.onsuccess=()=>{
          const c=cursor.result;if(!c)return;
          const {publicReceipt:receipt,district}=c.value;
          if(receipt&&district){
            const old=out.get(receipt);
            old.onsuccess=()=>out.put({...old.result,receipt,district});
          }
          c.continue();
        };
      }
      tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(tx.error||Error('Could not save zone sharing.'));
    });
  }
  async function pickups(r){
    if(!r || !/^pickup-[a-f0-9-]{36}$/.test(r.id) || !text(r.district) || !text(r.building) || !whole(r.level,1,200) ||
      !Array.isArray(r.events)||!r.events.length||r.events.length>100||r.events.some(e=>!e||!/^\d{1,6}$/.test(e.slot)||
        !text(e.name,160)||!whole(e.quantity,1,100000)))throw Error('Invalid pickup.');
    const database=await db(), receipt=await receiptFor(database,r.id);
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['drafts','reports','outbox','meta'],'readwrite'),drafts=tx.objectStore('drafts');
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
          enqueue(tx,{receipt,building:r.building,level:r.level,revision:draft.revision,
            items:[...totals].map(([name,quantity])=>({name,quantity}))},r.district);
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
    const cards=RollStats.extract(r.items);
    return new Promise((resolve,reject)=>{
      const tx=database.transaction(['reports','outbox','drafts','meta'],'readwrite'),store=tx.objectStore('reports');
      if(contribute&&r.tracked)tx.objectStore('drafts').delete(r.id);
      let added=false;
      function publish(old){
        if(!contribute || old?.publicReceipt)return old?.publicReceipt;
        const setting=tx.objectStore('meta').get('shareItemLevels');
        setting.onsuccess=()=>{
          const levels=setting.result===true;
          const data={receipt,building:r.building,level:r.level,items:sharedItems(r.items,levels),...(levels && {itemLevels:true})};
          if(!levels||!cards.length){enqueue(tx,data,r.district);return;}
          const share=tx.objectStore('meta').get('shareRolls');
          share.onsuccess=()=>{
            if(share.result===true)data.rolls=cards;
            enqueue(tx,data,r.district);
          };
        };
        return receipt;
      }
      function keep(old){if(contribute&&!old.publicReceipt&&old.fingerprint===fingerprint)store.put({...old,publicReceipt:publish(old)});}
      const byId=store.get(r.id);
      byId.onsuccess=()=>{if(byId.result){keep(byId.result);return;}
        const byContent=store.index('fingerprint').getAll(fingerprint);
        byContent.onsuccess=()=>{
          const untracked=byContent.result.find(old=>!old.tracked);
          if(byContent.result.length && !r.tracked){keep(byContent.result[0]);return;}
          if(untracked && r.tracked){store.delete(untracked.id);tx.objectStore('meta').delete(rollKey(untracked.id));}
          tx.objectStore('meta').put(cards,rollKey(r.id));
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
  function rates(reports,term,field='building'){
    const groups=new Map();
    for(const r of reports){if(!r[field])continue;const place=key(r[field]);let g=groups.get(place);
      if(!g){g={[field]:r[field],hits:0,runs:0,units:0};groups.set(place,g);}
      g.runs++;
      const found=r.items.filter(i=>matches(i,term));if(found.length)g.hits++;
      g.units+=found.reduce((sum,i)=>sum+i.quantity,0);
    }
    return [...groups.values()].sort((a,b)=>b.hits/b.runs-a.hits/a.runs||b.runs-a.runs||a[field].localeCompare(b[field]));
  }
  function matches(i,term){return key(i.name).includes(key(term));}
  return {format,validate,resource,full,save,pickups,all,rates,matches,db,archiveKey,districtSharing,setDistrictSharing,itemLevelSharing,setItemLevelSharing,cardLevel,rollSharing,setRollSharing,localRolls};
})();
