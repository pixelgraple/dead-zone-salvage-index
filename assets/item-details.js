/* Shared by the offline finder and the web guide. All values are plain text. */
const SalvageDetails = (() => {
  'use strict';
  const records = new Map(Object.entries(typeof BASE_STATS === 'undefined' ? {} : BASE_STATS));
  const archive = 'https://github.com/salah-rashad/tlsdz-assets/tree/67a4cea6109ce3bb60170955b1f8f787db27766c/data/xml';
  const english = 'https://github.com/SwitchCompagnie/DeadZone-Revive-Translations/blob/a00ad47d5492a55a4a93f4ca93185f630a857caa/en.xml';
  const sources = new Map([
    ['effects.xml', ['Original game', archive]],
    ['items.xml', ['Original game', archive]],
    ['revive-en.xml', ['Revive text', english]],
    ['Crafting Kit', ['Kit reference', 'https://thelaststand.fandom.com/wiki/Crafting_Kit']]
  ]);
  function node(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }
  function get(item) {
    // Only the indexer's exact matches and recognized modifier prefixes may
    // resolve a community item. A similar name does not imply the same stats.
    return records.get(item.name) || records.get(item.baseName);
  }
  function rows(values) {
    const table = node('dl', 'base-values');
    for (const [label, value] of values) {
      const row = node('div');
      row.append(node('dt', '', label),node('dd', '', value));
      table.append(row);
    }
    return table;
  }
  function addValues(section, data) {
    const common = data.stats || [], editions = data.variants || [];
    const varies = editions.some(v => v.stats.some(([key]) => key !== 'Duration'));
    // When duration is the only difference, the summary already includes
    // every duration. Otherwise show one complete, selectable edition.
    if (!varies) {
      if (common.length) section.append(rows(common));
      return;
    }
    const filter = node('label','base-edition');
    filter.append(node('span','','Edition'));
    const selector = node('select');
    for (const [index,edition] of editions.entries()) {
      const time = edition.stats.find(([key]) => key === 'Duration')?.[1];
      const label = time && time !== 'Permanent' ? edition.name+' · '+time : edition.name;
      selector.add(new Option(label, String(index)));
    }
    const box = node('div','base-selected');
    box.setAttribute('aria-live','polite');
    function choose() {
      const values = editions[selector.selectedIndex].stats;
      const fixed = common.filter(([key]) => !values.some(([k])=>k===key));
      box.replaceChildren(rows([...fixed,...values]));
    }
    selector.addEventListener('change',choose);
    filter.append(selector);
    section.append(filter,box);
    choose();
  }
  function publishedLink(text, url) {
    const link = node('a','base-origin',text+' ↗');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }
  function headline(row) {
    const values = [];
    if (row.damage) values.push(['Min damage',String(row.damage[0])],['Max damage',String(row.damage[1])]);
    if (row.levels) {
      const [low,high]=row.levels;
      values.push(high==null ? ['Min level',String(low)] : ['Item level',Revive.levelText(row.levels)]);
    }
    if (row.quality) values.push(['Quality',row.quality]);
    return values;
  }
  function relatedList(groups, open) {
    const section = node('div','catalog-links');
    for (const [label,refs] of groups) {
      section.append(node('p','',label));
      const list = node('div');
      for (const [name,qty] of refs) {
        const button = node('button','',qty==null ? name : qty+' × '+name);
        button.type='button';
        button.onclick=()=>open(name);
        list.append(button);
      }
      section.append(list);
    }
    return section;
  }
  function renderPublished(block, item, data, published, open, changeArt) {
    const current=published[0];
    if (current.name && !item.baseName && !item.name.startsWith(current.name)) {
      block.append(node('p','base-inherited','Listed in Revive as '+current.name));
    }
    const desc=current.desc;
    if (desc) block.append(node('p','base-description',desc));
    function listing(row) {
      const container=node('div','listing');
      const top=headline(row);
      if (top.length) {
        const grid=rows(top);
        grid.className='revive-ranges';
        if (row.damage) grid.classList.add('has-damage');
        container.append(grid);
      }
      const stats=Revive.statRows(row), facts=Revive.facts(row);
      if (row.stack) stats.push(facts.shift());
      if (stats.length) {
        const table=rows(stats);
        if (stats.length>=4) table.classList.add('revive-stats');
        container.append(table);
      }
      if (['Weapon','Gear','Clothing'].includes(item.type)) {
        const help=row.damage ? 'Base damage per hit. Level and modifiers can change the result.' :
          row.stats?.some(([key])=>key.startsWith('cap_')) ? 'Caps show limits on bonuses.' :
          row.stats?.length ? 'Values shown before modifiers.' :
            'Revive lists no numeric bonuses for this item.';
        container.append(node('p','base-note',help));
      }
      const related = Revive.related(row);
      if (facts.length || related.length) {
        const more=node('details','revive-extra');
        const label=[row.offers && 'Store',row.craft && 'Crafting',row.recycle?.length && 'Recycling',
          row.crates?.length && 'Box drops'].filter(Boolean).join(' · ');
        more.append(node('summary','',label || 'Item information'));
        if (facts.length) more.append(rows(facts));
        if (related.length) more.append(relatedList(related,open));
        container.append(more);
      }
      return container;
    }
    if (published.length===1) block.append(listing(current));
    else {
      const label=node('label','base-edition');
      label.append(node('span','','Revive edition'));
      const select=node('select');
      for (const row of published) select.add(new Option(Revive.edition(row),row.id));
      const box=node('div');
      box.setAttribute('aria-live','polite');
      function choose(){
        const row=published[select.selectedIndex];
        box.replaceChildren(listing(row));
        if (row.file!==current.file || select.selectedIndex===0) changeArt?.(row);
      }
      select.onchange=choose;
      label.append(select);
      block.append(label,box);
      choose();
    }
    if (hasOriginalExtras(data,current)) {
      const original=node('details','revive-extra original-values');
      const book=item.tags?.includes('book');
      const title=book?'Original book effects & editions':data.source==='Crafting Kit'?'Kit bonuses':'Original game stats';
      original.append(node('summary','',title));
      original.open=!!book || ['Crafting kit','Upgrade token','Medical item','Resource'].includes(item.type);
      if (!current.desc && data.description) original.append(node('p','base-description',data.description));
      addValues(original,data);
      if (data.note) original.append(node('p','base-note',data.note));
      const source=sources.get(data.source);
      if (source) original.append(publishedLink(source[0],source[1]));
      block.append(original);
    }
  }
  function hasOriginalExtras(data,row) {
    if (data?.variants?.length) return true;
    const displayed = new Map([...headline(row), ...Revive.statRows(row), ...Revive.facts(row)]
      .map(([k,v])=>[k.toLowerCase(),v]));
    return !!data?.stats?.some(([k,v])=>displayed.get(k.toLowerCase())!==v);
  }
  function render(item, icon, compact=false, open, changeArt) {
    const data = get(item);
    const published=Revive.list(item);
    if (!data && !published.length) return null;
    const block = node('section',compact ? 'base-card base-compact' : 'base-card detail-section');
    const title = node('div','base-heading');
    const h = node(compact?'h3':'h2','',published.length ? 'Revive stats' : data.stats?.length || data.variants?.length ? 'Base stats' : 'Item details');
    h.prepend(icon);
    title.append(h);
    const source = published.length ? ['Item list · '+Revive.date,Revive.page] : sources.get(data.source);
    if (source) title.append(publishedLink(...source));
    block.append(title);
    if (item.baseName && !records.has(item.name)) {
      block.append(node('p','base-inherited','Base item · '+item.baseName+' · Extra modifiers excluded'));
    }
    if (published.length) {
      renderPublished(block,item,data,published,open,changeArt);
      return block;
    }
    if (data.description) block.append(node('p','base-description',data.description));
    addValues(block,data);
    if (data.note) block.append(node('p','base-note',data.note));
    return block;
  }
  function lines(item) {
    const data = get(item);
    const published=Revive.list(item);
    if (!data && !published.length) return [];
    const format = rows => rows.map(([label,value]) => '• '+label+' — '+value);
    const result = [];
    if (item.baseName) result.push('','Base item · '+item.baseName+' · Extra modifiers excluded');
    if (published.length) {
      result.push('','Revive stats · '+Revive.date,Revive.page);
      const description=published[0].desc;
      if (description) result.push(description);
      for (const row of published) {
        if (published.length>1) result.push(Revive.edition(row));
        result.push(...format([...headline(row),...Revive.statRows(row),...Revive.facts(row)]));
        for (const [heading,refs] of Revive.related(row)) {
          result.push(heading,...refs.map(([name,qty])=>'• '+(qty==null?'':qty+' × ')+name));
        }
      }
      if (!hasOriginalExtras(data,published[0])) return result;
    }
    result.push('',data.source==='Crafting Kit'?'Kit reference':published.length?'Original game stats':data.stats?'Base stats':'Item details');
    if (!published[0]?.desc && data.description) result.push(data.description);
    result.push(...format(data.stats || []));
    if (data.variants?.some(v=>v.stats.some(([k])=>k!=='Duration'))) {
      for (const entry of data.variants) result.push(entry.name,...format(entry.stats));
    }
    if (data.note) result.push(data.note);
    if (data.source==='items.xml' || data.source==='effects.xml') result.push('Original game values. Revive may differ.');
    return result;
  }
  return { render,lines };
})();
