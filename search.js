const IndexSearch = (() => {
  const aliases = {
    'Ammunition': ['ammo'], 'Gun Powder': ['gunpowder'], 'Lense': ['lens', 'lenses'],
    'pH Kit': ['ph testing kit'], 'Sights': ['sight'], 'Electronic Scrap': ['electronics scrap'],
    'Fore-end': ['forend', 'foreend'], 'Grip': ['handgrip'], 'Fuel': ['f u e l']
  };

  function normalize(text) {
    return text.normalize('NFKD').toLowerCase().replace(/\p{Mark}/gu, '')
      .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function singular(word) {
    if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
    if (/(ches|shes|xes|sses)$/.test(word)) return word.slice(0, -2);
    if (word.length > 3 && word.endsWith('s') && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
    return word;
  }
  // Restricted Damerau–Levenshtein also catches a swapped pair in “cylidner”.
  function distance(a, b, limit) {
    if (Math.abs(a.length - b.length) > limit) return limit + 1;
    let older, previous = Array.from({length: b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(row[j-1] + 1, previous[j] + 1, previous[j-1] + Number(a[i-1] !== b[j-1]));
        if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) {
          row[j] = Math.min(row[j], older[j-2] + 1);
        }
      }
      older = previous;
      previous = row;
    }
    return previous[b.length];
  }
  const index = MATERIALS.map(item => {
    const key = normalize(item.name);
    const tags = (item.tags || []).flatMap(tag => normalize(tag).split(' '));
    const extra = [];
    if (typeof Revive !== 'undefined') {
      const data=Revive.main(item);
      if (data?.name && !item.name.startsWith(data.name)) extra.push(data.name);
      if (data?.vest) tags.push('armor','armour','vest');
      if (data) {
        if (data.quality) tags.push(normalize(data.quality));
        for (const [label] of Revive.statRows(data)) tags.push(...normalize(label).split(' '));
        if (data.damage) tags.push('damage');
      }
    }
    return {item, key, tags, words: key.split(' '), aliases: [...(aliases[item.name] || []), ...(item.aliases || []), ...extra].map(normalize)};
  });
  function search(text) {
    const key = normalize(text);
    if (!key) return [];
    const terms = key.split(' ');
    const stems = terms.map(singular).join(' ');
    if (typeof Revive !== 'undefined' && ['armor','armour','vest'].includes(stems)) {
      return index.filter(entry=>Revive.armor(entry.item))
        .map(({item,key:name})=>({item,rank:name===key?0:8})).sort((a,b)=>a.rank-b.rank);
    }
    const bookCategory = /^(?:(challenge) books?|(tactics) manuals?|books?)(?: (.+))?$/.exec(key);
    if (bookCategory) {
      const [, challenge, tactics, filter] = bookCategory;
      return index.filter(({item, words}) => item.tags?.includes('book')
        && (!challenge || item.type === 'Challenge book')
        && (!tactics || item.type === 'Tactics manual')
        && (!filter || filter.split(' ').every(term => words.some(word => word.startsWith(term)))))
        .map(({item}) => ({item, rank: 8}));
    }
    const category = ['weapon', 'component', 'gear', 'clothing', 'resource', 'medical item',
      'crafting kit', 'supply box', 'reward box', 'schematic', 'research note', 'key', 'upgrade token'];
    if (category.includes(stems) && !index.some(entry => entry.key === key)) {
      return index.filter(({item}) => normalize(item.type) === stems).map(({item}) => ({item, rank: 8}));
    }
    function rank(entry) {
      if (entry.key === key) return 0;
      if (entry.aliases.includes(key)) return 1;
      if (entry.words.map(singular).join(' ') === stems) return 2;
      if (entry.key.startsWith(key)) return 8;
      if (entry.words.includes(key)) return 12;
      if (terms.every(t => entry.words.some(w => w.startsWith(t)))) return 15;
      if (entry.key.includes(key)) return 21;
      if (entry.tags.length && terms.every(term => [...entry.tags, ...entry.words].some(word => singular(word) === singular(term)))) return 23;
      if (key.length < 4) return Infinity;
      const limit = key.length >= 7 ? 2 : 1;
      const d = Math.min(...[entry.key, ...entry.words, ...entry.aliases].map(word => distance(key, word, limit)));
      return d <= limit ? 30 + d : Infinity;
    }
    return index.map(entry => ({item: entry.item, rank: rank(entry)})).filter(hit => Number.isFinite(hit.rank))
      .sort((a, b) => a.rank - b.rank || a.item.name.localeCompare(b.item.name));
  }
  function wikiURL(title) {
    const [page, fragment] = title.split('#', 2);
    const path = encodeURIComponent(page.replaceAll(' ', '_'));
    return 'https://thelaststand.fandom.com/wiki/' + path + (fragment ? '#' + encodeURIComponent(fragment.replaceAll(' ', '_')) : '');
  }
  const equipment=new Map(index.filter(e=>['Weapon','Gear','Clothing'].includes(e.item.type)).map(e=>[e.key,e.item]));
  const modifiers=new Set((typeof ITEM_MODIFIERS==='undefined'?[]:ITEM_MODIFIERS).map(normalize));
  function reportedItem(name){
    // A variant inherits a category only when every leading word forms a documented modifier.
    const words=normalize(name).split(' '),reachable=new Set([0]);
    let base;
    for(let start=0;start<words.length;start++){
      if(!reachable.has(start))continue;
      base=equipment.get(words.slice(start).join(' '));if(base)break;
      for(let end=start+1;end<words.length;end++){
        if(modifiers.has(words.slice(start,end).join(' ')))reachable.add(end);
      }
    }
    return {name,type:base?.type||'Community item',baseName:base?.name,communityOnly:true,recycle:[],locations:[],uses:[]};
  }
  return {search, normalize, wikiURL,reportedItem};
})();
