/* Numeric observations from completed mission tooltips. No catalog estimates. */
'use strict';
const RollStats = (() => {
  const fields = {}, pairs = new Map(), bonuses = new Map();
  function add(id,label,unit='',min=0,max=100000,bonus=false) {
    fields[id]={label,unit,min,max,bonus};
  }
  add('dps','Damage per second');
  add('damageLow','Lower damage');
  add('damageHigh','Upper damage');
  const key = s => s.replace(/\s+/g,' ').trim().toLowerCase();
  function paired(id,label,unit='',max=10000) {
    add(id,label,unit,0,max);
    pairs.set(key(label),id);
  }
  paired('range','Effective range');
  paired('minRange','Minimum effective range');
  paired('aim','Aim time','s',600);
  paired('rate','Attacks per second');
  paired('hit','Hit chance','%',100);
  paired('noise','Noise');
  paired('knockback','Knockback','%',100);
  paired('reload','Reload speed','s',600);
  paired('capacity','Capacity');
  paired('ammo','Ammo cost');
  paired('throw','Max. throw range');
  paired('fuse','Detonation time','s',600);
  function bonus(id,label,units='%',aliases=[]) {
    const keys = {};
    for(const unit of units.split('|')){
      const code=id+(unit==='%'?'Pct':'Flat');
      const duplicate=pairs.has(key(label))||label==='Damage';
      add(code,label+(duplicate?' modifier':''),unit,-10000,10000,true);
      keys[unit]=code;
    }
    for(const name of [label,...aliases])bonuses.set(key(name),keys);
  }
  bonus('projectile','Projectile resistance','%',['Projectile damage resistance']);
  bonus('melee','Melee resistance','%',['Melee damage resistance']);
  bonus('explosive','Explosive resistance','%',['Explosive damage resistance']);
  bonus('suppression','Suppression resistance');
  bonus('health','Health','%|');
  bonus('injury','Injury chance');
  bonus('carry','Carry limit','%|',['Carry capacity']);
  bonus('move','Move speed','%',['Movement speed']);
  bonus('scavenge','Scavenge speed','%',['Scavenging speed']);
  bonus('find','Quality find chance','%',['Chance to find quality items','Quality find']);
  bonus('heal','Heal speed','%',['Healing speed']);
  bonus('restore','Restore health','%|');
  bonus('meleeCombat','Melee combat','%|');
  bonus('rangedCombat','Ranged combat','%|');
  bonus('spot','Trap spotting','%|');
  bonus('disarm','Trap disarming','%|');
  bonus('xp','XP per infected kill','%|');
  bonus('damage','Damage','%|');
  bonus('buildings','Damage vs. buildings','%',['Damage vs buildings']);
  bonus('hit','Hit chance');
  bonus('range','Effective range','%|',['Range']);
  bonus('knockback','Knockback');
  bonus('noise','Noise','%|');
  bonus('capacity','Capacity','%|');
  bonus('rate','Attacks per second','%',['Attack speed','Fire rate']);
  bonus('reload','Reload speed');
  bonus('aim','Aim time');
  bonus('ammo','Ammo cost');
  bonus('enemy','Enemy suppression');
  const qualities=['Poor','Good','Common','Uncommon','Rare','Superior','Elite','Unique','Premium','Infamous','Legendary','Special','Crafted','Improvised','Damaged','Unidentified'];
  const qualityMap=new Map(qualities.map(q=>[key(q),q]));
  function level(i) {
    const labels=(i.extra||[]).map(s=>/^\s*(?:level|lvl\.?)\s*(\d{1,3})\s*$/i.exec(s)).filter(Boolean);
    const n=Number(labels[0]?.[1]);
    return labels.length===1 && n>=1 && n<=200?n:null;
  }
  const amount=/^([+-]?(?:\d{1,6}(?:\.\d{1,5})?|\.\d{1,5}))\s*(%|s|sec|seconds?)?$/i;
  function parse(i) {
    const itemLevel=level(i);
    if(!itemLevel || i.quantity!==1 || !i.name.trim() || !i.body?.length)return null;
    const type=key(i.type), lines=i.body.map(s=>s.trim().replace(/\u2212/g,'-').replace(/\s+/g,' '));
    const gear=/(?:^| )(?:gear|armo[u]?r|vest|clothing|equipment)$/.test(type);
    const weapon=lines.some(s=>/^DMG PER SECOND$/i.test(s));
    if(!gear&&!weapon)return null;
    const stats={},conflicts=new Set();
    function put(id,n) {
      const field=fields[id];
      if(!field || !Number.isFinite(n) || n<field.min || n>field.max || conflicts.has(id))return;
      if(Object.hasOwn(stats,id) && stats[id]!==n){delete stats[id];conflicts.add(id);return;}
      stats[id]=n;
    }
    for(let j=0;j<lines.length;j++){
      const s=lines[j];
      if(weapon && /^DMG PER SECOND$/i.test(s)){
        const v=amount.exec(lines[j-1]||'');
        if(v&&!v[2])put('dps',Number(v[1]));
        continue;
      }
      const damage=weapon && /^(\d{1,6}(?:\.\d{1,5})?)\s*[-–—]\s*(\d{1,6}(?:\.\d{1,5})?)\s+Damage$/i.exec(s);
      if(damage && +damage[1]<=+damage[2] && +damage[2]<=100000){
        put('damageLow',+damage[1]);put('damageHigh',+damage[2]);continue;
      }
      // An indented prefix contribution is already included in the displayed total.
      if(!/^[A-Za-z]/.test(s))continue;
      const inline=/^(.+?)\s+([+-]\s*\d+(?:\.\d+)?\s*%?)$/.exec(s);
      const label=key(inline?inline[1]:s);
      const v=amount.exec(inline?inline[2].replace(/\s/g,''):lines[j+1]||'');
      if(!v)continue;
      const unit=v[2]?(v[2]==='%'?'%':'s'):'';
      const id=weapon && !inline && pairs.get(label);
      if(id && fields[id].unit===unit)put(id,+v[1]);
      else if(inline || gear || /^[+-]/.test(v[1]))put(bonuses.get(label)?.[unit],+v[1]);
    }
    if(!Object.hasOwn(stats,'damageLow') || !Object.hasOwn(stats,'damageHigh')){
      delete stats.damageLow;delete stats.damageHigh;
    }
    if(!Object.keys(stats).length)return null;
    const quality=qualityMap.get(type.split(' ')[0])||'';
    return {name:i.name.trim(),itemLevel,quality,stats};
  }
  function extract(items){return items.map(parse).filter(Boolean);}
  // One observation per card. A missing stat contributes neither a zero nor a sample.
  function summarize(rolls){
    const groups=new Map();
    for(const {name,itemLevel,quality,stats} of rolls){
      const id=JSON.stringify([name,itemLevel,quality]);
      if(!groups.has(id))groups.set(id,{name,itemLevel,quality,drops:0,stats:{}});
      const g=groups.get(id);g.drops++;
      for(const [k,n] of Object.entries(stats)){
        const r=g.stats[k]??={min:n,max:n,count:0};
        r.min=Math.min(r.min,n);r.max=Math.max(r.max,n);r.count++;
      }
    }
    return [...groups.values()];
  }
  function combine(groups){
    const stats={};let drops=0;
    for(const g of groups){
      drops+=g.drops;
      for(const [k,v] of Object.entries(g.stats)){
        if(!Object.hasOwn(fields,k))continue;
        const r=stats[k]??={min:v.min,max:v.max,count:0};
        r.min=Math.min(r.min,v.min);r.max=Math.max(r.max,v.max);r.count+=v.count;
      }
    }
    return {drops,stats};
  }
  return {fields,qualities,level,parse,extract,summarize,combine};
})();

