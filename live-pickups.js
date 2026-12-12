/* Read the local scavenge HUD. A pickup has its own toast for about ten seconds. */
globalThis.SalvagePickups ??= (() => {
  const cards=new WeakMap();
  const key=s=>s.trim().toUpperCase();
  const same=(a,b)=>a&&b&&key(a.district)===key(b.district)&&key(a.building)===key(b.building)&&a.level===b.level;
  let storageKey,history=[],sending=false,plan;
  const persist=()=>sessionStorage.setItem(storageKey,JSON.stringify(history));
  function textRows(stage){
    const walker=document.createTreeWalker(stage,NodeFilter.SHOW_TEXT);
    const rows=[];
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      const value=node.nodeValue.trim();
      if(value)rows.push({value,field:node.parentElement});
    }
    return rows;
  }
  function toast(field){
    for(let el=field;el&&el.id!=='flashWrapper';el=el.parentElement){
      if(el.children.length===3 && el.lastElementChild.contains(field) &&
        el.children[0].querySelector('svg,canvas') && el.children[1].querySelector('canvas'))return el;
    }
    return null;
  }
  async function flush(){
    if(sending)return;
    sending=true;
    try{
      for(const run of history){
        const entries=Object.entries(run.pending);
        if(!entries.length)continue;
        const events=entries.slice(0,100).map(([slot,e])=>({slot,...e}));
        const {id,building,district,level}=run;
        const result=await chrome.runtime.sendMessage({type:'save-live-pickups',record:{id,building,district,level,events}});
        if(!result?.ok)return;
        for(const [slot,value] of entries.slice(0,100))if(run.pending[slot]===value)delete run.pending[slot];
        persist();
      }
    }catch{/* A reloaded worker receives the same queued slots on the next tick. */}
    finally{sending=false;}
  }
  function sample(){
    if(!chrome.runtime?.id){clearInterval(timer);return;}
    if(!storageKey)return;
    void flush();
    const stage=document.getElementById('flashWrapper');
    if(!stage)return;
    const text=stage.textContent;
    if(text.includes('TRAVEL TO ')&&!text.includes('INFECTED HORDE')){
      const rows=(stage.innerText||'').split('\n').map(s=>s.trim());
      const title=rows.map(s=>/^TRAVEL TO (.+?) [-–] (.+)$/.exec(s)).find(Boolean);
      const level=rows.map(s=>/^LEVEL (\d+)$/i.exec(s)).find(Boolean);
      if(title&&level)plan={district:title[1],building:title[2],level:+level[1]};
    }
    if(!text.includes('INFECTED HORDE')||!text.includes('TASKS')||text.includes('MISSION REPORT'))return;
    const rows=textRows(stage);
    const h=rows.findIndex((r,i)=>r.value==='INFECTED HORDE'&&r.field.checkVisibility()&&/^LVL\s+\d+$/.test(rows[i+1]?.value||'')&&/^LVL\s+\d+$/.test(rows[i-2]?.value||''));
    if(h<4)return;
    const place=/^(.+?) [-–] (.+)$/.exec(rows[h-1].value);
    if(!place)return;
    const loc={district:place[1],building:place[2],level:Number(rows[h+1].value.split(/\s+/)[1])};
    if(plan&&key(plan.district)===key(loc.district)&&key(plan.building)===key(loc.building))loc.level=plan.level;
    const idx=rows.slice(0,h-3).findLastIndex(r=>/^\d+\s*\/\s*\d+$/.test(r.value)&&r.field.checkVisibility());
    if(idx<0)return;
    const count=parseInt(rows[idx].value,10),now=Date.now();
    let run=history.at(-1);
    if(plan||!same(run,loc)||run.returned||count<run.count){
      run={...loc,id:'pickup-'+crypto.randomUUID(),count,sequence:0,pending:{},observed:{},last:now};
      history.push(run);history=history.filter((r,i)=>i>=history.length-60||Object.keys(r.pending).length);
      plan=null;persist();
    }
    if(run.count!==count||now-run.last>1500){run.count=count;run.last=now;persist();}
    let changed=false;
    for(const {field} of rows.slice(idx+1,h-3)){
      const el=toast(field);
      if(!el)continue;
      const label=el.lastElementChild.textContent.trim();
      if(!label||label==='NOTHING FOUND'||label.length>170)continue;
      let item=cards.get(el);
      if(!item||item.text!==label){cards.set(el,{text:label,since:now});continue;}
      if(now-item.since<500||item.saved)continue;
      const match=/^(?:(\d+)\s+[x×]\s+)?(.+)$/i.exec(label);
      if(!match||!/[a-z]/i.test(match[2])||/^\d+\s*[x×]$/i.test(label))continue;
      const quantity=Number(match[1]||1),name=match[2];
      if(quantity<1||quantity>100000)continue;
      if(el.dataset.salvageRun!==run.id){
        el.dataset.salvageRun=run.id;el.dataset.salvageSlot=String(++run.sequence);
      }
      const slot=el.dataset.salvageSlot;
      if(run.observed[slot]?.name!==name||run.observed[slot]?.quantity!==quantity){
        run.pending[slot]=run.observed[slot]={name,quantity};changed=true;
      }
      item.saved=true;
    }
    if(changed){persist();void flush();}
  }
  function identify(summary,box,items){
    if(!summary||!storageKey)return null;
    if(box.dataset.salvagePickupRun)return box.dataset.salvagePickupRun;
    if(box.dataset.salvageMission)return null;
    const last=history.at(-1);
    let run;
    if(same(last,summary)&&!last.returned&&Date.now()-last.last<12000){
      run=last;
    }else if(items){
      const actual=new Map();
      for(const i of items){const n=key(i.name);actual.set(n,(actual.get(n)||0)+i.quantity);}
      const candidates=history.filter(r=>{
        if(r.complete||!same(r,summary)||(r.reportCount!=null&&r.reportCount!==summary.reportedCount))return false;
        const found=new Map();
        for(const i of Object.values(r.observed)){const n=key(i.name);found.set(n,(found.get(n)||0)+i.quantity);}
        return found.size>0&&[...found].every(([n,q])=>(actual.get(n)||0)>=q);
      });
      if(candidates.length===1)run=candidates[0];
    }
    if(!run)return null;
    run.returned=true;run.reportCount=summary.reportedCount;
    box.dataset.salvagePickupRun=run.id;persist();return run.id;
  }
  function completed(id){const run=history.find(r=>r.id===id);if(run){run.complete=true;persist();}}
  const timer=setInterval(sample,220);
  chrome.runtime.sendMessage({type:'pickup-tab'}).then(r=>{
    if(!Number.isInteger(r?.tab))return;
    storageKey='salvage-pickups-1/tab-'+r.tab;
    try{history=JSON.parse(sessionStorage.getItem(storageKey)||'[]');}catch{history=[];}
    sample();
  }).catch(()=>{});
  return {identify,completed};
})();
