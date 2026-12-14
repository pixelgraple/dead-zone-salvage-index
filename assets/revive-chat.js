'use strict';
const WikiChat=(()=>{
  const STORE='dz-wiki-conversation-v1';
  const endpoint='https://kluxai.org/deadzone/api/chat';
  const safeLinks=new Set(['kluxai.org','thelaststand.fandom.com','deadzonegame.net','www.deadzonegame.net','steamcommunity.com','github.com','raw.githubusercontent.com','legends-rpg.com','discord.com','store.steampowered.com']);
  function create(tag,cls='',text=''){
    const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;
  }
  function button(text,cls,click){
    const b=create('button',cls,text);b.type='button';b.onclick=click;return b;
  }
  function mount(host){
    let turns=[],controller,serial=0,clock,timeout,at=0;
    const top=create('header','dz-chat-head');
    const brand=create('div','dz-call');
    const wave=create('span','dz-wave');wave.setAttribute('aria-hidden','true');
    for(let i=0;i<7;i++)wave.append(create('i'));
    const words=create('div');
    words.append(create('h2','','DZ Wiki'),create('span','dz-sub','Game chat  /  8K context'));
    brand.append(wave,words);
    const clear=button('Clear chat','dz-quiet',()=>{
      if(!turns.length&&!controller&&!input.value)return;
      if(!window.confirm('Clear the conversation and draft on this device?'))return;
      interrupt();turns=[];input.value='';at=0;save();show();input.focus();
    });
    top.append(brand,clear);
    const log=create('div','dz-transcript');
    log.setAttribute('role','log');log.setAttribute('aria-label','Conversation with DZ Wiki');
    log.tabIndex=0;
    const status=create('div','dz-note');status.setAttribute('role','status');
    const entry=create('form','dz-entry');
    const input=create('textarea');input.rows=2;input.maxLength=320;
    input.placeholder='Ask a Dead Zone question…';input.autocomplete='off';
    input.setAttribute('aria-label','Message DZ Wiki');
    const send=create('button','dz-submit','Send ↗');send.type='submit';
    const footer=create('div','dz-hint');
    const usage=create('span','','0 / 320');
    footer.append(create('span','','Enter to send · Shift + Enter for a new line'),usage);
    const info=create('details','dz-privacy');
    info.append(create('summary','','How chat works'),create('p','','DZ Wiki uses the Discord bot’s game sources. Your question and recent turns go to KluxAI for an answer. Messages stay out of Discord. The chat service keeps no transcript. This browser keeps recent turns and a draft until you clear them or reopen after 24 hours of inactivity. The 8,192-token window drops older turns as needed. Check sources for details and keep personal information out of chat.'));
    entry.append(input,send);
    const bottom=create('div','dz-composer');bottom.append(status,entry,footer,info);
    host.append(top,log,bottom);
    function read(){
      try{
        const data=JSON.parse(localStorage.getItem(STORE)||'null');
        if(!data||!Array.isArray(data.turns))return;
        if(!(Date.now()-data.time<86400000)){localStorage.removeItem(STORE);return;}
        turns=data.turns.filter(t=>t&&typeof t.q==='string'&&typeof t.a==='string'&&typeof t.topic==='string').slice(-96);
        input.value=String(data.draft||'').slice(0,320);at=data.time;
      }catch{}
    }
    function save(){
      at=Date.now();
      try{
        if(!turns.length&&!input.value)localStorage.removeItem(STORE);
        else localStorage.setItem(STORE,JSON.stringify({time:at,turns,draft:input.value}));
      }catch{status.textContent='Chat is available in this window only.';}
    }
    function scroll(){log.scrollTop=log.querySelector('.dz-intro')?0:log.scrollHeight;}
    function bubble(text,user=false,links=[],topic=''){
      const card=create('div','dz-turn '+(user?'dz-player':'dz-wiki'));
      const label=create('span','dz-speaker',user?'You':'DZ Wiki');
      card.append(label);
      if(topic)card.append(create('small','dz-clarify','Looking up “'+topic+'”'));
      card.append(create('p','dz-text',text));
      if(Array.isArray(links)&&links.length){
        const refs=create('div','dz-refs');
        for(const l of links.slice(0,4)){
          try{
            const url=new URL(l.url);
            if(url.protocol!=='https:'||!safeLinks.has(url.hostname)||url.username||url.password)continue;
            const a=create('a','',l.label+' ↗');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';refs.append(a);
          }catch{}
        }
        if(refs.childElementCount)card.append(refs);
      }
      log.append(card);
      return card;
    }
    function phrase(q){input.value=q;save();update();input.focus();}
    function empty(){
      const intro=create('section','dz-intro');
      intro.append(create('span','dz-kicker','SURVIVOR COMMS'),create('h3','','What’s the plan?'),
        create('p','','Ask the game guide a question, then build on the answer. You can change a quantity, switch levels or compare drops.'));
      const ideas=create('div','dz-ideas');
      for(const [title,question] of [['Crafting','How do I craft two Heavy Fabric?'],['Loot','Where can I find Metal Cable?'],['Mission rolls','What rolls have players found for Hammer at level 14?']]){
        const b=button('','dz-prompt',()=>phrase(question));
        b.append(create('strong','',title),create('span','',question),create('i','','↗'));ideas.append(b);
      }
      intro.append(ideas);log.append(intro);
    }
    function row(t){
      bubble(t.q,true);
      bubble(t.a,false,t.links,t.topic!==t.q&&t.topic!=='Dead Zone'?t.topic:'');
    }
    function show(){
      log.replaceChildren();status.replaceChildren();
      if(!turns.length)empty();
      for(const t of turns)row(t);
      update();scroll();
    }
    function update(){
      usage.textContent=input.value.length+' / 320';
      send.disabled=!controller&&!input.value.trim();
      send.textContent=controller?'Stop':'Send ↗';
      clear.disabled=!turns.length&&!controller&&!input.value;
      input.readOnly=!!controller;
    }
    function history(){
      const data=turns.map(({q,a,topic})=>({q,a,topic}));
      const enc=new TextEncoder();
      while(data.length && enc.encode(JSON.stringify(data)).length>88000)data.shift();
      return data;
    }
    function interrupt(){
      serial++;controller?.abort();controller=null;clearInterval(clock);clearTimeout(timeout);
    }
    async function request(){
      if(controller){interrupt();show();status.textContent='Stopped. Your draft is ready to edit.';return;}
      const q=input.value.trim();if(!q)return;
      const id=++serial;
      controller=new AbortController();
      const start=Date.now();save();update();status.replaceChildren();
      if(!turns.length)log.replaceChildren();
      bubble(q,true);
      const pending=bubble('Checking game records…');
      pending.classList.add('dz-pending');scroll();
      clock=setInterval(()=>{
        const sec=Math.round((Date.now()-start)/1000);
        if(sec>3)pending.querySelector('p').textContent='Checking sources · '+sec+'s';
      },1000);
      timeout=setTimeout(()=>controller?.abort(),62000);
      try{
        const res=await fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
          cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q,history:history()})});
        const data=await res.json().catch(()=>null);
        if(id!==serial)return;
        if(!res.ok||!data||typeof data.answer!=='string'||typeof data.topic!=='string'||data.context!==8192){
          throw Error(res.status===429?'busy':'offline');
        }
        const keep=Number.isInteger(data.turns)?Math.min(turns.length,Math.max(0,data.turns)):turns.length;
        const trimmed=keep<turns.length;
        turns=turns.slice(turns.length-keep);
        turns.push({q,a:data.answer,topic:data.topic,links:data.links||[]});
        turns=turns.slice(-96);
        input.value='';save();show();
        if(trimmed)status.textContent='Older turns left the 8K context window.';
        if(log.lastElementChild.offsetHeight>log.clientHeight*.88)log.scrollTop=log.lastElementChild.offsetTop-12;
      }catch(e){
        if(id!==serial)return;
        show();status.textContent=e.message==='busy'?'DZ Wiki is busy. Wait a moment and try again.':'Couldn’t reach DZ Wiki. Your draft is saved.';
        status.append(button('Retry','dz-quiet',request));
      }finally{
        if(id===serial){
          controller=null;clearInterval(clock);clearTimeout(timeout);update();
          if(!host.hidden)input.focus({preventScroll:true});
        }
      }
    }
    input.oninput=()=>{update();save();};
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!controller)request();}};
    entry.onsubmit=e=>{e.preventDefault();void request();};
    window.addEventListener('storage',e=>{
      if(e.key!==STORE&&e.key!==null)return;
      if(!e.newValue){interrupt();turns=[];input.value='';show();return;}
      if(!controller&&document.activeElement!==input){read();show();}
    });
    read();show();
    return {enter(focusInput=true){
      if(at&&Date.now()-at>=86400000&&!controller){turns=[];input.value='';save();show();}
      const initialFocus=document.activeElement;
      requestAnimationFrame(()=>{
        scroll();
        if(focusInput&&initialFocus===document.activeElement&&matchMedia('(pointer:fine)').matches&&!host.hidden)input.focus({preventScroll:true});
      });
    }};
  }
  return {mount};
})();
