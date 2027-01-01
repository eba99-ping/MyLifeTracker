globalThis.Festival=(()=>{
  let api,set,s,p,me='',generation=0,book=null,last=0,error=false,busy=false,eventKey='',page='',localDay='',localEvents=[],chosen='',cal;
  const T=(a,b)=>api.tr(a,b),root=()=>document.getElementById('festival');
  const labels={birthday:['Төрсөн өдрийн мэнд!','Happy birthday!'],newyear:['Шинэ жилийн мэнд!','Happy New Year!'],naadam:['Сайхан наадаарай!','Happy Naadam!'],lunar:['Сар шинэдээ сайхан шинэлээрэй!','Happy Tsagaan Sar!'],hundred:['100 өдрийн од','100-day star'],rose:['Сарнай','Rose'],moon:['Сар','Moon'],leaf:['Навч','Leaf']};
  const name=k=>T(...labels[k]);
  const button=(id,label)=>'<button data-gift="'+id+'">'+api.esc(label)+'</button>';
  const paths={rose:'M16 18C-6 4 14 0 16 9 20-1 40 5 16 18M16 18v12m0-4-7-5',moon:'M21 3A13 13 0 1 0 30 22 14 14 0 0 1 21 3Z',leaf:'M5 26Q-3 8 28 3q0 28-23 23L21 11',hundred:'M16 1l4 10 11 1-8 7 2 11-9-6-9 6 2-11-8-7 11-1Z',lunar:'M3 7 11 3l5 4 5-4 8 4-3 10-4-3 2 15H8l2-15-4 3Z M12 4l8 8v14M8 18h16',birthday:'M4 29 14 3l13 22Z M8 18l16 2 M9 12l9 2',newyear:'M16 1v30M3 8l26 16M3 24 29 8M9 5l7 6 7-6 M9 27l7-6 7 6',naadam:'M16 2 29 16 16 30 3 16Z M16 9l7 7-7 7-7-7Z'};
  const icon=k=>'<svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><path fill="'+({moon:'#ffd76f',rose:'#ff818c',leaf:'#60c183',lunar:'#42a9ba',birthday:'#da79b2',newyear:'none'}[k]||'#f6ba54')+'" d="'+paths[k]+'" stroke="'+(k==='newyear'?'#8ebef7':'#81528d')+'" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  function costume(){
    if(!s||!p)return;
    const k=localEvents.includes('lunar')?'lunar':localEvents.includes('birthday')?'birthday':p.gift;
    document.querySelectorAll('#n-island-pet,.n-walker,#petStage,.n-portrait,#petBriefIcon').forEach(el=>{
      if(el.querySelector('.n-wear')?.dataset.wear===k)return;
      el.querySelector('.n-wear')?.remove();
      if(k&&paths[k])el.insertAdjacentHTML('beforeend','<span class="n-wear" data-wear="'+k+'">'+icon(k)+'</span>');
    });
  }
  function celebrate(){
    const key=localEvents[0]||'',tag=key+localDay+me+TemuulLocale.language;
    if(tag===eventKey)return;
    eventKey=tag;document.body.dataset.event=key;document.querySelector('.n-party')?.remove();
    const bar=document.getElementById('n-celebrate')||document.createElement('button');
    bar.id='n-celebrate';bar.hidden=!key;
    if(!key)return;
    bar.onclick=()=>api.switchPage('island');
    bar.innerHTML=icon(key)+api.esc((key==='birthday'?s.profile.name+' · ':'')+name(key))+'<span id="n-count"></span>';
    document.querySelector('.n-controls').before(bar);
    const party=document.createElement('div');party.className='n-party';party.setAttribute('aria-hidden','true');
    if(key==='birthday')bar.insertAdjacentHTML('afterbegin','<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><path fill="#ed879c" d="M3 14h26v14H3z"/><path fill="#fff3d4" d="M3 14h26v6l-6-2-7 3-7-3-6 2Z"/><path stroke="#8956d9" stroke-width="2" d="M16 14V8"/><path fill="#f9ad42" d="M16 2Q10 9 16 9 21 9 16 2"/></svg>');
    party.innerHTML=Array.from({length:36},(_,i)=>'<i style="left:'+(i*47%100)+'%;--delay:-'+(i*.51)+'s;--tone:'+['#ab86ff','#ffc084','#66cbb6'][i%3]+'"></i>').join('');
    document.body.append(party);
  }
  async function request(action,extra={}){
    const g=generation,user=s.user;
    const token=await user.getIdToken();
    const response=await fetch('/api/island',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,zone:Intl.DateTimeFormat().resolvedOptions().timeZone,...extra}),signal:AbortSignal.timeout(15500)});
    if(!response.ok)throw Error('service');
    const result=await response.json();
    if(g!==generation||api.snapshot().user?.uid!==user.uid)throw Error('account');
    return result;
  }
  async function run(fn){
    if(busy)return;
    const g=generation;
    busy=true;error=false;draw();
    try{await fn()}catch{if(g===generation)error=true}
    finally{if(g===generation){busy=false;draw()}}
  }
  function apply(b){
    book=b;api.prizes(Object.fromEntries(Object.entries(b.prizes).filter(([id])=>!id.startsWith('gift-'))));
    if(b.days===100&&!document.body.classList.contains('is-booting')&&!localStorage.getItem('100.'+me)){
      localStorage.setItem('100.'+me,'1');unbox('hundred');
    }
  }
  function status(){if(!me||!navigator.onLine||busy)return;last=Date.now();run(async()=>apply(await request('status')))}
  function unbox(k){
    const d=document.createElement('dialog');d.className='n-dialog n-gift';
    d.innerHTML='<div class="n-package">'+icon(k)+'</div><h2>'+name(k)+'</h2>'+button('equip',T('Зүүх','Wear'))+button('close',T('Хаах','Close'));
    d.onclick=e=>{if(e.target.dataset.gift==='equip')set('gift',k);if(e.target.closest('button'))d.close()};
    d.onclose=()=>d.remove();document.body.append(d);d.showModal();
  }
  function draw(){
    if(page!=='island'||!s)return;
    const peers=TemuulWorld.peers();
    const friendName=id=>api.esc(peers.find(x=>x.id===id)?.name||T('Найз','Friend'));
    if(!peers.some(f=>f.id===chosen))chosen=peers[0]?.id||'';
    const prizes=[...new Set(Object.values(book?.prizes||{}).map(r=>r.item))];
    const history=[...Object.values(book?.sent||{}).map(g=>({...g,out:true})),...Object.values(book?.gifts||{})].sort((a,b)=>b.at-a.at);
    root().innerHTML='<div class="n-box"><h3>'+T('Баяр ба бэлэг','Events & gifts')+'</h3>'+
      localEvents.map(k=>'<p>'+icon(k)+name(k)+'</p>').join('')+
      (!me?'<p>'+T('Бэлэг илгээж, шагнал авахын тулд нэвтэрнэ үү.','Sign in for gifts and rewards.')+'</p>':
       '<p>'+T('Идэвхтэй өдөр','Active days')+' · '+(book?.days??'–')+' / 100 '+button('refresh',T('Шалгах','Refresh'))+'</p>'+
       (busy?'<p role="status">'+T('Шалгаж байна…','Checking…')+'</p>':'')+
       (error||!navigator.onLine?'<p role="alert">'+T('Серверт холбогдсонгүй. Дахин шалгана уу.','Connection unavailable. Please retry.')+'</p>':'')+
       (book?'<div>'+prizes.map(k=>button('wear:'+k,name(k))).join('')+(p.gift?button('wear:',T('Тайлах','Remove')):'')+'</div>'+
        '<p>'+T('Зөвхөн арлын харагдацыг найзууддаа хуваалцана.','Only the island appearance is shared with friends.')+'</p>'+
        button('share',book.shared?T('Харагдац шинэчлэх','Update view'):T('Арлаа хуваалцах','Share island'))+(book.shared?button('revoke',T('Хуваалцахаа болих','Stop sharing')):'')+
        (chosen?'<p><select aria-label="Friend" id="n-friend">'+peers.map(f=>'<option value="'+api.esc(f.id)+'" '+(chosen===f.id?'selected':'')+'>'+friendName(f.id)+'</option>').join('')+'</select>'+button('visit',T('Зочлох','Visit'))+'</p><small>'+T('Найз бүрд өдөрт нэг үнэгүй бэлэг.','One free gift per friend per day.')+'</small><div>'+['rose','moon','leaf'].map(k=>button('send:'+k,name(k)+' ↗')).join('')+'</div>':button('friends',T('Найз нэмэх','Add friends')))+
        '<details><summary>'+T('Бэлгийн түүх','Gift history')+' · '+history.length+'</summary>'+history.map(g=>'<p>'+new Date(g.at).toLocaleDateString()+' '+friendName(g.friend)+(g.out?' ← ':' → ')+name(g.item)+(g.out&&!g.delivered?' …':'')+'</p>').join('')+'</details>'+
        history.filter(g=>!g.out&&!g.opened).map(g=>button('open:'+g.id,friendName(g.friend)+' · '+T('Бэлэг задлах','Open gift'))).join(''):''))+'</div>';
    root().querySelectorAll('button').forEach(b=>b.disabled=busy);
    const select=document.getElementById('n-friend');if(select)select.onchange=()=>chosen=select.value;
  }
  function onclick(e){
    const code=e.target.closest('button')?.dataset.gift;if(!code||busy)return;
    const [k,id]=code.split(':'),friend=chosen;
    if(k==='friends')return api.switchPage('connections');
    if(k==='wear')return set('gift',id);
    if(k==='refresh')return status();
    if(k==='send'&&!confirm(name(id)+' → '+TemuulWorld.peers().find(f=>f.id===friend)?.name+'?'))return;
    run(async()=>{
      if(k==='share'||k==='revoke'){apply(await request('share',{scene:k==='share'?cal.landscape(p):null}));api.toast(k==='share'?T('Харагдац хуваалцлаа','Island shared'):T('Хуваалцахаа болилоо','Sharing stopped'))}
      if(k==='visit'){
        const {scene}=await request('visit',{friend});
        if(!scene)return api.toast(T('Найз тань арлаа хуваалцаагүй байна.','This island is private.'));
        document.dispatchEvent(new CustomEvent('nova:visit',{detail:scene}));
      }
      if(k==='send'){
        const {gift}=await request('send',{friend,item:id});
        const flying=document.createElement('span');flying.className='n-delivery';flying.innerHTML=icon(gift.item);document.body.append(flying);setTimeout(()=>flying.remove(),1400);api.toast(T('Өнөөдрийн бэлэг · ','Today’s gift · ')+name(gift.item));apply(await request('status'));
      }
      if(k==='open'){
        const b=await request('open',{id});apply(b);
        if(b.gifts[id]?.opened)unbox(b.gifts[id].item);
      }
    });
  }
  function reset(){
    ++generation;me='';s=null;book=null;busy=false;error=false;chosen='';last=0;eventKey='';localEvents=[];
    root().replaceChildren();document.querySelector('.n-gift')?.close();document.querySelector('.n-party')?.remove();document.querySelector('#n-celebrate')?.remove();delete document.body.dataset.event;
  }
  function update(snapshot,options,active){
    if(!cal)return;
    const uid=snapshot.user?.uid||'';
    if(me!==uid)reset();
    s=snapshot;p=options;me=uid;page=active;
    const current=cal.calendar(Date.now(),Intl.DateTimeFormat().resolvedOptions().timeZone,s.profile.birthday);
    if(localDay!==current.date)last=0;
    localDay=current.date;localEvents=current.feasts;
    celebrate();costume();requestAnimationFrame(costume);
    if(me&&book?.days===100&&!document.body.classList.contains('is-booting')&&!localStorage.getItem('100.'+me)){localStorage.setItem('100.'+me,'1');unbox('hundred')}
    if(Date.now()-last>(active==='island'?60000:3600000))status();
    draw();
  }
  function init(context,setter){
    api=context;set=setter;root().onclick=onclick;
    import('/calendar.js?v=4.0.0').then(mod=>{cal=mod;TemuulNova.queue()}).catch(()=>{root().textContent=T('Хуанли ачаалсангүй','Calendar unavailable')});
    setInterval(()=>{
      const out=document.getElementById('n-count');
      if(out&&localDay.endsWith('12-31')&&!document.hidden){
        const d=new Date();out.textContent=' · '+[23-d.getHours(),59-d.getMinutes(),59-d.getSeconds()].map(n=>String(n).padStart(2,'0')).join(':');
      }
    },1000);
  }
  return {init,update,reset};
})();
