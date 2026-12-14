(() => {
  const $=id=>document.getElementById(id), tip=$('item-tip');
  const node=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
  const title=s=>s===s.toUpperCase()?s.toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase()):s;
  let reports=[],active,pinned=false,hoverTimer;
  let localRange={kind:'mission',min:'',max:''};
  const rangeUI=CommunityLoot.makeRangeForm(localRange,r=>{localRange=r;render();});
  $('local-levels').append(rangeUI.form);
  function hide(){clearTimeout(hoverTimer);active?.removeAttribute('aria-describedby');active=null;pinned=false;tip.hidden=true;}
  function later(){clearTimeout(hoverTimer);if(!pinned)hoverTimer=setTimeout(hide,160);}
  function place(){
    if(!active||tip.hidden)return;
    tip.style.maxHeight='';
    const r=active.getBoundingClientRect(), t=tip.getBoundingClientRect();
    const right=r.right+16+t.width<=innerWidth,left=r.left>=t.width+16;
    const x=right?r.right+8:left?r.left-t.width-8:r.left+(r.width-t.width)/2;
    let y=r.top;
    if(!right&&!left){
      const above=r.top-16,below=innerHeight-r.bottom-16;
      const room=Math.max(60,above,below);
      tip.style.maxHeight=room+'px';
      y=above>below?r.top-8-Math.min(room,t.height):r.bottom+8;
    }
    tip.style.left=Math.max(8,Math.min(x,innerWidth-t.width-8))+'px';
    tip.style.top=Math.max(8,Math.min(y,innerHeight-tip.offsetHeight-8))+'px';
  }
  function show(b,i,r){
    if(pinned && b!==active)return;
    clearTimeout(hoverTimer);active?.removeAttribute('aria-describedby');active=b;b.setAttribute('aria-describedby',tip.id);
    const h=node('h3','',i.name);if(i.color)h.style.color=i.color;
    const header=node('div','tip-head');header.append(node('span','',i.type),node('span','',i.extra.join(' · ')));
    const body=node('div','tip-body');if(i.image){const img=node('img','card-art');img.alt='';img.src=i.image;body.append(img);}
    const lines=[...i.body];
    if(lines[1]==='DMG PER SECOND'){
      const d=node('div','tip-dps',lines.shift()+' ');d.append(node('small','',lines.shift()));body.append(d);
      if(/Damage$/i.test(lines[0]||''))body.append(node('p','tip-note',lines.shift()));
    }
    const detail=node('div'), stats=node('dl','tip-stats');
    const flush=()=>{if(stats.children.length){detail.append(stats.cloneNode(true));stats.replaceChildren();}};
    for(let j=0;j<lines.length;j++){
      const line=lines[j],v=lines[j+1];
      if(/^[\p{L}][\p{L} ()/.-]{1,36}$/u.test(line)&&v&&/^[+−-]?\d+(?:[.,]\d+)?(?:\s*(?:%|sec|s|m|kg))?$/i.test(v)){
        const row=node('div');row.append(node('dt','',line),node('dd','',v));stats.append(row);j++;
      }else{flush();detail.append(node('p','tip-note'+(/STORAGE FULL/i.test(line)?' full':''),line));}
    }flush();
    tip.replaceChildren(h,header,body,detail,node('div','tip-origin',title(r.district)+' · '+title(r.building)+' · Level '+r.level+' · '+i.quantity+' found'));
    const roll=RollStats.parse(i);
    if(roll){
      const link=node('a','tip-roll','Compare level '+roll.itemLevel+' rolls ↗');
      link.href='finder.html?'+new URLSearchParams({rollItem:roll.name,levelType:'item',minLevel:roll.itemLevel,maxLevel:roll.itemLevel})+'#rolls';
      link.target='_blank';link.rel='noopener';tip.append(link);
    }
    tip.hidden=false;place();
  }
  function tile(i,r){
    const b=node('button','slot');b.type='button';if(i.image){const img=node('img');img.alt='';img.loading='lazy';img.src=i.image;b.append(img);}
    b.append(node('span','',i.name));if(i.quantity>1)b.append(node('b','','×'+i.quantity));
    b.onpointerenter=e=>{if(e.pointerType!=='touch')show(b,i,r);};b.onpointerleave=later;b.onfocus=()=>show(b,i,r);b.onblur=later;
    b.onclick=()=>{if(pinned&&active===b){hide();return;}hide();show(b,i,r);pinned=true;};return b;
  }
  function rollStatus(box,report){
    const n=RollStats.extract(report.items).length;
    if(!n)return;
    const row=node('div','report-rolls'),label=node('span','');
    const action=node('button','','Share this report’s rolls');action.type='button';
    const count=k=>k+' equipment '+(k===1?'card':'cards');
    const shared=k=>{label.textContent=count(k)+' confirmed by the community index';action.hidden=true;};
    action.hidden=true;row.append(label,action);box.append(row);
    let serial=0;
    row.refresh=async()=>{
      const tick=++serial;
      action.hidden=true;label.textContent=count(n)+' saved locally';
      if(!report.publicReceipt)return;
      try{
        const db=await LootJournal.db();
        const tx=db.transaction(['meta','outbox']);
        const query=(table,key)=>new Promise((resolve,reject)=>{
          const q=tx.objectStore(table).get(key);
          q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
        });
        const [status,queued]=await Promise.all([query('meta',['roll-status',report.publicReceipt]),query('outbox',report.publicReceipt)]);
        if(tick!==serial)return;
        if(status?.count>0){shared(status.count);return;}
        if(queued?.items){label.textContent+=' · upload pending';return;}
        if(status?.levels===false){label.textContent+=' · item levels weren’t shared';return;}
        if(!status)label.textContent+=' · sharing unconfirmed';
        action.hidden=!rolls.checked||rolls.disabled;
      }catch{label.textContent+=' · status unavailable';}
    };
    action.onclick=async()=>{
      if(!confirm('Send numeric rolls from all '+count(n)+' in this mission to the public index? This only fills a missing set. Images and full cards stay local.'))return;
      ++serial;action.disabled=true;
      try{
        const ack=await chrome.runtime.sendMessage({type:'share-saved-rolls',id:report.id});
        if(ack?.count)shared(ack.count);
        else label.textContent=ack?.error||'No confirmation received. Try again.';
      }catch{label.textContent='No confirmation received. You can safely retry.';}
      finally{action.disabled=false;}
    };
    void row.refresh();
  }
  function refreshReceipts(){document.querySelectorAll('.report-rolls').forEach(row=>void row.refresh());}
  function render(){
    hide();const t=$('term').value.trim(),b=$('building').value,z=$('district').value;
    const bounded=CommunityLoot.active(localRange),itemRange=bounded&&localRange.kind==='item';
    const within=n=>n!=null&&n>=Number(localRange.min||1)&&n<=Number(localRange.max||200);
    let filtered=reports.filter(r=>(!z||r.district===z)&&(!b||r.building===b)&&(!bounded||itemRange||within(r.level)));
    if(itemRange){
      filtered=filtered.flatMap(r=>{
        const items=r.items.filter(i=>within(LootJournal.cardLevel(i)));
        const hasHit=items.some(i=>LootJournal.matches(i,t));
        const unknown=r.items.some(i=>LootJournal.matches(i,t)&&LootJournal.cardLevel(i)==null);
        return !hasHit&&unknown?[]:[{...r,items}];
      });
    }
    const odds=$('odds');odds.replaceChildren();
    if(t&&filtered.length){
      for(const field of ['district','building']){
        odds.append(node('h2','',field==='district'?'Find rate by zone':'Find rate by building'));
        for(const s of LootJournal.rates(filtered,t,field)){
          const row=node('div','rate');row.append(node('span','',title(s[field])),node('strong','',CommunityLoot.percent(s)),node('small','',s.hits+' / '+s.runs+' runs · '+s.units+' units'));odds.append(row);
        }
      }
    }
    const found=filtered.filter(r=>(!t&&!itemRange)||r.items.some(i=>LootJournal.matches(i,t)));$('total').textContent=found.length+' of '+reports.length;
    const list=$('runs');list.replaceChildren();
    if(!found.length){list.append(node('p','empty-log',reports.length?'No recorded missions match these filters.':'Your first completed mission report will appear here.'));return;}
    for(const [index,r] of found.entries()){
      const box=node('details','run'), head=node('summary');
      head.append(node('strong','',title(r.building)+' · Level '+r.level),node('span','sub',title(r.district)+' · '+new Date(r.ended).toLocaleString()+' · '+r.reportedCount+' loot entries'));
      box.append(head);
      let built=false;
      function populate(){if(built)return;built=true;
        rollStatus(box,itemRange?reports.find(full=>full.id===r.id):r);
        const items=r.items.filter(i=>!t||LootJournal.matches(i,t));
        for(const isResource of [false,true]){const set=items.filter(i=>LootJournal.resource(i)===isResource);if(!set.length)continue;
          if(isResource)box.append(node('p','resource-title','Resource stacks'));
          const group=node('div','drops');for(const i of set)group.append(tile(i,r));box.append(group);
        }if(!r.items.length)box.append(node('p','sub','No items found.'));
      }
      box.ontoggle=()=>{if(box.open)populate();};if(index===0){box.open=true;populate();}list.append(box);
    }
  }
  async function reload(){reports=await LootJournal.all();
    for(const [id,base] of [['district','All zones'],['building','All buildings']]){
      const sel=$(id),old=sel.value;sel.replaceChildren(new Option(base,''));const vals=[...new Set(reports.map(r=>r[id]))].sort((a,b)=>a.localeCompare(b));
      for(const v of vals)sel.add(new Option(title(String(v)),String(v)));sel.value=vals.map(String).includes(old)?old:'';
    }$('export').disabled=!reports.length;render();
  }
  for(const id of ['term','district','building'])$(id).addEventListener('input',render);
  $('term').value=new URLSearchParams(location.search).get('item')||'';
  tip.onpointerenter=()=>clearTimeout(hoverTimer);tip.onpointerleave=later;
  document.addEventListener('pointerdown',e=>{if(!tip.contains(e.target)&&!e.target.closest('.slot'))hide();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});
  addEventListener('resize',place);document.addEventListener('scroll',place,true);
  const note=s=>{$('notice').textContent=s;};
  const share=$('share-districts');
  const levels=$('share-item-levels');
  const rolls=$('share-rolls');
  async function refreshSettings(){
    const [levelOn,rollOn]=await Promise.all([LootJournal.itemLevelSharing(),LootJournal.rollSharing()]);
    levels.checked=levelOn;rolls.checked=levelOn&&rollOn;
    levels.disabled=false;rolls.disabled=!levelOn;
    $('roll-state').textContent=rolls.checked?'Roll sharing on · new complete scans':'Roll sharing off · new rolls stay local';
    $('roll-state').classList.toggle('sharing-on',rolls.checked);
    refreshReceipts();
  }
  refreshSettings().catch(e=>note(e.message));
  levels.onchange=rolls.onchange=async e=>{
    levels.disabled=rolls.disabled=true;
    try{
      if(e.target===levels)await LootJournal.setItemLevelSharing(levels.checked);
      else await LootJournal.setRollSharing(rolls.checked);
    }catch{note('Could not save the sharing setting. Check item levels and try again.');}
    finally{refreshSettings().catch(e=>note(e.message));}
  };
  LootJournal.districtSharing().then(enabled=>{share.checked=enabled;share.disabled=false;}).catch(e=>note(e.message));
  share.onchange=async()=>{
    share.disabled=true;
    try{await LootJournal.setDistrictSharing(share.checked);await chrome.runtime.sendMessage({type:'district-sharing-changed'}).catch(()=>{});}
    catch(e){share.checked=!share.checked;note(e.message);}
    finally{share.disabled=false;}
  };
  $('import').onclick=()=>$('file').click();$('file').onchange=async e=>{try{
    const f=e.target.files[0];if(!f)return;if(f.size>64*1024*1024)throw Error('Choose a file smaller than 64 MB.');
    const data=JSON.parse(await f.text());if(data.format!==LootJournal.format||!Array.isArray(data.reports))throw Error('Choose a Salvage Index field log.');
    data.reports.forEach(LootJournal.validate);let count=0;for(const r of data.reports)if(await LootJournal.save(r))count++;
    const channel=new BroadcastChannel('salvage-missions');channel.postMessage('imported');channel.close();
    await reload();note(count+' new mission reports imported.');
  }catch(error){note(error.message);}finally{e.target.value='';}};
  $('export').onclick=()=>{const a=node('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({format:LootJournal.format,reports})],{type:'application/json'}));a.download='Salvage-Index-field-log.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);};
  new BroadcastChannel('salvage-missions').onmessage=e=>{if(e.data==='submitted'){refreshReceipts();window.dispatchEvent(new Event('salvage-submitted'));}else reload().catch(err=>note(err.message));};
  reload().catch(e=>note(e.message));
})();
