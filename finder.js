(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const popup = params.has('popup');
  document.documentElement.className = popup ? 'popup' : (params.has('window') ? 'standalone window' : 'standalone');
  $('popout').hidden = params.has('window');
  const items = new Map(MATERIALS.map(item => [item.name, item]));
  const quickPicks = ['Cylinder', 'Wire', 'Insulation', 'Grip'];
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
    return MATERIALS.map(item => ({name: item.name, when: Number(read(list + '/' + item.name)) || 0}))
      .filter(record => record.when).sort((a,b) => b.when - a.when || a.name.localeCompare(b.name)).map(record => record.name);
  }
  const query = $('query');
  let selected = items.get(params.get('item')) || items.get(read('last')) || items.get('Cylinder');
  let shelf = 'quick', results = [], active = -1, browsing = false, expanded = false;
  let pendingRecent = null, commitTimer, feedbackTimer;
  let viewingUses=params.get('view')==='uses';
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
    if (!names.length) {
      list.append(el('p', 'shelf-empty', shelf === 'saved' ? 'Bookmark an item to keep it here.' : 'Items you look up will appear here.'));
    }
    for (const name of names) {
      const b = el('button', 'chip', name); b.type = 'button'; b.dataset.item = name;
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
  function artFor(item) { return picture[item.name] || (item.type === 'Research' ? 'research' : item.type === 'Component' ? 'component' : 'junk'); }
  let communityTimer;
  const communityCache=new Map();
  function communityHint(name){
    const a=$('fieldLogItem');
    a.href='field-log.html?exact=1&item='+encodeURIComponent(name);
    a.textContent='Community finds ↗';
    a.title='Search shared reports for '+name;
    clearTimeout(communityTimer);
    if(!globalThis.chrome?.runtime?.id)return;
    communityTimer=setTimeout(async()=>{
      try{
        const optionalSites=chrome.runtime.getManifest().optional_host_permissions;
        if(optionalSites && !await chrome.permissions.contains({origins:optionalSites}))return;
        let hit=communityCache.get(name);
        if(!hit||Date.now()-hit.at>60000){
          const results=await CommunityLoot.search(name,'','',undefined,true);
          hit={at:Date.now(),best:results.locations.find(r=>r.hits>0)};communityCache.set(name,hit);
        }
        if(selected.name===name && hit.best){const r=hit.best;a.textContent=r.building+' · '+r.hits+'/'+r.runs+' ↗';a.title=CommunityLoot.percent(r)+' of '+r.runs+' recorded missions found '+name+'. Open community results.';}
      }catch{/* The local item catalog remains available offline. */}
    },300);
  }
  function showItem() {
    const item = selected;
    communityHint(item.name);
    $('detailView').hidden = false; $('results').hidden = true;
    $('suggest').hidden = !query.value.trim() || results.length < 2;
    query.setAttribute('aria-expanded', 'false'); query.removeAttribute('aria-activedescendant');
    $('itemType').textContent = (item.event ? 'Event · ' : '') + item.type + (item.gameId ? ' · Original game' : '');
    $('itemName').textContent = item.name; $('itemArt').src = 'assets/item-' + artFor(item) + '.png';
    $('article').href = referenceURL(item); $('articleLabel').textContent = item.sourceLabel || (item.sourceUrl ? 'Game directory' : 'Wiki entry'); $('article').setAttribute('aria-label',item.name + ' source');
    const recycle = section(sourceTitle(item), 'salvage', 'recycle');
    if (item.recycle.length) showSources(recycle, item);
    else if (!item.gameId && !item.routes?.length && !item.method && sourceTitle(item).startsWith('Recycle')) recycle.append(el('p','fact-note','No recycling source listed.'));
    else if (!item.routes?.length && !item.method && !item.boxSources?.length && !item.scavenge && !item.locations.length && !item.mapExamples?.length) recycle.append(el('p', 'fact-note', 'Acquisition source unverified.'));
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
    if (item.anyMissionArea) places.append(el('p','fact-note','Any mission area, including low-level neighborhoods.'));
    if (item.missionMinimum != null) places.append(el('p','level-note','Mission level ' + item.missionMinimum + '+'));
    if (item.locations.length) sourceList(places, item.locations);
    if (item.mapExamples?.length) {
      if (item.scavenge) places.append(el('p','fact-note','Found by scavenging. The wiki names no specific building.'));
      places.append(el('p','group-name','Examples from original map layouts'), useList(item.mapExamples),
        el('p','fact-note','These maps contain matching searchable containers. Drop odds by building are unverified.'));
    }
    if (!item.anyMissionArea && !item.locations.length && !item.mapExamples?.length) places.append(el('p','fact-note', item.scavenge ? 'Found by scavenging. The wiki names no specific building.' : 'No verified scavenging location for this item.'));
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
    if (active >= 0 && options[active]) options[active].setAttribute('aria-selected','false');
    active = options.length ? Math.max(0, Math.min(next, options.length-1)) : -1;
    if (active < 0) { query.removeAttribute('aria-activedescendant'); return; }
    options[active].setAttribute('aria-selected','true'); query.setAttribute('aria-activedescendant', options[active].id);
    if (scroll) options[active].scrollIntoView({block:'nearest'});
  }
  function showResults(list) {
    results = list; active = -1; $('detailView').hidden = true; $('results').hidden = false;
    $('suggest').hidden = true;
    $('resultsTitle').textContent = browsing ? 'All items' : 'Matches'; $('matchCount').textContent = String(list.length);
    const wrap = $('matches'); wrap.replaceChildren();
    list.forEach((item, i) => {
      const option = el('div','option'); option.id = 'match-' + i; option.setAttribute('role','option');
      option.setAttribute('aria-selected','false'); option.dataset.index = i;
      const title = el('div', 'result-title');
      title.append(el('span','', item.name));
      if (item.tags?.includes('book')) title.append(el('small','result-hint',item.routes[0].name));
      else if (item.missionMinimum != null) title.append(el('small','result-hint','Mission level ' + item.missionMinimum + '+'));
      option.append(title, el('small','',item.type)); wrap.append(option);
    });
    $('noResult').hidden = list.length > 0;
    if (!list.length) {
      $('emptyMessage').textContent = 'No indexed item matches “' + query.value.trim() + '”.';
      $('wikiSearch').href = 'https://thelaststand.fandom.com/wiki/Special:Search?query=' + encodeURIComponent(query.value.trim());
    }
    query.setAttribute('aria-expanded', String(Boolean(list.length))); query.removeAttribute('aria-activedescendant');
    wrap.scrollTop = 0; setActive(0, false);
    announce(list.length ? list.length + ' matching items.' : 'No matching items.');
  }
  function syncClear() { const hasText = !!query.value; $('clear').hidden = !hasText; $('slash').hidden = hasText; }
  function select(item, focus = false) {
    $('backToResults').hidden = true;
    cancelPending(); selected = item; record(item); query.value = ''; syncClear();
    browsing = false; expanded = false; results = []; active = -1;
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
    cancelPending(); syncClear(); browsing = false; expanded = false;
    const text = query.value.trim();
    if (!text) { results = []; showItem(); return; }
    const hits = IndexSearch.search(text);
    results = hits.map(hit => hit.item);
    if (!forceList && hits.length && hits[0].rank <= 2) {
      selected = hits[0].item; showItem(); announce(selected.name + ', acquisition details shown.');
      pendingRecent = selected; commitTimer = setTimeout(() => { commitPending(); showShelf(); }, 320);
    } else showResults(results);
  }
  function clearSearch() { commitPending(); query.value = ''; syncClear(); browsing = false; results = []; active = -1; showItem(); query.focus(); }
  function browse() {
    commitPending(); query.value = ''; syncClear(); browsing = true; query.focus(); showResults(MATERIALS);
  }
  function copyText(item) {
    const rows = item.recycle.map(r => '• ' + r.name + (r.note ? ' (' + r.note + ')' : '') + (r.group === 'Qualifying variants' ? ' — qualifying variants' : ''));
    const places = item.locations.map(r => '• ' + r.name);
    if (item.anyMissionArea) places.push('Any mission area, including low-level neighborhoods.');
    if (item.missionMinimum != null) places.unshift('Mission level ' + item.missionMinimum + '+');
    if (item.mapExamples?.length) places.push('Example maps with matching containers (original layouts)', ...useLines(item.mapExamples));
    const acquisition = [...rows, ...useLines(item.routes || []), ...(item.method ? [item.method] : []), ...(item.boxSources?.length ? ['Possible box drops', ...item.boxSources] : [])];
    if (!acquisition.length && !places.length && !item.scavenge) acquisition.push('Acquisition source unverified.');
    return [item.name, ...(acquisition.length ? ['', sourceTitle(item), ...acquisition] : []),
      '', 'Likely scavenging locations', ...(places.length ? places : [item.scavenge ? 'Found by scavenging. The wiki names no specific building.' : 'No verified scavenging location for this item.']),
      ...(item.uses?.length ? ['', 'Used for', ...useLines(item.uses)] : []),
      '', referenceURL(item)].join('\n');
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
  query.addEventListener('input', () => searchInput());
  query.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if ($('results').hidden) { if (query.value.trim()) searchInput(true); else browse(); return; }
      setActive(active + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (e.key === 'Enter') {
      if (!$('results').hidden && results[active]) { e.preventDefault(); pickResult(active); }
      else if ($('results').hidden && query.value.trim()) { e.preventDefault(); select(selected, true); }
    }
  });
  document.addEventListener('keydown', e => {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === '/' && document.activeElement !== query && !/TEXTAREA|INPUT/.test(document.activeElement?.tagName || '')) {
      e.preventDefault(); query.focus(); query.select();
    } else if (e.key === 'Escape' && (query.value || !$('results').hidden)) {
      e.preventDefault(); e.stopPropagation(); clearSearch();
    }
  });
  $('matches').addEventListener('click', event => { const row = event.target.closest('[data-index]'); if (row) pickResult(Number(row.dataset.index)); });
  $('shelfItems').addEventListener('click', event => {
    const b = event.target.closest('[data-item]'); if (!b) return;
    select(items.get(b.dataset.item));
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
  $('browse').addEventListener('click', browse); $('copy').addEventListener('click', copy);
  for(const [id,uses] of [['findView',false],['useView',true]]){
    $(id).addEventListener('click',()=>{viewingUses=uses;showItem();});
  }
  $('popout').addEventListener('click', () => {
    const url = new URL('finder.html', location.href); url.searchParams.set('window','1'); url.searchParams.set('item',selected.name);
    if(viewingUses) url.searchParams.set('view','uses');
    const child = window.open(url.toString(),'dzSalvageReference','popup=yes,width=440,height=650,resizable=yes,scrollbars=yes');
    if (child) child.focus(); else announce('Allow the reference window to open in your browser.');
  });
  window.addEventListener('storage', event => {
    if (event.key === null || event.key.startsWith(prefix)) { if (event.key) memory.delete(event.key.slice(prefix.length)); else memory.clear(); updateSave(); showShelf(); }
  });
  window.addEventListener('pagehide', commitPending);
  $('browse').firstElementChild.textContent = 'Browse ' + MATERIALS.length + ' items'; showItem();
  if (popup || params.has('window')) query.focus({preventScroll:true});
})();
