(() => {
  const $=id=>document.getElementById(id);
  const node=(tag,cl,t)=>{const e=document.createElement(tag);e.className=cl;e.textContent=t;return e;};
  let range=CommunityLoot.rangeFrom(new URLSearchParams(location.search));
  const rangeUI=CommunityLoot.makeRangeForm(range,next=>{
    range=next;
    const u=new URL(location.href);CommunityLoot.writeRange(u.searchParams,range);history.replaceState(history.state,'',u);void refresh();
  });
  $('community-levels').append(rangeUI.form);
  let serial=0,timer,controller;
  const plural=(n,word)=>n+' '+word+(Number(n)===1?'':'s');
  const tip=node('aside','community-tip','');tip.id='community-tip';tip.hidden=true;tip.setAttribute('role','tooltip');document.body.append(tip);
  let tipButton,tipTimer;
  const previews=new Map();
  function hideTip(){clearTimeout(tipTimer);tipButton?.removeAttribute('aria-describedby');tipButton=null;tip.hidden=true;}
  function preview(btn,name){
    hideTip();tipButton=btn;
    tipTimer=setTimeout(async()=>{
      const building=$('cb').value,level=range,zone=$('cz')?.value||'',key=JSON.stringify([name,building,level,zone]);let result=previews.get(key);
      try{if(!result||Date.now()-result.at>60000){result={at:Date.now(),data:await CommunityLoot.search(name,building,level,undefined,true,zone)};previews.set(key,result);}}
      catch{return;}
      if(tipButton!==btn||!btn.isConnected)return;
      tip.replaceChildren(node('h3','',name),node('p','',CommunityLoot.rangeLabel(range)));
      const rankedZones=result.data.zones?.filter(x=>x.hits>0)||[];
      for(const r of (rankedZones.length?rankedZones:result.data.locations.filter(x=>x.hits>0)).slice(0,5)){
        const row=node('div','rate','');row.append(node('span','',r.district||r.building),node('b','',CommunityLoot.percent(r)),node('span','',r.hits+'/'+r.runs));tip.append(row);
      }
      for(const r of result.data.sightings||[])tip.append(node('p','sub',r.building+' · '+plural(r.units,'unit')+' observed during play'));
      btn.setAttribute('aria-describedby',tip.id);tip.hidden=false;const b=btn.getBoundingClientRect(),t=tip.getBoundingClientRect();
      tip.style.left=Math.max(8,Math.min(b.left,innerWidth-t.width-8))+'px';tip.style.top=Math.max(8,Math.min(b.bottom+5,innerHeight-t.height-8))+'px';
    },180);
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip();});addEventListener('resize',hideTip);
  function choices(id,title,names){const el=$(id);if(!el)return;const old=el.value;el.replaceChildren(new Option(title,''));for(const v of names)el.add(new Option(v,String(v)));el.value=old;}
  function rateRow(r,label){
    const row=node('div','rate','');row.append(node('span','',label),node('strong','',CommunityLoot.percent(r)),node('small','',r.hits+' / '+plural(r.runs,'mission')+' · '+plural(r.units,'unit')));return row;
  }
  let rendered='';
  async function refresh(quiet=false){
    if(quiet!==true)hideTip();
    const token=++serial;controller?.abort();controller=new AbortController();
    const term=$('cq').value.trim();
    if(quiet!==true)$('community-status').textContent='Checking community reports…';
    try{
      const zone=$('cz')?.value||'';
      const data=await CommunityLoot.search(term,$('cb').value,range,controller.signal,$('cx').checked,zone);if(token!==serial)return;
      const signature=JSON.stringify([term,zone,$('cb').value,range,$('cx').checked,data]);
      if(quiet===true&&signature===rendered)return;
      rendered=signature;previews.clear();hideTip();
      choices('cb','All buildings',[...new Set(data.facets.map(f=>f.building))].sort());
      choices('cz','All zones',data.districts||[]);
      $('community-status').textContent=plural(data.reports,'complete report')+' for these filters.';
      const rows=$('community-rates');rows.replaceChildren();
      if(term){
        if($('cx').checked && Array.isArray(data.topPlaces)){
          rows.append(node('h3','','Top reported places'),CommunityLoot.placeList(data.topPlaces,range));
        }
        if(Array.isArray(data.zones)){
          rows.append(node('h3','','Find rate by zone'));
          if(!data.zones.length)rows.append(node('p','sub','No complete reports with a known zone for these filters yet.'));
          for(const r of data.zones)rows.append(rateRow(r,r.district));
          if(data.unknownDistrictReports)rows.append(node('p','sub',plural(data.unknownDistrictReports,'complete report')+' with the zone unrecorded · '+data.unknownDistrictHits+' with a matching find.'));
        }
        rows.append(node('h3','','Find rate by building'));
        if(!data.locations.length)rows.append(node('p','sub','No complete reports for these filters yet.'));
        for(const r of data.locations)rows.append(rateRow(r,r.building));
      }
      if(data.sightings?.length){
        rows.append(node('h3','','Observed during play'));
        for(const r of data.zoneSightings||[])rows.append(node('p','sub',r.district+' · '+plural(r.missions,'partial mission')+' with a matching pickup'));
        for(const r of data.sightings){const row=node('div','rate','');row.append(node('span','',r.building),node('strong','',plural(r.units,'unit')),node('small','',plural(r.missions,'partial mission')));rows.append(row);}
      }
      const results=$('community-names');results.replaceChildren();
      $('community-items-title').textContent=term?'Matching finds':'Items found by players';
      for(const i of data.items){const b=node('button','chip',i.name);b.onpointerenter=e=>{if(e.pointerType!=='touch')preview(b,i.name);};b.onfocus=()=>preview(b,i.name);b.onblur=b.onpointerleave=hideTip;b.onclick=()=>{$('cq').value=i.name;$('cx').checked=true;void refresh();};results.append(b);}
      if(!data.items.length)results.append(node('p','sub',term?'No matching item has been reported yet.':'The first completed report will populate this index.'));
    }catch(e){if(token!==serial||e.name==='AbortError')return;rendered='';$('community-status').textContent='Community search is temporarily unavailable.';$('community-rates').replaceChildren();$('community-names').replaceChildren();}
  }
  $('cq').value=new URLSearchParams(location.search).get('item')||'';
  $('cx').checked=new URLSearchParams(location.search).get('exact')==='1';
  for(const id of ['cq','cz','cb','cx'])$(id)?.addEventListener('input',()=>{serial++;controller?.abort();clearTimeout(timer);timer=setTimeout(refresh,180);});
  $('community-refresh').onclick=()=>void refresh();window.addEventListener('salvage-submitted',()=>void refresh());
  void refresh();
  setInterval(()=>{if(!document.hidden&&!tipButton)void refresh(true);},8000);
})();
