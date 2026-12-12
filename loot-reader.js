/* Read only the rendered mission report and its native item tooltips. */
globalThis.SalvageReport ??= (() => {
  const frame = () => document.getElementById('flashWrapper');
  const visible = e => !!e?.isConnected && e.checkVisibility({opacityProperty:true, visibilityProperty:true});
  const lines = e => (e?.innerText || '').split(/\n/).map(s => s.trim()).filter(Boolean);
  const leaf = (box, text) => [...(box?.querySelectorAll('div') || [])].find(e => !e.children.length && e.textContent.trim() === text && visible(e));
  function report() {
    const title = leaf(frame(), 'MISSION REPORT');
    const box = title?.parentElement?.parentElement;
    return box && ['SUMMARY','LOOT','SURVIVORS'].every(label => leaf(box,label)) ? box : null;
  }
  function summary(box) {
    const rows = lines(box);
    const loc = rows.findIndex(s => /^.+?\s[-–]\s.+/.test(s) && !/damage/i.test(s));
    const where = loc >= 0 && /^(.+?)\s[-–]\s(.+)$/.exec(rows[loc]);
    const lvl = where && /^LVL\s+(\d+)$/i.exec(rows[loc+1] || '');
    const count = rows.map(s => /^x\s*(\d+)\s+LOOT ITEMS?$/i.exec(s)).find(Boolean);
    if (!where || !lvl || !count || rows.some(s => /loot unknown until returned/i.test(s))) return null;
    return {district:where[1],building:where[2],level:Number(lvl[1]),reportedCount:Number(count[1])};
  }
  const tilePath = 'path[d="M0 0h48v48h-48Z"]';
  function grid(box) {
    const tile = box?.querySelector(tilePath);
    for (let p=tile?.parentElement; p && p!==box; p=p.parentElement) {
      if (p.children.length >= 6 && [...p.children].every(s=>s.querySelector(':scope > .dz-nomouse canvas') && s.querySelector(tilePath))) return p;
    }
    return null;
  }
  function card() {
    const banner = [...(frame()?.querySelectorAll('canvas[width="958"][height="42"]') || [])].find(c => {
      const p=c.closest('.dz-nomouse');
      return p && visible(p) && p.children[1]?.contains(c) && lines(p.children[1]).length >= 2;
    });
    return banner?.closest('.dz-nomouse');
  }
  function hover(target,rect) {
    const init={bubbles:true,clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2,buttons:0,pointerType:'mouse'};
    target.dispatchEvent(new PointerEvent('pointermove',init));
    target.dispatchEvent(new MouseEvent('mousemove',init));
  }
  function click(label) {
    const rect=label.getBoundingClientRect(), x=rect.left+rect.width/2,y=rect.top+rect.height/2;
    const hit=document.elementFromPoint(x,y);
    if(!hit || !label.parentElement.parentElement.contains(hit))return false;
    const init={bubbles:true,clientX:x,clientY:y,button:0,pointerType:'mouse'};
    hover(hit,rect);
    for (const [type,C,buttons] of [['pointerdown',PointerEvent,1],['mousedown',MouseEvent,1],['pointerup',PointerEvent,0],['mouseup',MouseEvent,0],['click',MouseEvent,0]]) {
      hit.dispatchEvent(new C(type,{...init,buttons}));
    }
    return true;
  }
  function until(check,timeout=1600) {
    return new Promise(resolve=>{
      const end=performance.now()+timeout;
      function poll(){const val=check();if(val||performance.now()>=end)resolve(val||null);else setTimeout(poll,30);}
      poll();
    });
  }
  async function scan(box,valid) {
    const parent=grid(box);
    if(!parent)throw Error('Loot grid has not loaded.');
    const title=leaf(box,'MISSION REPORT');
    const neutral=title.getBoundingClientRect();
    const slots=[];
    for(const cell of parent.children){
      const art=cell.querySelectorAll(':scope > .dz-nomouse canvas');
      if(art.length!==2 || art[0].width!==64)throw Error('Unrecognized loot slot.');
      if(art[1].width===0 && art[1].height===0)continue;
      if(art[1].width!==64 || art[1].height!==64)throw Error('Loot artwork is still loading.');
      const quantity=Number(cell.innerText.trim()||1);
      if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('Stack changed.');
      slots.push({hit:cell.querySelector(tilePath),art:art[1],rect:art[1].getBoundingClientRect(),quantity});
    }
    const copies=document.createElement('div');
    copies.inert=true;
    copies.setAttribute('aria-hidden','true');
    copies.style.cssText='position:fixed;left:-10000px;top:0;width:600px;opacity:0;pointer-events:none;contain:layout style paint';
    const check=()=>{if(!valid()||!parent.isConnected)throw Error('Report changed.');};
    let popup;
    try{
      for(const slot of slots){
        check();
        const oldBody=popup?.children[2];
        // The loot grid replaces the details inside ONE reusable card synchronously.
        // Only its first appearance needs the game's delayed on-screen rollover.
        if(!popup){
          hover(title,neutral);
          if(card()&&!await until(()=>!card()))throw Error('Tooltip did not clear.');
          check();
        }
        hover(slot.hit,slot.rect);
        if(!oldBody || !popup.children[2] || popup.children[2]===oldBody){
          // A different renderer or an identical card may require a native rollover.
          // Clear first so a leftover card can never be attributed to the next slot.
          if(oldBody){
            hover(title,neutral);
            if(card()&&!await until(()=>!card()))throw Error('Tooltip did not clear.');
            check();
            hover(slot.hit,slot.rect);
          }
          popup=await until(card);
          check();
        }
        if(!popup?.children[2])throw Error('Item card unavailable.');
        copies.append(popup.cloneNode(true));
      }
      check();
      // Read all the text in one layout, preserving the game's line breaks even
      // for cards prepared offscreen. The game can discard its originals now.
      if(!slots.length)return [];
      document.body.append(copies);
      return slots.map(({art,quantity},index)=>{
        const copy=copies.children[index], header=copy.children[1];
        const [name,type,...extra]=lines(header);
        if(!name||!type)throw Error('Incomplete item card.');
        const amount=/\s+x\s+(\d+)$/i.exec(name);
        if(amount&&Number(amount[1])!==quantity)throw Error('Stack changed.');
        const body=[...copy.children].slice(2).flatMap(lines);
        const titleEl=[...header.querySelectorAll('div')].find(e=>!e.children.length&&e.textContent.trim()===name);
        let image='';
        try{image=art.toDataURL('image/png');}catch{/* Cross-origin artwork may be unavailable. */}
        return {name:amount?name.slice(0,amount.index):name,type,quantity,extra,body,image,color:titleEl?.style.color||''};
      });
    }finally{
      copies.remove();
      if(valid()&&parent.isConnected)hover(title,neutral);
    }
  }
  return {report,summary,grid,scan,click,leaf,until};
})();
