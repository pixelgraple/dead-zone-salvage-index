// Run with node --test tests/mission-rolls.cjs. All cards are synthetic.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=['catalog.js','catalog-levels.js','assets/revive-rolls.js','assets/revive-roll-view.js']
  .map(f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')).join('\n');
const {RollStats:R,MissionRolls:V}=vm.runInNewContext(source+'\n;({RollStats,MissionRolls})');
const card=(body,level=16,patch={})=>({name:'Body Armor',type:'Gear',quantity:1,extra:['Level '+level],body,...patch});
const plain=o=>JSON.parse(JSON.stringify(o));

test('uses printed levels and unambiguous cards only',()=>{
  const body=['Melee Resistance +12%'];
  for(const extra of [[],['Level 0'],['Level 201'],['Level 10','Level 11'],['Requires Level 23']]){
    assert.equal(R.parse(card(body,7,{extra})),null);
  }
  assert.equal(R.parse(card(body,7,{type:'Book'})),null);
  assert.equal(R.parse(card(body,7,{quantity:2})),null);
  assert.equal(R.parse(card(['Some description 19%','Requires 42','- Military +10%'])),null);
  assert.equal(R.parse(card(['Health +1%','Health +2%'])),null);
  assert.equal(R.parse(card(['Health +0%'])).stats.healthPct,0);
});
test('Good and Poor cards retain both effective range fields independently',()=>{
  for(const quality of ['Good','Poor']){
    const result=R.parse(card(['30','DMG PER SECOND','Minimum Effective Range','2.5','Effective Range','9'],14,{type:quality+' Rifle'}));
    assert.equal(result.quality,quality);
    assert.equal(result.stats.minRange,2.5);
    assert.equal(result.stats.range,9);
  }
});
test('final values stay separate from modifiers and prefix breakdowns',()=>{
  const weapon=R.parse(card(['24.8','DMG PER SECOND','8 – 17 Damage','Hit Chance','63.4%',
    'Reload Speed','1.2 sec','Capacity','18','Hit Chance +2%','Noise -15%'],14,{name:'Example',type:'Pistol'}));
  assert.deepEqual(plain(weapon.stats),{dps:24.8,damageLow:8,damageHigh:17,hit:63.4,reload:1.2,capacity:18,hitPct:2,noisePct:-15});
  const gear=R.parse(card(['Health +11.4%','   - Military +10%','Movement Speed −3.5%','Carry Limit +2'],12,{type:'Elite Gear'}));
  assert.equal(gear.quality,'Elite');
  assert.deepEqual(plain(gear.stats),{healthPct:11.4,movePct:-3.5,carryFlat:2});
  assert.equal(R.parse(card(['-10','DMG PER SECOND','18 - 8 Damage','Hit Chance','140%'],3,{type:'Pistol'})),null);
});
test('exact titles win and unrelated names stay apart',()=>{
  assert.equal(V.base('Tactical Shotgun'),'Tactical Shotgun');
  assert.equal(V.base('Maintained Military Weapon Cleaning Tools'),'Weapon Cleaning Tools');
  assert.equal(V.base('Invented UZI'),'Invented UZI');
  assert.equal(V.base('Quiet UMP-45'),'UMP-45');
});
test('different copies, item levels and qualities keep independent counts',()=>{
  const samples=R.extract([card(['Health +2%','Move speed -2%']),card(['Health +4%']),card(['Health +2%']),
    card(['Health +6%'],15),card(['Health +7%'],16,{type:'Elite Gear'})]);
  const groups=R.summarize(samples);
  assert.equal(groups.length,3);
  const group=groups.find(g=>g.itemLevel===16 && !g.quality);
  assert.equal(group.drops,3);
  assert.deepEqual(plain(group.stats.healthPct),{min:2,max:4,count:3});
  assert.deepEqual(plain(group.stats.movePct),{min:-2,max:-2,count:1});
  const level=R.combine(groups.filter(g=>g.itemLevel===16));
  assert.equal(level.drops,4);
  assert.deepEqual(plain(level.stats.healthPct),{min:2,max:7,count:4});
});
