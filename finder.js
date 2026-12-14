(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const popup = params.has('popup');
  document.documentElement.className = popup ? 'popup' : (params.has('window') ? 'standalone window' : 'standalone');
  $('popout').hidden = params.has('window');
  const items = new Map(MATERIALS.map(item => [item.name, item]));
  const artwork = new Map(Object.entries(ITEM_ART));
  const quickPicks = ['Cylinder', 'Wire', 'Insulation', 'Grip'];
  const featured = ['Cylinder','Copper Wire','Insulation','Grip','Wire','Heavy Fabric'];
  const catalog = [...featured.map(name=>items.get(name)).filter(Boolean), ...MATERIALS.filter(item=>!featured.includes(item.name))];
  const prefix = 'dz-salvage-1/';
  const memory = new Map();
  function read(key) {
    try { return localStorage.getItem(prefix + key) ?? memory.get(key); }
    catch { return memory.get(key); }
  }
  function write(key, value) {
    if (value == null) memory.delete(key); else memory.set(key, String(value));
    try {
      if (value == null) localStorage.removeItem(prefix + key); else localStorage.setItem(prefix + key, String(value));
    } catch { /* The current window still works when persistent storage is unavailable. */ }
  }
  const isSaved = name => Boolean(read('saved/' + name));
  function library(list) {
    const keys=new Set(memory.keys());
    try{for(const key of Object.keys(localStorage))if(key.startsWith(prefix))keys.add(key.slice(prefix.length));}catch{}
    return [...keys].filter(k=>k.startsWith(list+'/')).map(k => ({name:k.slice(list.length+1),when:Number(read(k))||0}))
      .filter(record => record.when).sort((a,b) => b.when - a.when || a.name.localeCompare(b.name)).map(record => record.name);
  }
  const query = $('query');
  const lastName=read('last');
  const rollItem=params.get('rollItem')?.trim().slice(0,160);
  let selected = (rollItem&&(items.get(rollItem)||IndexSearch.reportedItem(rollItem))) || items.get(params.get('item')) || (lastName && (items.get(lastName)||IndexSearch.reportedItem(lastName))) || items.get('Cylinder');
  let shelf = 'quick', results = [], active = -1, browsing = false, expanded = false;
  let pendingRecent = null, commitTimer, feedbackTimer;
  let viewingUses=params.get('view')==='uses';
  const initialRange=params.has('minLevel')||params.has('maxLevel')||params.has('levelType')?params:new URLSearchParams(read('level-range')||'');
  let range=CommunityLoot.rangeFrom(initialRange), sourceMode=read('lookup-source')==='community'?'community':'all',category=read('lookup-type')||'';
  let feedNames=new Set(),feedController,feedKey='',feedReady=false,showAllFor=read('all-ranks-for')||'';
  const nameKey=s=>s.trim().toLowerCase();
  const sort=$('statSort');
  for (const [key,label] of Revive.sortOptions) sort.add(new Option(label+' ↓',key));
  if (Revive.isSort(params.get('sort'))) sort.value=params.get('sort');
  const canon=new Map(MATERIALS.map(i=>[nameKey(i.name),i]));
  const scopeKey=()=>CommunityLoot.writeRange(new URLSearchParams(),range).toString();
  function qualifies(item){
    return (!category || (category==='Armor'?Revive.armor(item):category==='Book'?item.tags?.includes('book'):item.type===category))
      && (sourceMode==='community'?feedNames.has(nameKey(item.name)):CommunityLoot.referenceMatch(item,range)||feedNames.has(nameKey(item.name)));
  }
  function extraItems(){
    return [...feedNames].filter(k=>!canon.has(k)).map(k=>reportedItems.get(k)).filter(Boolean);
  }
  const reportedItems=new Map();
  function filterLabel(){
    $('filterSummary').textContent=[CommunityLoot.rangeLabel(range),category,sourceMode==='community'?'Community':'',sort.value && sort.selectedOptions[0].text].filter(Boolean).join(' · ');
  }
  async function loadNames(){
    const key=scopeKey();if(feedKey===key && (feedReady||feedController))return;
    feedController?.abort();const controller=new AbortController();feedController=controller;feedKey=key;feedReady=false;feedNames=new Set();
    $('filterState').replaceChildren(document.createTextNode('Loading reported items…'));
    try{
      const data=await CommunityLoot.directory(range,AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]));
      if(controller!==feedController)return;
      for(const name of data.names){
        if(typeof name!=='string'||!name.trim())continue;
        const k=nameKey(name);feedNames.add(k);
        if(!canon.has(k)){
          const item=reportedItems.get(k)||IndexSearch.reportedItem(name);
          reportedItems.set(k,item);items.set(item.name,item);
        }
      }
      feedReady=true;$('filterState').replaceChildren();
    }catch{
      if(controller!==feedController)return;
      $('filterState').textContent='Community finds unavailable. ';
      const retry=el('button','text-button','Retry');retry.onclick=loadNames;$('filterState').append(retry);
    }finally{
      if(controller===feedController){feedController=null;if(!$('results').hidden){if(browsing)browse(false);else searchInput(true);}}
    }
  }
  function refreshFilters(){
    filterLabel();void loadNames();
    if(browsing)browse(false);else if(query.value.trim())searchInput();else showItem();
  }
  function applyRange(next){
    range=next;showAllFor=CommunityLoot.active(next)?'':selected.name;write('all-ranks-for',showAllFor);write('level-range',scopeKey());refreshFilters();
  }
  const rangeControl=CommunityLoot.makeRangeForm(range,applyRange);
  $('rangeControls').append(rangeControl.form);
  $('lookupSource').value=sourceMode;$('lookupType').value=category;
  $('lookupFilters').ontoggle=()=>{if($('lookupFilters').open)void loadNames();};
  $('lookupSource').onchange=()=>{sourceMode=$('lookupSource').value;write('lookup-source',sourceMode);filterLabel();void loadNames();browse(false);};
  $('lookupType').onchange=()=>{category=$('lookupType').value;write('lookup-type',category);filterLabel();void loadNames();if(query.value.trim())searchInput(true);else browse(false);};
  sort.onchange=()=>{filterLabel();if(query.value.trim())searchInput(true);else browse(false);};
  $('browseFiltered').onclick=()=>{void loadNames();if(query.value.trim())searchInput(true);else browse(false);};
  $('editLevels').onclick=()=>{$('lookupFilters').open=true;rangeControl.form.elements.minLevel.focus();};
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const icon = name => { const i = el('i', 'icon i-' + name); i.setAttribute('aria-hidden','true'); return i; };
  function link(label, url, cls) {
    const a = el('a', cls, label); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
  }
  function announce(message) { $('status').textContent = message; }
  function record(item) { write('last', item.name); write('recent/' + item.name, Date.now()); }
  function cancelPending() { clearTimeout(commitTimer); pendingRecent = null; }
  function commitPending() { if (pendingRecent) { record(pendingRecent); pendingRecent = null; } }
  function showShelf() {
    const saved = library('saved');
    $('savedCount').textContent = saved.length ? String(saved.length) : '';
    for (const tab of document.querySelectorAll('[data-shelf]')) tab.setAttribute('aria-pressed', String(tab.dataset.shelf === shelf));
    const names = shelf === 'quick' ? quickPicks : shelf === 'saved' ? saved : library('recent').slice(0, 10);
    const list = $('shelfItems'); list.replaceChildren();
    list.classList.toggle('quick',shelf==='quick');
    if (!names.length) {
      list.append(el('p', 'shelf-empty', shelf === 'saved' ? 'Bookmark an item to keep it here.' : 'Items you look up will appear here.'));
    }
    for (const name of names) {
      const b = el('button', 'chip', name); b.type = 'button'; b.dataset.item = name;
      if (shelf === 'quick') {
        const img = el('img');
        img.alt = ''; img.width = img.height = 23;
        showArt(img, items.get(name));
        b.prepend(img);
      }
      b.setAttribute('aria-pressed', String(name === selected.name)); list.append(b);
    }
  }
  function updateSave() {
    const saved = isSaved(selected.name); const b = $('save');
    b.replaceChildren(icon(saved ? 'bookmarked' : 'bookmark'));
    b.setAttribute('aria-pressed', String(saved));
    b.title = saved ? 'Remove ' + selected.name + ' from saved items' : 'Save ' + selected.name;
    b.setAttribute('aria-label', b.title);
  }
  function section(title, glyph, cls) {
    const block = el('section', 'fact ' + cls), heading = el('h3');
    heading.append(icon(glyph), document.createTextNode(title)); block.append(heading); return block;
  }
  function source(entry) {
    const node = entry.page ? link(entry.name, IndexSearch.wikiURL(entry.page), 'source') : el('span', 'source', entry.name);
    if (entry.page) node.append(icon('external'));
    if (!entry.note) return node;
    const row = el('div'); row.append(node, el('span', 'source-detail', entry.note)); return row;
  }
  function sourceList(parent, list) {
    const wrap = el('div', 'sources'); wrap.append(...list.map(source)); parent.append(wrap);
  }
  function showSources(block, item) {
    const list = item.recycle;
    const visible = expanded ? list : list.slice(0, 6);
    const groups = [...new Set(list.map(s => s.group || 'Items'))];
    for (const group of groups) {
      const rows = visible.filter(s => (s.group || 'Items') === group);
      if (!rows.length) continue;
      if (groups.length > 1 || group === 'Qualifying variants') block.append(el('p','group-name',group));
      const groupBlock = el('div', rows.some(r => r.note) ? 'detailed' : '');
      sourceList(groupBlock, rows); block.append(groupBlock);
    }
    if (list.length > 6) {
      const more = el('button','more', expanded ? 'Show fewer' : 'Show ' + (list.length-6) + ' more');
      more.id = 'more'; more.type = 'button'; more.setAttribute('aria-expanded', String(expanded)); more.append(icon('chev')); block.append(more);
    }
  }
  function referenceURL(item) { return item.sourceUrl || IndexSearch.wikiURL(item.page); }
  function sourceTitle(item) {
    if (item.routes?.length || (item.gameId && !item.recycle.length)) return 'How to obtain';
    return item.recycle.length && item.recycle.every(r => r.group === 'Weapons') ? 'Recycle these weapons' : 'Recycle these items';
  }
  function indexedName(name, cls) {
    if (!items.has(name)) return el('span', cls, name);
    const button = el('button', cls + ' related-item', name);
    button.type = 'button';
    button.addEventListener('click', () => select(items.get(name), true));
    return button;
  }
  function useList(entries) {
    const list=el('ul','use-list');
    for(const entry of entries){
      const row=el('li');
      const href = entry.url || (entry.page && IndexSearch.wikiURL(entry.page));
      row.append(href ? link(entry.name,href,'use-link') : indexedName(entry.name,'use-link'));
      if(entry.note) row.append(el('small','use-note',entry.note));
      if(entry.children) row.append(useList(entry.children));
      list.append(row);
    }
    return list;
  }
  function useLines(entries, indent='') {
    return entries.flatMap(entry=>[indent+'• '+entry.name+(entry.note?' ('+entry.note+')':''),
      ...useLines(entry.children||[],indent+'  ')]);
  }
  const picture = {Cylinder:'cylinder', Wire:'wire', 'Copper Wire':'copper-wire', Insulation:'insulation', Grip:'grip', Cloth:'cloth','Heavy Fabric':'cloth'};
  function showArt(img, item, sourceLink, edition) {
    const entry = artwork.get(item.name) || artwork.get(item.baseName);
    const revive = Revive.image(item,edition);
    img.removeAttribute('title');
    function fallback() {
      img.onerror = null;
      const icon = Object.hasOwn(picture,item.name) ? picture[item.name] :
        item.type === 'Research' ? 'research' : item.type === 'Component' ? 'component' : 'junk';
      img.src = 'assets/item-' + icon + '.png';
      img.title = 'Category icon · Item image unavailable';
      if (sourceLink) for (const attr of ['href','title','aria-label']) sourceLink.removeAttribute(attr);
    }
    if (revive) {
      if (sourceLink) {
        sourceLink.href = revive.source;
        sourceLink.title = 'Revive image for '+(item.baseName||item.name);
        sourceLink.setAttribute('aria-label',sourceLink.title);
      }
      img.onerror = fallback;
      img.src = revive.url;
      return;
    }
    if (!entry) return fallback();
    const [id, origin, path] = entry;
    if (sourceLink) {
      sourceLink.href = origin === 'wiki' ? 'https://thelaststand.fandom.com/wiki/File:' + encodeURIComponent(path)
        : 'https://github.com/salah-rashad/tlsdz-assets/blob/67a4cea6109ce3bb60170955b1f8f787db27766c/data/' + path.split('/').map(encodeURIComponent).join('/');
      sourceLink.title = 'View image source for ' + item.name;
      sourceLink.setAttribute('aria-label',sourceLink.title);
    }
    img.onerror = fallback;
    img.src = 'assets/items/' + id + '.webp';
  }
  function tradeImage(name) {
    const item = items.get(name.split(' · ')[0]);
    if (!item || (!artwork.has(item.name) && !Revive.image(item))) return null;
    const img = el('img');
    img.alt = ''; img.loading = 'lazy';
    showArt(img,item);
    return img;
  }
  let communityTimer,rankController,rankSerial=0;
  const communityCache=new Map();
  function communityHint(item){
    const name=item.name;
    const scoped=(!CommunityLoot.active(range)&&range.kind==='mission'&&item.missionMinimum&&showAllFor!==name)?
      {kind:'mission',min:String(item.missionMinimum),max:''}:range;
    const searchParams=CommunityLoot.writeRange(new URLSearchParams({item:name,exact:'1'}),scoped);
    const a=$('fieldLogItem');
    a.href='field-log.html?'+searchParams;
    a.textContent='Community finds ↗';
    a.title='Search shared reports for '+name;
    const serial=++rankSerial;clearTimeout(communityTimer);rankController?.abort();
    $('rankSection').hidden=viewingUses;if(viewingUses)return;
    const label=$('rankScope');label.textContent=CommunityLoot.rangeLabel(scoped);
    if(scoped!==range){
      const all=el('button','','Show all levels');all.onclick=()=>{showAllFor=name;write('all-ranks-for',name);communityHint(item);};label.append(' · ',all);
    }
    const box=$('rankResults');box.textContent='Checking complete reports…';
    communityTimer=setTimeout(async()=>{
      const controller=new AbortController();rankController=controller;
      try{
        let hit=communityCache.get(String(searchParams));
        if(!hit||Date.now()-hit.at>60000){
          const data=await CommunityLoot.search(name,'',scoped,AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]),true);
          if(!Array.isArray(data.topPlaces))throw Error('Rankings unavailable');
          hit={at:Date.now(),data};communityCache.set(String(searchParams),hit);
        }
        if(serial!==rankSerial)return;
        box.replaceChildren(CommunityLoot.placeList(hit.data.topPlaces,scoped));
        if(hit.data.topPlaces.length)box.append(el('p','rank-note','Ranked by the share of complete missions that found this item. Ties favor larger samples.'));
        const best=hit.data.zones?.find(r=>r.hits>0)||hit.data.locations.find(r=>r.hits>0);
        if(best)a.textContent=(best.district||best.building)+' · '+CommunityLoot.percent(best)+' ('+best.hits+'/'+best.runs+') ↗';
      }catch{
        if(serial!==rankSerial)return;box.textContent='Community rankings unavailable. ';
        const retry=el('button','text-button','Retry');retry.onclick=()=>communityHint(item);box.append(retry);
      }
    },180);
  }
  function showItem() {
    const item = selected;
    pendingImages.disconnect();
    $('matches').replaceChildren();
    communityHint(item);
    $('detailView').hidden = false; $('results').hidden = true;
    $('suggest').hidden = !query.value.trim() || results.length < 2;
    query.setAttribute('aria-expanded', 'false'); query.removeAttribute('aria-activedescendant');
    const live=Revive.main(item), placesListed=live?.locations || [];
    $('itemType').textContent = (item.event ? 'Event · ' : '') + item.type + (live?.vest?' · Armor & vests':!live && item.gameId ? ' · Original game' : '');
    const guide = document.querySelector('.guide-link');
    const page = new URL('https://kluxai.org/deadzone/');
    CommunityLoot.writeRange(page.searchParams,range);
    page.searchParams.set('item',item.name);
    guide.href = page.href;
    guide.title = 'Open ' + item.name + ' in the web field guide';
    $('itemName').textContent = item.name;
    const stats = $('itemStats');
    if (stats.dataset.item !== item.name || stats.dataset.scope !== scopeKey()) {
      const displayArt = row=>showArt($('itemArt'),item,$('itemArt').parentElement,row);
      displayArt();
      const panel = SalvageDetails.render(item,icon('book'),true,name=>select(items.get(name),true),displayArt);
      const rolls=MissionRolls.render(item,true,range,icon('salvage'));
      stats.replaceChildren(...[panel,rolls].filter(Boolean));
      if(rolls && location.hash==='#rolls' && item.name===rollItem)requestAnimationFrame(()=>rolls.scrollIntoView({block:'center'}));
      stats.dataset.item = item.name;
      stats.dataset.scope = scopeKey();
    }
    $('article').hidden=!!item.communityOnly;
    if(!item.communityOnly)$('article').href = referenceURL(item); $('articleLabel').textContent = item.sourceLabel || (item.sourceUrl ? 'Game directory' : 'Wiki entry'); $('article').setAttribute('aria-label',item.name + ' source');
    const recycle = section(sourceTitle(item), 'salvage', 'recycle');
    if (item.recycle.length) showSources(recycle, item);
    else if (!item.gameId && !item.routes?.length && !item.method && sourceTitle(item).startsWith('Recycle')) recycle.append(el('p','fact-note','No recycling source listed.'));
    else if (!placesListed.length && !live?.craft && !live?.crates && !live?.offers && !item.routes?.length && !item.method && !item.boxSources?.length && !item.scavenge && !item.locations.length && !item.mapExamples?.length) recycle.append(el('p', 'fact-note', 'Acquisition source unverified.'));
    if (item.routes?.length) recycle.append(useList(item.routes));
    if (item.method) {
      const method = el('p', 'method');
      method.append(link(item.method, referenceURL(item), '')); recycle.append(method);
    }
    if (item.boxSources?.length) {
      recycle.append(el('p','group-name','Possible box drops'));
      const boxes = el('div','sources');
      boxes.append(...item.boxSources.map(name => indexedName(name,'source')));
      recycle.append(boxes);
    }
    const places = section('Likely scavenging locations','pin','place');
    if (placesListed.length) places.append(el('p','level-note','Revive · '+placesListed.join(' · ')));
    if (item.anyMissionArea) places.append(el('p','fact-note','Any mission area, including low-level neighborhoods.'));
    if (item.missionMinimum != null) places.append(el('p','level-note','Mission level ' + item.missionMinimum + '+'));
    const additional=item.locations.filter(place=>!placesListed.includes(place.name) || place.note);
    if (additional.length) sourceList(places,additional);
    if (item.mapExamples?.length) {
      if (item.scavenge) places.append(el('p','fact-note','Found by scavenging. The wiki names no specific building.'));
      places.append(el('p','group-name','Examples from original map layouts'), useList(item.mapExamples),
        el('p','fact-note','These maps contain matching searchable containers. Drop odds by building are unverified.'));
    }
    if (!placesListed.length && !item.anyMissionArea && !item.locations.length && !item.mapExamples?.length) places.append(el('p','fact-note', item.scavenge ? 'Found by scavenging. The wiki names no specific building.' : 'No verified scavenging location for this item.'));
    $('findView').setAttribute('aria-pressed',String(!viewingUses));
    $('useView').setAttribute('aria-pressed',String(viewingUses));
    if(viewingUses){
      const uses=section('Documented uses','book','uses');
      uses.append(item.uses?.length ? useList(item.uses) : el('p','fact-note',item.useStatus || 'No verified use in this index yet.'));
      $('facts').replaceChildren(uses);
    }else $('facts').replaceChildren(...(recycle.children.length > 1 ? [recycle, places] : [places]));
    $('copy').replaceChildren(icon('copy'), el('span','', 'Copy list'));
    updateSave(); showShelf();
  }
  function setActive(next, scroll = true) {
    const options = $('matches').children;
    if (next >= options.length && options.length < results.length) addCards(next+1);
    if (active >= 0 && options[active]) options[active].setAttribute('aria-selected','false');
    active = options.length ? Math.max(0, Math.min(next, options.length-1)) : -1;
    if (active < 0) { query.removeAttribute('aria-activedescendant'); return; }
    options[active].setAttribute('aria-selected','true'); query.setAttribute('aria-activedescendant', options[active].id);
    if (scroll) options[active].scrollIntoView({block:'nearest'});
  }
  const layoutButtons = document.querySelectorAll('[data-layout]');
  function setLayout(layout) {
    $('matches').classList.toggle('grid',layout==='grid');
    for (const b of layoutButtons) b.setAttribute('aria-pressed',String(b.dataset.layout===layout));
  }
  setLayout(read('layout')==='list' ? 'list' : 'grid');
  for (const b of layoutButtons) b.onclick = () => {
    write('layout',b.dataset.layout);
    setLayout(b.dataset.layout);
    setActive(active);
    query.focus({preventScroll:true});
  };
  const pendingImages = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      pendingImages.unobserve(target);
      showArt(target,results[target.parentElement.dataset.index]);
    }
  },{root:$('matches'),rootMargin:'180px'});
  function showResults(list) {
    if (sort.value) list.sort((a,b)=>Revive.compare(a,b,sort.value));
    results = list; active = -1; $('detailView').hidden = true; $('results').hidden = false;
    $('suggest').hidden = true;
    $('resultsTitle').textContent = browsing ? (sourceMode==='community'?'Reported items':'Item catalog') : 'Matches';
    $('matchCount').textContent = list.length.toLocaleString('en-US');
    const guide = document.querySelector('.guide-link');
    guide.href = 'https://kluxai.org/deadzone/' + (scopeKey() ? '?' + scopeKey() : '');
    const page=new URL(guide.href);
    if (query.value.trim()) page.searchParams.set('q',query.value.trim());
    if (category==='Armor') page.searchParams.set('category','armor');
    if (sort.value) page.searchParams.set('sort',sort.value);
    guide.href=page.href;
    guide.title = 'Open the web field guide';
    document.querySelector('.layouts').hidden = !list.length;
    pendingImages.disconnect();
    const wrap = $('matches'); wrap.replaceChildren();
    addCards();
    $('noResult').hidden = list.length > 0;
    if (!list.length) {
      $('emptyMessage').textContent = feedController?'Checking reported items…':(query.value.trim()?'No matches for “'+query.value.trim()+'” with these filters.':'No items match these filters.');
      $('wikiSearch').href = 'https://thelaststand.fandom.com/wiki/Special:Search?query=' + encodeURIComponent(query.value.trim());
    }
    query.setAttribute('aria-expanded', String(Boolean(list.length))); query.removeAttribute('aria-activedescendant');
    wrap.scrollTop = 0; setActive(0, false);
    announce(list.length ? list.length + ' matching items.' : 'No matching items.');
  }
  // Keep opening the popup fast even if thousands of items match.
  function addCards(minimum=0) {
    const wrap = $('matches'), start = wrap.children.length;
    const stop = Math.min(results.length,Math.max(minimum,start+150));
    const rows = document.createDocumentFragment();
    for (let i=start;i<stop;i++) {
      const item = results[i];
      const option = el('div','option'); option.id = 'match-' + i; option.setAttribute('role','option');
      option.setAttribute('aria-setsize',String(results.length)); option.setAttribute('aria-posinset',String(i+1));
      option.setAttribute('aria-selected','false'); option.dataset.index = i;
      const title = el('div', 'result-title');
      title.append(el('span','', item.name));
      const hint = el('small','result-hint');
      const preview=Revive.summary(item,sort.value);
      if (preview) hint.textContent=preview;
      else if (item.tags?.includes('book')) hint.textContent=item.routes[0].name;
      else if (item.missionMinimum != null) hint.textContent='Mission level ' + item.missionMinimum + '+';
      else if (item.locations.length) hint.append(icon('pin'),item.locations.slice(0,2).map(p=>p.name).join(' · '));
      else if (item.recycle.length) hint.append(icon('salvage'), item.recycle.length + (item.recycle.length===1?' recycling source':' recycling sources'));
      if (hint.textContent) title.append(hint);
      const img = el('img','result-art'); img.alt=''; img.decoding='async';
      option.append(img,title,el('small','',item.type)); rows.append(option);
      pendingImages.observe(img);
    }
    wrap.append(rows);
  }
  $('matches').addEventListener('scroll',({currentTarget:box})=>{
    if (!$('results').hidden && box.children.length<results.length && box.scrollHeight-box.scrollTop-box.clientHeight<450) addCards();
  });
  function syncClear() {
    const hasText = !!query.value;
    $('clear').hidden = !hasText; $('slash').hidden = hasText;
    const action = $('browse');
    const label = query.value.trim() ? 'Search' : browsing ? 'Filters' : 'Browse';
    action.querySelector('span').textContent = label;
    const glyph = {Search:'arrow', Filters:'filters', Browse:'grid'}[label];
    action.querySelector('use').setAttribute('href','assets/controls.svg#'+glyph);
    action.title = label==='Browse' ? 'Browse ' + MATERIALS.length.toLocaleString('en-US') + ' items'
      : label==='Filters' ? 'Show or hide search filters' : 'Search for matching items';
    action.setAttribute('aria-label',action.title);
  }
  function select(item, focus = false) {
    $('backToResults').hidden = true;
    cancelPending(); selected = item; record(item); query.value = '';
    browsing = false; expanded = false; results = []; active = -1;
    syncClear();
    showItem(); announce(item.name + ' selected.'); if (focus) query.focus();
  }
  let lastList;
  function pickResult(index) {
    lastList = {text: query.value, browsing, index, scroll: $('matches').scrollTop};
    select(results[index], true);
    $('backToResults').textContent = lastList.browsing ? '← All items' : '← Results for “' + lastList.text + '”';
    $('backToResults').hidden = false;
  }
  $('backToResults').addEventListener('click', () => {
    query.value = lastList.text;
    if (lastList.browsing) browse(); else searchInput(true);
    setActive(lastList.index, false); $('matches').scrollTop = lastList.scroll; query.focus();
  });
  function searchInput(forceList = false) {
    $('backToResults').hidden = true;
    cancelPending(); browsing = false; syncClear(); expanded = false;
    const text = query.value.trim();
    if (!text) { results = []; showItem(); return; }
    const hits = IndexSearch.search(text).filter(hit=>qualifies(hit.item));
    const words=IndexSearch.normalize(text).split(' ');
    for(const item of extraItems()){
      const name=IndexSearch.normalize(item.name);
      const byType=[item.type.toLowerCase(),item.type.toLowerCase()+'s'].includes(IndexSearch.normalize(text));
      if(qualifies(item)&&(byType||words.every(w=>name.includes(w))))hits.push({item,rank:name===IndexSearch.normalize(text)?0:15});
    }
    hits.sort((a,b)=>a.rank-b.rank);
    results = hits.map(hit => hit.item);
    if (!forceList && hits.length && hits[0].rank <= 2) {
      selected = hits[0].item; showItem(); announce(selected.name + ', acquisition details shown.');
      pendingRecent = selected; commitTimer = setTimeout(() => { commitPending(); showShelf(); }, 320);
    } else showResults(results);
  }
  function clearSearch() { commitPending(); query.value = ''; browsing = false; syncClear(); results = []; active = -1; showItem(); query.focus(); }
  function browse(focus=true) {
    commitPending(); query.value = ''; browsing = true; syncClear(); if(focus)query.focus();
    showResults([...catalog,...extraItems()].filter(qualifies));
  }
  function copyText(item) {
    const rows = item.recycle.map(r => '• ' + r.name + (r.note ? ' (' + r.note + ')' : '') + (r.group === 'Qualifying variants' ? ' — qualifying variants' : ''));
    const places = item.locations.map(r => '• ' + r.name);
    if (item.anyMissionArea) places.push('Any mission area, including low-level neighborhoods.');
    if (item.missionMinimum != null) places.unshift('Mission level ' + item.missionMinimum + '+');
    if (item.mapExamples?.length) places.push('Example maps with matching containers (original layouts)', ...useLines(item.mapExamples));
    const acquisition = [...rows, ...useLines(item.routes || []), ...(item.method ? [item.method] : []), ...(item.boxSources?.length ? ['Possible box drops', ...item.boxSources] : [])];
    const ranks=viewingUses?[]:[...$('rankResults').querySelectorAll('li')].map(row=>[...row.querySelectorAll('strong,small')].map(n=>n.textContent).join(' · '));
    const live=Revive.main(item);
    if (live?.locations) places.unshift('Revive · '+live.locations.join(' · '));
    if (!acquisition.length && !places.length && !item.scavenge && !live?.craft && !live?.offers && !live?.crates) acquisition.push('Acquisition source unverified.');
    return [item.name, ...SalvageDetails.lines(item), ...(acquisition.length ? ['', sourceTitle(item), ...acquisition] : []),
      '', 'Likely scavenging locations', ...(places.length ? places : [item.scavenge ? 'Found by scavenging. The wiki names no specific building.' : 'No verified scavenging location for this item.']),
      ...(ranks.length?['','Top reported places · '+$('rankScope').firstChild.textContent,...ranks]:[]),
      ...(item.uses?.length ? ['', 'Used for', ...useLines(item.uses)] : []),
      '', item.communityOnly?$('fieldLogItem').href:referenceURL(item)].join('\n');
  }
  async function copy() {
    const item = selected, text = copyText(item); let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const field = el('textarea','sr'); field.value = text; document.body.append(field); field.select();
      try { ok = document.execCommand('copy'); } catch { /* Show selectable text below. */ }
      field.remove(); $('copy').focus();
    }
    if (selected !== item) return;
    if (!ok) {
      $('facts').querySelector('.manual-copy')?.remove();
      const field = el('textarea', 'manual-copy'); field.value = text; field.readOnly = true;
      field.setAttribute('aria-label','Item list to copy'); $('facts').append(field); field.focus(); field.select();
      announce('The item list is selected. Use Control+C to copy.'); return;
    }
    $('copy').replaceChildren(icon('check'),el('span','','Copied')); announce('Item list copied.');
    clearTimeout(feedbackTimer); feedbackTimer = setTimeout(() => $('copy').replaceChildren(icon('copy'),el('span','','Copy list')), 1600);
  }
  query.addEventListener('input', () => {if(query.value.trim())void loadNames();searchInput();});
  query.addEventListener('keydown', e => {
    if (e.isComposing) return;
    const grid = !$('results').hidden && $('matches').classList.contains('grid');
    if (grid && !query.value && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      setActive(active + (e.key === 'ArrowRight' ? 1 : -1));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if ($('results').hidden) { if (query.value.trim()) searchInput(true); else browse(); return; }
      const step = grid && !query.value ? getComputedStyle($('matches')).gridTemplateColumns.split(' ').length : 1;
      setActive(active + (e.key === 'ArrowDown' ? step : -step));
    } else if (e.key === 'Enter') {
      if (!$('results').hidden && results[active]) { e.preventDefault(); pickResult(active); }
      else if ($('results').hidden && query.value.trim()) { e.preventDefault(); select(selected, true); }
    }
  });
  document.addEventListener('keydown', e => {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    if ($('lookupPanel').hidden) return;
    if (e.key === '/' && document.activeElement !== query && !/TEXTAREA|INPUT/.test(document.activeElement?.tagName || '')) {
      e.preventDefault(); query.focus(); query.select();
    } else if (e.key === 'Escape' && (query.value || !$('results').hidden)) {
      e.preventDefault(); e.stopPropagation(); clearSearch();
    }
  });
  $('matches').addEventListener('click', event => { const row = event.target.closest('[data-index]'); if (row) pickResult(Number(row.dataset.index)); });
  $('shelfItems').addEventListener('click', event => {
    const b = event.target.closest('[data-item]'); if (!b) return;
    select(items.get(b.dataset.item)||IndexSearch.reportedItem(b.dataset.item));
    Array.from($('shelfItems').children).find(chip => chip.dataset.item === selected.name)?.focus({preventScroll:true});
  });
  for (const b of document.querySelectorAll('[data-shelf]')) b.addEventListener('click', () => { shelf = b.dataset.shelf; showShelf(); });
  $('save').addEventListener('click', () => {
    const saved = !isSaved(selected.name); write('saved/' + selected.name, saved ? Date.now() : null);
    updateSave(); showShelf(); announce(selected.name + (saved ? ' saved.' : ' removed from saved items.'));
  });
  $('facts').addEventListener('click', event => {
    if (event.target.closest('#more')) { expanded = !expanded; showItem(); $('more')?.focus({preventScroll:true}); }
  });
  $('clear').addEventListener('click', clearSearch); $('closeResults').addEventListener('click', clearSearch);
  $('suggest').addEventListener('click', () => { query.focus(); searchInput(true); });
  $('browse').addEventListener('click', ()=>{
    if (query.value.trim()) {searchInput(true);query.focus();}
    else if (browsing) $('lookupFilters').open = !$('lookupFilters').open;
    else {void loadNames();browse();}
  });
  $('copy').addEventListener('click', copy);
  for(const [id,uses] of [['findView',false],['useView',true]]){
    $(id).addEventListener('click',()=>{viewingUses=uses;showItem();});
  }
  $('popout').addEventListener('click', () => {
    const url = new URL('finder.html', location.href); url.searchParams.set('window','1'); url.searchParams.set('item',selected.name);
    if (browsing) url.searchParams.set('browse','1');
    if (sort.value) url.searchParams.set('sort',sort.value);
    if (!browsing && !$('results').hidden && query.value) url.searchParams.set('q',query.value);
    if(viewingUses) url.searchParams.set('view','uses');
    tradeView.setURL(url);
    const child = window.open(url.toString(),'dzSalvageReference','popup=yes,width=492,height=730,resizable=yes,scrollbars=yes');
    if (child) child.focus(); else announce('Allow the reference window to open in your browser.');
  });
  window.addEventListener('storage', event => {
    if (event.key === null || event.key.startsWith(prefix)) { if (event.key) memory.delete(event.key.slice(prefix.length)); else memory.clear(); updateSave(); showShelf(); }
  });
  window.addEventListener('pagehide', commitPending);
  const tradeView=SalvageFairTrade.mount(params,tradeImage);
  $('itemTrades').addEventListener('click',()=>tradeView.forItem(selected.name));
  syncClear();filterLabel();
  if(params.has('browse') || (!lastName && !rollItem && !params.has('item') && !params.has('q') && !params.has('view'))) browse(false);
  else if(params.get('q')) {query.value=params.get('q').slice(0,100);searchInput(true);}
  else showItem();
  if(sourceMode==='community'||CommunityLoot.active(range))void loadNames();
  if ($('wikiChat').hidden && (popup || params.has('window'))) ($('tradePanel').hidden ? query : $('tradeQuery')).focus({preventScroll:true});
})();
