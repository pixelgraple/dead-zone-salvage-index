(() => {
  if(globalThis.salvageCollectorActive)return;
  globalThis.salvageCollectorActive=true;
  const R=SalvageReport;
  const version=chrome.runtime.getManifest().version;
  document.documentElement.setAttribute('data-salvage-reader',version);
  const style=document.createElement('style');
  style.textContent='html[data-salvage-scanning] #flashWrapper .dz-nomouse:has(> div:nth-child(2) canvas[width="958"][height="42"]){clip-path:inset(100%)}';
  document.head.append(style);
  const contexts=new WeakMap();
  let busy=false, epoch=0,quietUntil=0, nextCheck=0;
  for(const t of ['pointerdown','keydown'])document.addEventListener(t,e=>{
    if(e.isTrusted){epoch++;quietUntil=Date.now()+700;}
  },true);
  // Start on the first paint after the player opens the report. The interval
  // also covers returns opened by the game and background tabs.
  for(const t of ['click','keyup'])document.addEventListener(t,e=>{
    if(!e.isTrusted||!e.target.closest?.('#flashWrapper'))return;
    const action=epoch;
    requestAnimationFrame(()=>{
      if(action!==epoch||!document.getElementById('flashWrapper')?.textContent.includes('MISSION REPORT'))return;
      quietUntil=0;
      void collect();
    });
  },true);
  async function collect(){
    if(!chrome.runtime?.id || busy || Date.now()<quietUntil || Date.now()<nextCheck)return;
    const stage=document.getElementById('flashWrapper');
    if(!stage || !stage.textContent.includes('MISSION REPORT'))return;
    const box=R.report();
    if(!box)return;
    if(box.dataset.salvageVersion!==version){
      box.dataset.salvageVersion=version;
      if(box.dataset.salvageStatus!=='saved')delete box.dataset.salvageStatus;
    }
    if(box.dataset.salvageStatus==='saved')return;
    let ctx=contexts.get(box);
    if(!ctx){ctx={};contexts.set(box,ctx);}
    const current=R.summary(box);
    if(current)ctx.summary=current;
    if(current)globalThis.SalvagePickups?.identify(current,box);
    if(!current && !R.grid(box)){
      if(/loot unknown until returned/i.test(box.innerText))ctx.departure ||= crypto.randomUUID();
      return;
    }
    const stamp=epoch, valid=()=>epoch===stamp && box.isConnected && !document.querySelector('#flashWrapper .idle-gate');
    const wasGrid=!!R.grid(box);
    busy=true;
    try{
      if(!ctx.summary && wasGrid){
        if(!R.click(R.leaf(box,'SUMMARY')))return;
        ctx.summary=await R.until(()=>R.summary(box));
      }
      if(!ctx.summary||!valid())return;
      box.dataset.salvageStatus='reading';
      if(!R.grid(box)){
        if(!R.click(R.leaf(box,'LOOT'))||!await R.until(()=>R.grid(box)))throw Error('Loot tab unavailable.');
      }
      document.documentElement.setAttribute('data-salvage-scanning','');
      const started=performance.now();
      const items=await R.scan(box,valid);
      box.dataset.salvageReadMs=String(Math.round(performance.now()-started));
      const liveId=globalThis.SalvagePickups?.identify(ctx.summary,box,items);
      const id=liveId || box.dataset.salvageMission || ctx.departure || (ctx.id ||= crypto.randomUUID());
      const result=await chrome.runtime.sendMessage({type:'save-mission-report',record:{...ctx.summary,
        id,tracked:!!(liveId || box.dataset.salvageMission || ctx.departure),ended:Date.now(),items}});
      if(!result?.ok)throw Error(result?.error||'Mission could not be saved.');
      if(liveId)globalThis.SalvagePickups.completed(liveId);
      delete box.dataset.salvageReason;
      box.dataset.salvageStatus='saved';
      if(!wasGrid && !box.dataset.salvageMission && valid())R.click(R.leaf(box,'SUMMARY'));
    }catch(error){
      if(box.isConnected){ctx.attempts=(ctx.attempts||0)+1;box.dataset.salvageStatus=ctx.attempts<4?'retrying':'incomplete';box.dataset.salvageReason=error.message;}
      nextCheck=Date.now()+2000;
    }finally{document.documentElement.removeAttribute('data-salvage-scanning');busy=false;}
  }
  const timer=setInterval(()=>{if(!chrome.runtime?.id){clearInterval(timer);style.remove();return;}document.documentElement.setAttribute('data-salvage-reader',version);void collect();},900);
  document.addEventListener('salvage-read-return',()=>void collect());
})();
