const SalvageFairTrade = (() => {
  'use strict';
  const storageKey = 'dz-fair-trade/v1';
  const guild = '1145726192939454568', channel = '1539078341213290576';
  const idPattern = /^\d{17,20}$/;
  const outcomes = {purchased:'Marked purchased', sold:'Reported sold', agreed:'Agreement'};
  const basisLabel = {agreed:'Agreed exchange', paid:'Reported payment', listed:'Original listing', unknown:'Final exchange undisclosed'};
  const dateLabel = {purchase:'Marked purchased', agreement:'Agreed', report:'Seller update', message:'Reported', listing:'Listed'};
  const evidenceRank = {paid:3, agreed:2, listed:1, unknown:0};
  const day = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const compare = new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  const normalize = text => text.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
    .replace(/\booooh shiny\b/g,'oooh shiny');
  const confirmed = r => r.basis === 'agreed' || r.basis === 'paid';
  const timestamp = s => typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(s) && Number.isFinite(Date.parse(s));

  function validate(raw) {
    if (raw?.version !== 1 || !timestamp(raw.asOf) || !Array.isArray(raw.trades) || raw.trades.length > 10000) throw Error('Choose a Fair Trade JSON exported by the trade catalog.');
    const ids=new Set();
    const trades=raw.trades.map(t=>{
      const valid=t && typeof t.id==='string' && /^\d{17,20}(?::[\w-]{1,50})?$/.test(t.id) && !ids.has(t.id)
        && typeof t.item==='string' && t.item.trim() && t.item.length<=500 && typeof t.terms==='string' && t.terms.length<=1500
        && Object.hasOwn(outcomes,t.status) && Object.hasOwn(basisLabel,t.basis) && Object.hasOwn(dateLabel,t.when)
        && typeof t.date==='string' && /^\d{4}-\d\d-\d\d$/.test(t.date) && Number.isFinite(Date.parse(t.date)) && new Date(t.date).toISOString().slice(0,10)===t.date
        && typeof t.proof==='string' && idPattern.test(t.proof) && [t.offer,t.also].every(v=>v===undefined || typeof v==='string'&&idPattern.test(v))
        && (t.aliases===undefined || Array.isArray(t.aliases) && t.aliases.length<=10 && t.aliases.every(s=>typeof s==='string'&&s.length>0&&s.length<=180))
        && ((t.basis==='unknown') === !t.terms.trim());
      if(!valid) throw Error('A trade is missing valid evidence. The catalog could not be imported.');
      ids.add(t.id);
      const row={id:t.id,item:t.item.trim(),terms:t.terms.trim(),status:t.status,basis:t.basis,date:t.date,when:t.when,proof:t.proof};
      if(t.offer)row.offer=t.offer;
      if(t.also)row.also=t.also;
      if(t.aliases?.length)row.aliases=[...new Set(t.aliases)];
      return row;
    });
    return {version:1,asOf:new Date(raw.asOf).toISOString(),trades};
  }
  function combine(snapshots) {
    const entries=new Map(),revisions={};
    for(const snap of snapshots) {
      for(const r of snap.trades) {
        const old=entries.get(r.id);
        const modified=snap.revisions?.[r.id] || snap.asOf;
        if(!old || evidenceRank[r.basis]>evidenceRank[old.basis] || (evidenceRank[r.basis]===evidenceRank[old.basis] && modified>=revisions[r.id])) {
          entries.set(r.id,r);revisions[r.id]=modified;
        }
      }
    }
    return {entries,revisions};
  }
  function find(rows,query,filter,sort) {
    const date=query.match(/\b(?:19|20)\d{2}(?:-\d{2}(?:-\d{2})?)?\b/)?.[0];
    const words=normalize(date?query.replace(date,' '):query).split(' ').filter(Boolean);
    const list=[...rows].filter(r=>{
      if(filter==='confirmed' ? !confirmed(r) : filter!=='all' && r.basis!==filter) return false;
      if(date && !r.date.startsWith(date))return false;
      const fields=[r.item,...(r.aliases||[]),r.terms].map(normalize);
      // Numbers match whole tokens. Model names such as AK-74 also match their compact spelling.
      return words.every(w=>fields.some(field=>/^\d+(?:k|m)?$/.test(w)?field.split(' ').includes(w):
        field.includes(w)||field.replaceAll(' ','').includes(w)));
    });
    return list.sort((a,b)=>(sort==='evidence' ? Number(confirmed(b))-Number(confirmed(a)) : 0)
      || (sort==='name' ? compare.compare(a.item,b.item) : 0)
      || b.date.localeCompare(a.date) || compare.compare(a.item,b.item) || a.id.localeCompare(b.id));
  }
  function url(r,message) {
    const parent=r.id.split(':')[0];
    return 'https://discord.com/channels/'+guild+'/'+(message===parent ? channel : parent)+'/'+message;
  }
  const formatDay=value=>day.format(new Date(value));
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  function receipt(r,label,id) {
    const a=el('a',label);a.href=url(r,id);a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function card(r) {
    const li=el('li','','trade-card'), head=el('div','','trade-card-head');
    const name=el('h3',r.item), time=el('time',dateLabel[r.when]+' '+formatDay(r.date));
    time.dateTime=r.date; time.title=dateLabel[r.when]+' on '+r.date+' UTC';
    head.append(name,time);
    const exchange=el('div','','trade-exchange '+(confirmed(r)?'confirmed':''));
    exchange.append(el('small',basisLabel[r.basis]));
    if(r.terms)exchange.append(el('strong',r.terms));
    const meta=el('div','','trade-meta');
    meta.append(el('span',outcomes[r.status]));
    meta.append(receipt(r,'Evidence ↗',r.proof));
    if(r.offer)meta.append(receipt(r,'Offer ↗',r.offer));
    const parent=r.id.split(':')[0];
    if(parent!==r.proof && parent!==r.offer)meta.append(receipt(r,'Listing ↗',parent));
    if(r.also && r.also!==r.proof && r.also!==r.offer)meta.append(receipt(r,'Supporting post ↗',r.also));
    li.append(head,exchange,meta);return li;
  }
  function mount(params, imageFor) {
    const $=id=>document.getElementById(id);
    const tab=$('tradeTab'),lookup=$('lookupTab'),panel=$('tradePanel');
    const query=$('tradeQuery'),filter=$('tradeEvidence'),sort=$('tradeSort'),file=$('tradeFile');
    const seed=validate(SALVAGE_TRADE_SNAPSHOT);
    let rows,limit=20;
    function local() {
      const data=localStorage.getItem(storageKey);
      if(!data)return null;
      const raw=JSON.parse(data),snapshot=validate(raw);
      snapshot.revisions=Object.fromEntries(snapshot.trades.map(r=>[r.id,timestamp(raw.revisions?.[r.id])?new Date(raw.revisions[r.id]).toISOString():snapshot.asOf]));
      return snapshot;
    }
    function load() {
      let imported;
      try{imported=local();}catch{$('tradeNotice').textContent='The saved import is unavailable. Showing the bundled history.';}
      const sources=imported?[seed,imported]:[seed];
      rows=combine(sources).entries;
      $('tradeAsOf').textContent='Updated '+formatDay(sources.map(s=>s.asOf).sort().at(-1));
    }
    function draw() {
      const matches=find(rows.values(),query.value,filter.value,sort.value);
      const known=matches.filter(confirmed).length;
      $('tradeCount').textContent=matches.length+' '+(matches.length===1?'trade':'trades')+' · '+known+' with an agreed or reported price';
      $('tradeRows').replaceChildren(...matches.slice(0,limit).map(row => {
        const li = card(row);
        const img = imageFor?.(row.item);
        if (img) li.querySelector('.trade-card-head').prepend(img);
        return li;
      }));
      $('tradeEmpty').hidden=!!matches.length;$('tradeClear').hidden=!query.value;
      $('tradeMore').hidden=matches.length<=limit;
    }
    function refresh(){limit=20;draw();}
    const chatTab=$('chatTab'),chatPanel=$('wikiChat'),tabs=[lookup,tab,chatTab];
    let chat;
    function open(trades,chatting=false,focusInput=true) {
      const active=chatting?chatTab:trades?tab:lookup;
      if (active.getAttribute('aria-selected')!=='true') window.scrollTo(0,0);
      panel.hidden=!trades;$('lookupPanel').hidden=trades||chatting;chatPanel.hidden=!chatting;
      for(const b of tabs){b.setAttribute('aria-selected',String(b===active));b.tabIndex=b===active?0:-1;}
      if(chatting)(chat??=WikiChat.mount(chatPanel)).enter(focusInput);
      if(trades)draw();
    }
    for(const b of tabs) {
      b.onclick=()=>open(b===tab,b===chatTab);
      b.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();
        const next=e.key==='Home'?lookup:e.key==='End'?chatTab:tabs[(tabs.indexOf(b)+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];
        open(next===tab,next===chatTab,false);next.focus();
      };
    }
    query.oninput=filter.onchange=sort.onchange=refresh;
    $('tradeClear').onclick=()=>{query.value='';refresh();query.focus();};
    $('tradeReset').onclick=()=>{query.value='';filter.value='all';refresh();query.focus();};
    $('tradeMore').onclick=()=>{const count=$('tradeRows').children.length;limit+=20;draw();$('tradeRows').children[count]?.querySelector('a')?.focus();};
    $('tradeImport').onclick=()=>file.click();
    file.onchange=async()=>{
      const input=file.files[0];if(!input)return;
      const notice=$('tradeNotice');
      try{
        if(input.size>5000000)throw Error('Choose a catalog smaller than 5 MB.');
        let parsed;try{parsed=JSON.parse(await input.text());}catch{throw Error('Choose a valid Fair Trade JSON file.');}
        const next=validate(parsed);
        const save=()=>{
          const previous=local();
          const imports=previous?[previous,next]:[next];
          const prior=combine(previous?[seed,previous]:[seed]).entries;
          const merged=combine([seed,...imports]).entries;
          const changed=[...merged].filter(([id,r])=>JSON.stringify(prior.get(id))!==JSON.stringify(r)).length;
          const combined=combine(imports);
          const stored={version:1,asOf:imports.map(s=>s.asOf).sort().at(-1),trades:[...combined.entries.values()],revisions:combined.revisions};
          if(stored.trades.length>10000)throw Error('The combined catalog exceeds 10,000 trades.');
          try{localStorage.setItem(storageKey,JSON.stringify(stored));}catch{throw Error('The browser could not save this import.');}
          load();refresh();notice.textContent=changed ? changed+' '+(changed===1?'trade added or updated.':'trades added or updated.') : 'Already up to date.';
        };
        if(navigator.locks)await navigator.locks.request(storageKey,save);else save();
      }catch(error){notice.textContent=error.message || 'Import failed.';}finally{file.value='';}
    };
    window.addEventListener('storage',e=>{if(e.key===storageKey || e.key===null){load();draw();}});
    document.addEventListener('keydown',e=>{
      if(panel.hidden||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
      if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)){e.preventDefault();query.focus();query.select();}
      if(e.key==='Escape'&&document.activeElement===query&&query.value){e.preventDefault();query.value='';refresh();}
    });
    if(params.has('trade'))query.value=(params.get('trade')||'').slice(0,160);
    if([...filter.options].some(o=>o.value===params.get('evidence')))filter.value=params.get('evidence');
    if([...sort.options].some(o=>o.value===params.get('sort')))sort.value=params.get('sort');
    load();open(params.get('tab')==='trades',params.get('tab')==='chat');
    return {open,forItem(name){query.value=name;filter.value='all';limit=20;open(true);query.focus();},
      setURL(u){if(!chatPanel.hidden)u.searchParams.set('tab','chat');
        else if(!panel.hidden){u.searchParams.set('tab','trades');u.searchParams.set('trade',query.value);u.searchParams.set('evidence',filter.value);u.searchParams.set('sort',sort.value);}}};
  }
  return {validate,combine,find,confirmed,formatDay,card,mount};
})();
