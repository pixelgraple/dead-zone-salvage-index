'use strict';
const CommunityLoot = (() => {
  const endpoint='https://legends-rpg.com/deadzone-salvage/api.php';
  function rangeFrom(params){
    const bound=k=>{const v=params.get(k)||'';return /^\d{1,3}$/.test(v)&&+v>=1&&+v<=200?String(+v):'';};
    const min=bound('minLevel')||bound('level'),max=bound('maxLevel')||bound('level');
    return {kind:params.get('levelType')==='item'?'item':'mission',min,max};
  }
  const active=r=>!!(r.min||r.max);
  function writeRange(params,r){
    for(const k of ['level','minLevel','maxLevel','levelType'])params.delete(k);
    if(r.kind==='item')params.set('levelType','item');
    if(r.min)params.set('minLevel',r.min);
    if(r.max)params.set('maxLevel',r.max);
    return params;
  }
  function rangeLabel(r){
    const type=r.kind==='item'?'Item':'Mission';
    if(!active(r))return 'All '+type.toLowerCase()+' levels';
    if(r.min===r.max)return type+' level '+r.min;
    return type+' levels '+(r.min&&r.max?r.min+'–'+r.max:r.min?r.min+'+':'1–'+r.max);
  }
  function referenceMatch(item,r){
    if(!active(r))return true;
    if(r.kind==='item'){
      const listed=typeof Revive!=='undefined' && Revive.main(item)?.levels;
      const spans=listed?[listed]:(typeof ITEM_LEVELS!=='undefined' && ITEM_LEVELS[item.name])||[];
      // With only a lower bound the catalog confirms just the listed level.
      return spans.some(([lo,hi])=>lo<=Number(r.max||200)&&(hi??lo)>=Number(r.min||1));
    }
    return !!item.anyMissionArea || (item.missionMinimum!=null && item.missionMinimum<=Number(r.max||200));
  }
  function makeRangeForm(initial,onApply){
    const form=document.createElement('form');form.className='level-range';form.setAttribute('aria-label','Level range');
    function control(title,field){
      const label=document.createElement('label');label.append(title,field);form.append(label);return field;
    }
    const kind=control('Filter by',document.createElement('select'));kind.name='levelType';
    kind.add(new Option('Mission level','mission'));kind.add(new Option('Item level','item'));
    function bound(title,name){
      const input=document.createElement('input');Object.assign(input,{type:'number',name,min:'1',max:'200',step:'1',inputMode:'numeric',placeholder:'Any'});
      return control(title,input);
    }
    const min=bound('From','minLevel'),max=bound('To','maxLevel');
    const apply=document.createElement('button');apply.type='submit';apply.textContent='Apply';
    const clear=document.createElement('button');clear.type='button';clear.className='range-clear';clear.textContent='Clear';form.append(apply,clear);
    function validate(){max.setCustomValidity(min.value && max.value && min.valueAsNumber>max.valueAsNumber?'Enter an ending level at or above the starting level.':'');}
    form.addEventListener('input',validate);
    function set(r){kind.value=r.kind;min.value=r.min;max.value=r.max;validate();}
    function submit(){validate();if(form.reportValidity())onApply({kind:kind.value,min:min.value?String(min.valueAsNumber):'',max:max.value?String(max.valueAsNumber):''});}
    form.onsubmit=e=>{e.preventDefault();submit();};
    clear.onclick=()=>{set({kind:'mission',min:'',max:''});submit();};
    set(initial);return {form,set};
  }
  async function directory(range,signal){
    const u=new URL(endpoint);u.searchParams.set('view','catalog');writeRange(u.searchParams,range);
    const response=await fetch(u,{credentials:'omit',referrerPolicy:'no-referrer',signal});
    if(!response.ok)throw Error('Community directory unavailable.');
    const data=await response.json();if(!Array.isArray(data.names))throw Error('Invalid community directory.');
    return data;
  }
  async function search(q='',building='',level='',signal,exact=false,district=''){
    const url=new URL(endpoint);
    if(q)url.searchParams.set('q',q);
    if(building)url.searchParams.set('building',building);
    if(typeof level==='object' && level)writeRange(url.searchParams,level);
    else if(level)url.searchParams.set('level',level);
    if(district)url.searchParams.set('district',district);
    if(exact&&q)url.searchParams.set('exact','1');
    const response=await fetch(url,{credentials:'omit',signal,referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('Community search is temporarily unavailable.');
    const data=await response.json();
    if(!Number.isSafeInteger(data.reports)||!Array.isArray(data.locations)||!Array.isArray(data.items)||!Array.isArray(data.facets))throw Error('Could not read community results.');
    return data;
  }
  const percent=r=>(100*r.hits/r.runs).toLocaleString(undefined,{maximumFractionDigits:1})+'%';
  function placeList(rows,range){
    const host=document.createElement('div');
    const found=(rows||[]).filter(r=>r.hits>0 && r.runs>=r.hits && r.building).slice(0,5);
    if(!found.length){
      const empty=document.createElement('p');empty.className='rank-note';empty.textContent=range.kind==='item' && active(range)?
        'No complete reports confirm this item at these item levels yet.':'No complete reports confirm a find for these mission levels yet.';host.append(empty);return host;
    }
    const list=document.createElement('ol');list.className='ranked-places';
    for(const r of found){
      const li=document.createElement('li'),place=document.createElement('div'),odds=document.createElement('div');
      for(const [parent,tag,value] of [[place,'strong',r.building],[place,'small',r.district||'Zone unrecorded'],[odds,'strong',percent(r)],[odds,'small',r.hits+' / '+r.runs+(r.runs===1?' mission':' missions')]]){
        const n=document.createElement(tag);n.textContent=value;parent.append(n);
      }
      li.append(place,odds);list.append(li);
    }
    host.append(list);return host;
  }
  return {endpoint,search,percent,rangeFrom,writeRange,rangeLabel,active,referenceMatch,makeRangeForm,directory,placeList};
})();
