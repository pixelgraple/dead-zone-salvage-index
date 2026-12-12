'use strict';
const CommunityLoot = (() => {
  const endpoint='https://legends-rpg.com/deadzone-salvage/api.php';
  async function search(q='',building='',level='',signal,exact=false){
    const url=new URL(endpoint);
    if(q)url.searchParams.set('q',q);
    if(building)url.searchParams.set('building',building);
    if(level)url.searchParams.set('level',level);
    if(exact&&q)url.searchParams.set('exact','1');
    const response=await fetch(url,{credentials:'omit',signal,referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('Community search is temporarily unavailable.');
    const data=await response.json();
    if(!Number.isSafeInteger(data.reports)||!Array.isArray(data.locations)||!Array.isArray(data.items)||!Array.isArray(data.facets))throw Error('Could not read community results.');
    return data;
  }
  const percent=r=>(100*r.hits/r.runs).toLocaleString(undefined,{maximumFractionDigits:1})+'%';
  return {endpoint,search,percent};
})();
