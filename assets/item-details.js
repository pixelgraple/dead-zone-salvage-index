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
  function render(item, icon, compact=false) {
    const data = get(item);
    if (!data) return null;
    const block = node('section',compact ? 'base-card base-compact' : 'base-card detail-section');
    const title = node('div','base-heading');
    const h = node(compact?'h3':'h2','',data.stats?.length || data.variants?.length ? 'Base stats' : 'Item details');
    h.prepend(icon);
    title.append(h);
    const source = sources.get(data.source);
    if (source) {
      const link = node('a','base-origin',source[0]+' ↗');
      link.href = source[1];
      link.title = 'Open reference data for '+(item.baseName || item.name);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      title.append(link);
    }
    block.append(title);
    if (item.baseName && !records.has(item.name)) {
      block.append(node('p','base-inherited','Base item · '+item.baseName+' · Extra modifiers excluded'));
    }
    if (data.description) block.append(node('p','base-description',data.description));
    addValues(block,data);
    if (data.note) block.append(node('p','base-note',data.note));
    return block;
  }
  function lines(item) {
    const data = get(item);
    if (!data) return [];
    const format = rows => rows.map(([label,value]) => '• '+label+' — '+value);
    const result = ['',item.baseName ? 'Base item · '+item.baseName : (data.stats ? 'Base stats' : 'Item details')];
    if (data.description) result.push(data.description);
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
