// The popup and field guide share game IDs, units, labels and ordering.
const Revive = (() => {
  'use strict';
  const {date, page, imageRoot, cards} = REVIVE_CATALOG;
  const byName = new Map(Object.entries(cards)), titles = new Map();
  for (const [title, editions] of byName) for (const edition of editions) titles.set(edition.id, title);
  const list = item => byName.get(item.name) || byName.get(item.baseName) || [];
  const main = item => list(item)[0];
  const armor = item => !!main(item)?.vest;
  function image(item,data = main(item)) {
    if (!data?.file) return null;
    return {url:'assets/revive/'+data.file, source:imageRoot+data.source};
  }
  function edition(row) {
    if (row.id === 'cash') return 'Inventory';
    if (row.id === 'fuel-quest-reward') return 'Quest reward';
    if (row.id === 'fuel-infamous-refund') return 'Infamous refund';
    const code = row.id.split(':')[2] || '';
    const [group, sequence] = code.split('-');
    const name = {perm:'Permanent',temp:'Timed',store:'Store '+sequence}[group] || code;
    const lasts = row.stats?.find(([key])=>key==='Lasts')?.[1];
    return lasts && lasts!==name ? name+' · '+lasts : name;
  }
  function levelText([lo,hi]) {
    return hi == null ? lo+' min' : lo===hi ? String(lo) : lo+'–'+hi;
  }
  function statRows(row) {
    return (row.stats || []).map(([label,value])=>{
      if (label === 'Requires') return ['Requires',value.replace(/^Requires /,'')];
      const aliases = {
        cap_loot_quality:'Quality find cap', cap_infected_kill_xp:'Infected XP cap',
        cap_equip:'Carry limit cap', '%s XP per Infected Kill':'XP per infected kill',
        'Chance to find quality items':'Quality find chance'
      };
      return [aliases[label] || label,value];
    });
  }
  function facts(row) {
    const rows = [];
    if (row.stack) rows.push(['Stack size',String(row.stack)]);
    if (row.offers) {
      for (const offer of row.offers) {
        const label = 'Store ×'+offer.qty+(offer.level ? ' · Level '+offer.level : '');
        rows.push([label,offer.price+' Fuel']);
      }
    }
    const craft = row.craft;
    if (craft) {
      if (craft.building) rows.push(['Craft at',craft.building[0]+' · Level '+craft.building[1]]);
      if (craft.level) rows.push(['Crafted level',String(craft.level)]);
      if (craft.fee) rows.push(['Crafting fee',craft.fee+' Fuel']);
      if (craft.price) rows.push(['Schematic',craft.price+' Fuel']);
      if (craft.limited) rows.push(['Crafting','Limited time']);
    }
    return rows;
  }
  function related(row) {
    const refs = entries => entries.map(([id,n])=>[titles.get(id),n]);
    const groups = [];
    if (row.craft?.ingredients?.length) groups.push(['Ingredients',refs(row.craft.ingredients)]);
    if (row.recycle?.length) groups.push(['Recycles into',refs(row.recycle)]);
    if (row.crates?.length) groups.push(['Possible box drops',row.crates.map(id=>[titles.get(id),null])]);
    return groups;
  }
  // Sorting uses the listed game value. Unknown values and single damage
  // values without a range stay below cards with an explicit minimum/maximum.
  const sortOptions = [
    ['maxDamage','Max damage'],['minDamage','Min damage'],['health','Health'],
    ['projectile','Projectile resistance'],['melee','Melee resistance'],['scavenge','Scavenge speed'],
    ['move','Move speed'],['qualityFind','Quality find chance']
  ];
  const labels = {health:'Health',projectile:'Projectile Resistance',melee:'Melee Resistance',
    scavenge:'Scavenge Speed',move:'Move Speed',qualityFind:'Chance to find quality items'};
  const numbers = new Map();
  for (const [name,[row]] of byName) {
    const stats = new Map(row.stats);
    const values = new Map();
    if (row.damage) {
      values.set('minDamage',row.damage[0]);
      values.set('maxDamage',row.damage[1]);
    }
    for (const [key,label] of Object.entries(labels)) {
      const value = stats.get(label);
      if (value && /^[+-]?\d+(?:\.\d+)?%$/.test(value)) values.set(key,parseFloat(value));
    }
    numbers.set(name,values);
  }
  const isSort = id => sortOptions.some(([key])=>key===id);
  const numeric = (item,sort) => numbers.get(item.name)?.get(sort);
  function compare(a,b,sort) {
    const x=numeric(a,sort), y=numeric(b,sort);
    if (x==null || y==null) return Number(x==null)-Number(y==null);
    return y-x;
  }
  function summary(item,sort) {
    const row = main(item);
    if (!row || item.baseName) return '';
    const bits = [];
    if (isSort(sort) && numeric(item,sort)!=null && labels[sort]) {
      bits.push(sortOptions.find(([key])=>key===sort)[1]+' '+new Map(row.stats).get(labels[sort]));
    } else if (row.damage) bits.push(row.damage.join('–')+' damage');
    else if (!['Weapon','Gear','Clothing'].includes(item.type)) return '';
    if (row.levels) bits.push('Lv '+levelText(row.levels));
    if (!bits.length && row.quality) bits.push(row.quality);
    return bits.join(' · ');
  }
  return {list,main,armor,image,edition,statRows,levelText,facts,related,summary,date,page,sortOptions,isSort,compare};
})();
