/* The field guide and popup share the same item-level range table. */
'use strict';
const MissionRolls = (() => {
  const local=typeof LootJournal!=='undefined';
  const key=name=>name.trim().replace(/\s+/g,' ').replace(/’/g,"'").toLowerCase();
  const equipment=new Map(MATERIALS.filter(x=>['Weapon','Gear','Clothing'].includes(x.type)).map(x=>[key(x.name),x.name]));
  const prefixes=new Set(ITEM_MODIFIERS.map(key));
  function base(name){
    const words=key(name).split(' '),ends=new Set([0]);
    for(let i=0;i<words.length;i++){
      if(!ends.has(i))continue;
      const hit=equipment.get(words.slice(i).join(' '));
      if(hit)return hit;
      for(let j=i+1;j<words.length&&j<=i+8;j++){
        if(prefixes.has(words.slice(i,j).join(' ')))ends.add(j);
      }
    }
    return name;
  }
  function el(tag,cls='',text=''){
    const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;
  }
  function action(label,fn,cls='roll-link'){
    const node=el('button',cls,label);node.type='button';node.onclick=fn;return node;
  }
  function printed(field,n){
    return (field.bonus&&n>0?'+':'')+String(n).replace('-','−')+(field.unit==='s'?' s':field.unit);
  }
  let journal,current,sourceChoice;
  if(local){
    const channel=new BroadcastChannel('salvage-missions');
    channel.onmessage=e=>{
      if(e.data==='saved'||e.data==='imported')journal=null;
      if(current?.panel.isConnected && (e.data==='submitted'||e.data==='saved'||e.data==='imported'))current.refresh();
    };
  }
  async function mine(name) {
    journal??=LootJournal.localRolls().then(rows=>RollStats.summarize(rows)).catch(e=>{journal=null;throw e;});
    const all=await journal;
    return all.filter(g=>key(g.name)===key(name)||key(base(g.name))===key(name));
  }
  async function shared(name,signal){
    const url=new URL(CommunityLoot.endpoint);
    url.searchParams.set('view','rolls');url.searchParams.set('item',name);
    const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal});
    if(!res.ok)throw Error('Unavailable');
    const data=await res.json();
    if(!Array.isArray(data.groups))throw Error('Rolls unavailable');
    return data.groups;
  }
  function ranges(groups,box,expanded){
    const {stats,drops}=RollStats.combine(groups);
    const rows=Object.keys(RollStats.fields).filter(k=>Object.hasOwn(stats,k));
    const table=el('table','roll-table');
    table.setAttribute('aria-label','Observed minimum and maximum per stat');
    const head=table.createTHead().insertRow();
    for(const label of ['Stat','Min','Max','Seen']){
      const th=el('th','',label);th.scope='col';head.append(th);
    }
    const body=table.createTBody();
    for(const k of rows){
      const stat=stats[k],field=RollStats.fields[k],row=body.insertRow();
      const th=el('th','',field.label);th.scope='row';row.append(th);
      if(stat.count===1){
        const value=el('td','roll-once',printed(field,stat.min));value.colSpan=2;
        value.title='One observed value';row.append(value);
      }else{
        row.append(el('td','roll-min',printed(field,stat.min)),el('td','roll-max',printed(field,stat.max)));
      }
      row.append(el('td','roll-count',String(stat.count)));
    }
    box.append(table);
    if(rows.length>6){
      const more=action('',()=>{expanded.value=!expanded.value;toggle();});
      const toggle=()=>{
        table.classList.toggle('roll-short',!expanded.value);
        more.textContent=expanded.value?'Show fewer stats ↑':'Show all '+rows.length+' stats ↓';
        more.setAttribute('aria-expanded',String(expanded.value));
      };
      toggle();box.append(more);
    }
    const note=drops===1?'One drop so far. More finds will show how the rolls vary.':
      'Observed values only. Each row counts cards showing that stat. The game may roll outside these ranges.';
    box.append(el('p','base-note',note));
  }
  function render(item,compact,range,icon){
    current?.stop();current=null;
    if(!equipment.has(key(item.name)) && !item.communityOnly)return null;
    const panel=el('section','roll-card base-card '+(compact?'base-compact':'detail-section'));
    const head=el('div','base-heading'),title=el(compact?'h3':'h2','','Mission rolls');
    title.prepend(icon);head.append(title);
    const sources=el('div','roll-sources');
    const body=el('div','roll-body');
    const tabs=new Map();
    let source=local?(sourceChoice||'mine'):'shared',itemLevel,groups,selected='',unbounded=false;
    let serial=0,controller,timer;
    const expanded={value:false};
    if(local){
      for(const [id,label] of [['mine','Mine'],['shared','Community']]){
        const button=action(label,()=>{source=sourceChoice=id;selected='';refresh();},'roll-tab');
        tabs.set(id,button);sources.append(button);
      }
    }else sources.append(el('span','roll-caption','Community'));
    head.append(sources);panel.append(head,body);
    const footer=el('div','roll-foot');
    if(local){
      const settings=el('a','','Sharing settings ↗');
      settings.href='field-log.html#sharing';settings.target='_blank';settings.rel='noopener';
      footer.append(settings);
    }else footer.append(el('span','','Complete mission reports'));
    footer.append(action('Refresh',()=>{journal=null;refresh();}));
    panel.append(footer);
    function draw(){
      const levels=new Map();
      for(const g of groups){
        const n=g.itemLevel;
        if(!unbounded && range?.kind==='item' && (n<Number(range.min||1)||n>Number(range.max||200)))continue;
        levels.set(n,(levels.get(n)||0)+g.drops);
      }
      body.replaceChildren();
      if(!levels.size){
        if(groups.length){
          body.append(el('p','base-note','No rolls in the selected item levels.'),action('Show all item levels',()=>{unbounded=true;draw();}));
        }else{
          const empty=source==='mine'?'No rolls saved for this item. Leave the mission report open until the loot scan finishes.':'No shared rolls for this item yet.';
          body.append(el('p','base-note',empty));
          if(local && source==='mine')body.append(action('Check community rolls →',()=>tabs.get('shared').click()));
        }
        return;
      }
      if(!levels.has(itemLevel))itemLevel=[...levels].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0][0];
      const choices=groups.filter(g=>g.itemLevel===itemLevel).sort((a,b)=>b.drops-a.drops||a.name.localeCompare(b.name));
      const controls=el('div','roll-controls');
      const choose=(title,values,value,onChange)=>{
        const label=el('label','',title),select=el('select');
        for(const [text,id] of values)select.add(new Option(text,id));
        select.value=value;select.title=select.selectedOptions[0]?.text||'';
        select.onchange=()=>{onChange(select.value);draw();body.querySelectorAll('select')[title==='Item level'?0:1]?.focus({preventScroll:true});};
        label.append(select);controls.append(label);
      };
      const count=n=>n+(n===1?' drop':' drops');
      choose('Item level',[...levels].sort((a,b)=>b[0]-a[0]).map(([n,total])=>['Lv. '+n+' · '+count(total),n]),itemLevel,v=>{itemLevel=Number(v);selected='';});
      const id=g=>JSON.stringify([g.name,g.quality]);
      const title=g=>g.name+(g.quality?' · '+g.quality:'');
      if(!choices.some(g=>id(g)===selected))selected='';
      if(choices.length>1){
        choose('Variant',[['All variants',''],...choices.map(g=>[title(g)+' · '+count(g.drops),id(g)])],selected,v=>{selected=v;});
      }else{
        const label=el('div','roll-only','Variant');label.append(el('strong','',title(choices[0])));controls.append(label);
      }
      body.append(controls);
      if(choices.length>1&&!selected)body.append(el('p','roll-hint','Includes '+choices.length+' variants. Pick one to isolate its rolls.'));
      ranges(selected?choices.filter(g=>id(g)===selected):choices,body,expanded);
    }
    function stop(){serial++;controller?.abort();clearTimeout(timer);}
    function refresh(){
      stop();
      const generation=serial;
      for(const [k,b] of tabs)b.setAttribute('aria-pressed',String(k===source));
      const pending=el('p','base-note','Checking '+(source==='mine'?'your reports':'community reports')+'…');
      pending.setAttribute('role','status');body.replaceChildren(pending);
      timer=setTimeout(async()=>{
        if(!panel.isConnected)return;
        controller=new AbortController();
        try{
          const data=source==='mine'?await mine(item.name):await shared(item.name,AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]));
          if(generation!==serial)return;
          groups=data;draw();
        }catch{
          if(generation===serial)body.replaceChildren(el('p','base-note',source==='mine'?'Couldn’t read this browser’s reports. Try refreshing.':'Community rolls are unavailable. Try refreshing.'));
        }
      },source==='mine'?0:180);
    }
    current={panel,stop,refresh};refresh();return panel;
  }
  return {render,base};
})();

