globalThis.TemuulNova=(()=>{
  'use strict';
  const $=s=>document.querySelector(s),by=id=>document.getElementById(id),C=TemuulNovaCore;
  const labels={island:['Миний арал','My island'],progress:['Өдрийн ахиц','Progress'],action:['Дараагийн алхам','Next action'],tasks:['Хийх ажлууд','Tasks'],classes:['Хичээл','Classes'],pet:['Хамтрагч','Companion'],focus:['Төвлөрөх','Focus'],streak:['Тууштай байдал','Streak'],goals:['Зорилго','Goals'],money:['Хуримтлал','Savings'],journal:['Тэмдэглэл','Journal'],weather:['Улаанбаатар','Ulaanbaatar'],motivation:['Өдрийн үг','Daily inspiration']};
  const T=(mn,en)=>ctx.tr(mn,en),title=k=>T(...labels[k]);
  const go={classes:'study',focus:'focus',streak:'habits',goals:'goals',money:'money',journal:'journal',motivation:'ai',pet:'pet',island:'island'};
  let ctx,scope='',data={},dirty=false,unsub,timer,retry,editing=false,drag,active,view,revision=0,sceneGen=0;
  const widgets={},key=()=> 'temuul.v4.'+scope;
  const val=(k,alt)=>data[k]?.v??alt;
  const order=()=>val('order',C.widgets);
  const stamp=()=>Math.max(Date.now(),...Object.values(data).map(r=>r.t+1));
  const persist=()=>{try{localStorage.setItem(key(),JSON.stringify({data,dirty}))}catch{ctx.toast(T('Хадгалах зай хүрэхгүй байна','Insufficient local storage'))}};
  function setMany(values){
    if(!scope)return;
    const t=stamp(),id=ctx.uid('v4'),patch={};
    for(const [k,v] of Object.entries(values))if(JSON.stringify(val(k))!==JSON.stringify(v))patch[k]={v,t,id};
    if(!Object.keys(patch).length)return;
    data=C.merge(data,patch);dirty=scope!=='device';persist();sync();
  }
  function change(k,v){setMany({[k]:v});refresh()}
  function sync(){
    clearTimeout(retry);
    const {user,fb}=ctx.snapshot();
    if(!dirty||!navigator.onLine||user?.uid!==scope||!fb)return;
    const v=revision;
    retry=setTimeout(async()=>{
      const ref=fb.doc(fb.db,'users',user.uid,'data','newWorld');
      const sent=data;
      try{
        const merged=await fb.runTransaction(fb.db,async tx=>{
          const current=await tx.get(ref),next=C.merge(current.data()?.fields,sent);
          tx.set(ref,{version:1,fields:next});return next;
        });
        if(v!==revision)return;
        dirty=JSON.stringify(C.merge(merged,data))!==JSON.stringify(merged);
        data=C.merge(data,merged);persist();if(dirty)sync();
      }catch{if(v===revision)retry=setTimeout(sync,15000)}
    },700);
  }
  function bind(s){
    const id=!s.session.active?'':s.session.mode==='device'?'device':s.session.firebaseUid;
    if(id!==scope){
      ++revision;clearTimeout(retry);unsub?.();unsub=null;scope=id;dirty=false;data={};editing=false;stopScene();
      globalThis.Festival?.reset();by('studyDraft')?.close();
      if(!id)return;
      try{const local=JSON.parse(localStorage.getItem(key()));data=C.merge(local?.data);dirty=!!local?.dirty}catch{}
    }
    if(!unsub&&s.fb&&s.user?.uid===scope&&scope){
      const gen=revision;
      unsub=s.fb.onSnapshot(s.fb.doc(s.fb.db,'users',scope,'data','newWorld'),snap=>{
        if(gen!==revision)return;
        const next=C.merge(data,snap.data()?.fields);
        if(JSON.stringify(data)!==JSON.stringify(next)){data=next;persist();refresh()}
      },()=>{if(gen===revision){unsub=null;setTimeout(queue,30000)}});
      sync();
    }
  }
  function queue(){if(ctx){clearTimeout(timer);timer=setTimeout(refresh,45)}}
  function stopScene(){sceneGen++;view?.dispose();view=null;by('islandMount')?.replaceChildren()}
  function page(name){
    if(!ctx)return;
    if(active!==name){stopScene();active=name}
    document.body.classList.toggle('tools-open',name==='tools');
    queue();
  }
  const defaults=k=>C.widgets.indexOf(k)>4;
  function arrange(){
    const board=by('n-board'),prev=new Map(Object.values(widgets).map(w=>[w,w.getBoundingClientRect()]));
    board.classList.toggle('editing',editing);
    let index=0;
    for(const k of order()){
      const el=widgets[k],hidden=val(k+'Hide',defaults(k));
      if(board.children[index++]!==el)board.insertBefore(el,board.children[index-1]||null);
      el.hidden=hidden&&!editing;el.classList.toggle('n-muted',hidden);
      el.dataset.size=val(k+'Size',['island','tasks','action'].includes(k)?'l':'m');
      const head=el.firstElementChild;head.hidden=!editing;el.lastElementChild.inert=editing;
      if(editing){
        head.innerHTML='<b>'+title(k)+'</b>'+['↑','↓','S','M','L',hidden?'+':'−'].map((label,i)=>'<button title="'+[T('Дээш','Up'),T('Доош','Down'),'Small','Medium','Large',hidden?T('Нэмэх','Show'):T('Нуух','Hide')][i]+'" data-edit="'+i+'" '+(el.dataset.size===label.toLowerCase()?'aria-pressed="true"':'')+'>'+label+'</button>').join('');
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&el.animate){
          const a=prev.get(el),b=el.getBoundingClientRect();
          if(a.width&&a.top!==b.top)el.animate([{transform:'translateY('+(a.top-b.top)+'px)'},{transform:'none'}],{duration:230});
        }
      }
    }
    by('n-edit').textContent=editing?T('Дуусгах','Done'):T('Засах','Edit');
    by('n-reset').hidden=!editing;
  }
  function move(k,to){
    const list=order().slice(),i=list.indexOf(k);
    if(to<0||to>=list.length||i===to)return;
    list.splice(i,1);list.splice(to,0,k);change('order',list);
  }
  function board(){
    const page=by('page-today'),grid=document.createElement('div');grid.id='n-board';
    $('.today-welcome').insertAdjacentHTML('afterend','<div class="n-row n-controls"><span id="n-status"></span><button id="n-reset" hidden></button><button id="n-edit"></button></div>');
    by('n-edit').onclick=()=>{editing=!editing;refresh()};
    by('n-reset').onclick=()=>{
      const values={order:C.widgets};for(const k of C.widgets){values[k+'Hide']=defaults(k);values[k+'Size']=['island','tasks','action'].includes(k)?'l':'m'}
      setMany(values);refresh();
    };
    by('n-edit').parentNode.after(grid);
    const old={progress:$('.today-progress'),tasks:$('.today-agenda'),pet:$('.pet-brief'),action:$('.daily-flow')};
    for(const k of C.widgets){
      const el=widgets[k]=document.createElement('div');el.dataset.widget=k;el.innerHTML='<div class="n-handle" hidden></div>';
      if(old[k])el.append(old[k]);else{
        const child=document.createElement(go[k]?'button':'div');
        child.className='n-tile';
        if(go[k])child.onclick=()=>ctx.switchPage(go[k]);
        if(k==='island')child.innerHTML='<div id="n-sky"></div><span id="n-island-pet"></span><div id="n-island-copy"></div>';
        el.append(child);
      }
      grid.append(el);
    }
    page.append($('.quick-launch'));
    page.insertBefore(by('eveningReview'),$('.quick-launch'));
    let hold,ignore=0,target;
    grid.addEventListener('contextmenu',e=>{if(editing||hold)e.preventDefault()});
    grid.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      const el=e.target.closest('[data-widget]');if(!el)return;
      if(editing){
        if(e.target.closest('button'))return;
        grid.setPointerCapture(e.pointerId);drag=el;el.classList.add('dragging');return;
      }
      if(e.target.closest('input,textarea,select,a'))return;
      hold={x:e.clientX,y:e.clientY,t:setTimeout(()=>{editing=true;ignore=Date.now()+600;refresh()},520)};
    });
    grid.addEventListener('pointermove',e=>{
      if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9){clearTimeout(hold.t);hold=null}
      if(!drag)return;
      if(e.clientY<80||e.clientY>innerHeight-95)scrollBy({top:e.clientY<80?-18:18,behavior:'instant'});
      const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-widget]');
      if(target!==hit){target?.classList.remove('n-target');target=hit;if(target!==drag)target?.classList.add('n-target')}
    });
    const end=e=>{
      clearTimeout(hold?.t);hold=null;
      const item=drag?.dataset.widget,over=target?.dataset.widget;
      drag?.classList.remove('dragging');target?.classList.remove('n-target');
      drag=target=null;
      if(item&&over&&e.type==='pointerup')move(item,order().indexOf(over));
    };
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])grid.addEventListener(ev,end);
    grid.addEventListener('click',e=>{
      if(Date.now()<ignore){e.stopPropagation();e.preventDefault();return}
      const button=e.target.closest('[data-edit]');if(!button||!editing)return;
      const k=button.closest('[data-widget]').dataset.widget,i=+button.dataset.edit;
      if(i<2)move(k,order().indexOf(k)+(i?1:-1));
      else if(i<5)change(k+'Size','sml'[i-2]);
      else change(k+'Hide',!val(k+'Hide',defaults(k)));
      widgets[k].querySelectorAll('button')[i]?.focus({preventScroll:true});
    },true);
  }
  function clock(){
    if(!ctx||!widgets.focus)return;
    const sec=ctx.snapshot().remaining();
    const part=widgets.focus.querySelector('strong');if(part)part.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  }
  let weather='',weatherAt=0;
  async function loadWeather(){
    if(Date.now()-weatherAt<900000||!navigator.onLine)return;
    weatherAt=Date.now();
    try{
      const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=47.92&longitude=106.92&current=temperature_2m',{signal:AbortSignal.timeout(6500)});
      const t=(await r.json()).current.temperature_2m;
      if(Number.isFinite(t)){weather=Math.round(t)+'°C';queue()}
    }catch{weatherAt=Date.now()-840000}
  }
  function paint(s,p){
    const {state,pet}=s,esc=ctx.esc;
    const next=s.classes.find(x=>x.end>new Date().toTimeString().slice(0,5));
    const m=state.money,goals=state.goals.filter(x=>!x.completed);
    const phrases=[T('Багаас эхэл. Өнөөдөр нэг алхам.','Start small. Take one step.'),T('Өөрийн хэмнэлээр урагшил.','Move at your own pace.'),T('Том зорилго жижиг алхмаас эхэлнэ.','Big goals start small.')];
    const values={classes:next?next.start+' · '+next.subject:T('Дараагийн хичээл алга','No more classes today'),streak:s.streak+T(' өдөр',' days'),goals:goals[0]?.title||T('Зорилго нэмэх','Set a goal'),focus:'',money:m.savingsGoal?Math.floor(100*m.savedAmount/m.savingsGoal)+'%':T('Зорилго нэмэх','Set a target'),journal:state.journal[ctx.today()]?T('Үргэлжлүүлэх','Continue'):T('Бодлоо бичье','Write a thought'),motivation:phrases[new Date().getDate()%3],weather:weather||T('Мэдээлэл алга','Unavailable')};
    for(const [k,v] of Object.entries(values))widgets[k].lastElementChild.innerHTML='<small>'+title(k)+'</small><strong>'+esc(String(v))+'</strong>'+(k==='weather'?'<small>Open-Meteo</small>':'');
    if(!widgets.weather.hidden&&!editing&&active==='today')loadWeather();
    clock();
    const wallet=TemuulGrowth.wallet(pet.economy);
    by('n-island-copy').innerHTML='<small>'+title('island')+' ↗</small><strong>'+esc(pet.name)+'</strong><span>Lv. '+s.level+'　·　'+wallet.coins+' '+T('зоос','coins')+'</span>';
    by('n-island-pet').innerHTML=petSvg(pet);
    const scene=mini(p);
    if(by('n-sky').dataset.scene!==scene){by('n-sky').innerHTML=scene;by('n-sky').dataset.scene=scene}
    by('n-status').textContent=editing?T('Чирж байрлуулна уу','Drag to arrange'):T('Өнөөдөр','Today');
    by('n-reset').textContent=T('Сэргээх','Reset');
  }
  const petSvg=pet=>'<svg class="n-pet" aria-hidden="true" viewBox="0 0 200 205">'+ctx.artwork(pet)+'</svg>';
  function mini(p){
    const night=new Date().getHours()<6||new Date().getHours()>=19;
    const winter=p.theme==='winter'||p.theme==='auto'&&[11,0,1].includes(new Date().getMonth());
    const pine=(x,y,z)=>'<g transform="translate('+x+' '+y+') scale('+z+')"><path fill="#634340" d="M-3 0v-20h6V0"/><path fill="#155e61" d="M-20-9 0-65 20-9Z"/><path fill="'+(winter?'#e0f1ff':'#63c8a5')+'" d="M-17-22 0-69 15-28 1-34Z"/><path fill="#99e8d4" d="M-8-47 0-69 0-51Z"/></g>';
    return `<svg viewBox="0 0 350 210" aria-hidden="true"><circle cx="237" cy="73" r="46" fill="${night?'#fff9d6':'#ffe4a5'}"/><path d="M12 132 102 53 124 77 163 17 260 114 292 72 349 140Z" fill="#a197cd"/><path d="M134 61 163 17 207 61 177 49 164 58 160 42Z" fill="#fcfaff"/><path d="M163 17 189 102 260 114Z" fill="#362f7d" opacity=".33"/>
    <path fill="#4b4379" d="M33 124 84 171 175 208 265 176 320 124Z"/><path fill="#7161a0" d="M33 124 172 153 108 176Z"/><path fill="#35325f" d="M190 200 232 148 256 172Z"/>
    <path fill="${winter?'#b9d8ec':'#4eaa91'}" d="m30 123 62-34 154-4 76 36-55 37-125 10-92-24Z"/>
    <path fill="${winter?'#f1fcff':'#9bd897'}" d="m30 123 62-34 154-4 76 36-78 29-107 4Z"/>
    <path fill="#68b6ed" d="M160 95q98 11 36 31l-15 11 40 17-19 41-12-32-49-24 45-26Z"/>
    <path fill="#d1efff" d="m192 158 16-2-11 31Z"/>
    ${pine(87,125,.93)}${pine(122,106,.7)}${Array.from({length:Math.min(p.trees,6)},(_,i)=>pine(52+i*35,132+(i%2)*12,.42)).join('')}
    <g transform="translate(212 65) scale(${.8+p.house*.06})"><path fill="#fff4cf" d="M0 70V32L28 0l28 32v38Z"/><path fill="#d8a58e" d="M56 70V32L90 29V60Z"/><path fill="#7965c6" d="M-9 37 26-5 66-9 101 32 54 39 26 7 0 40Z"/><path fill="#52438a" d="M26-5 54 39 101 32 66-9Z"/><path fill="#864f50" d="M18 70V42h17v28Z"/><path fill="#ffdf74" d="M65 41h12v14H65z"/></g>${pine(280,146,.95)}${pine(303,128,.59)}</svg>`;
  }
  function companion(s,p){
    const holder=by('companion'),pet=s.verified&&s.session.active?s.pet:{shape:'bunny',name:'',xp:0,color:'#947aed'};
    if(holder&&!holder.closest('.is-started')){
      const art=petSvg(pet);
      if(holder.dataset.art!==art){
        holder.dataset.art=art;
        holder.innerHTML=`<svg viewBox="0 0 240 270" class="astronaut">
          <defs><linearGradient id="suit" x2=".7" y2="1"><stop stop-color="#fff"/><stop offset=".6" stop-color="#d4d9ff"/><stop offset="1" stop-color="#7863ba"/></linearGradient><radialGradient id="helmet"><stop stop-color="#655594"/><stop offset=".88" stop-color="#242256"/><stop offset="1" stop-color="#768dee"/></radialGradient></defs>
          <g stroke="#363562" stroke-width="4" fill="url(#suit)"><rect x="60" y="110" width="120" height="110" rx="29"/><rect x="64" y="190" width="44" height="64" rx="18" transform="rotate(12 86 190)"/><rect x="132" y="190" width="44" height="64" rx="18" transform="rotate(-15 154 190)"/>
          <rect x="40" y="144" width="39" height="76" rx="18" transform="rotate(23 60 160)"/><g class="wave"><rect x="170" y="104" width="40" height="79" rx="18"/><path d="M173 138h34" stroke="#8b79ff" stroke-width="9"/><circle cx="171" cy="120" r="10"/></g>
          <rect x="70" y="130" width="100" height="90" rx="29"/><rect x="94" y="171" width="52" height="29" rx="8" fill="#514b93"/><path d="M103 184h15" stroke="#9efffc"/><circle cx="133" cy="185" r="5" fill="#ffcc78" stroke="none"/>
          <circle cx="120" cy="84" r="80"/><rect x="28" y="63" width="22" height="45" rx="10"/><rect x="190" y="63" width="22" height="45" rx="10"/><circle cx="120" cy="84" r="69" fill="url(#helmet)"/></g>
          <svg x="58" y="24" width="124" height="124" viewBox="0 0 200 205">${ctx.artwork(pet)}</svg>
          <path d="M68 54Q80 29 115 27" fill="none" stroke="#fff" stroke-width="8" opacity=".56" stroke-linecap="round"/>
        </svg><b>${ctx.esc(pet.name)}</b>`;
        const rocket=by('launchRocketButton');if(rocket)rocket.innerHTML=rocket.innerHTML.replace(/<span[\s\S]*$/,'')+'<span>'+art+'</span>';
      }
      $('.horizon').innerHTML=mini(s.verified&&s.session.active?p:{trees:0,house:0,theme:'auto'});
    }
    if(!s.session.active||!s.verified){document.querySelectorAll('.n-portrait').forEach(el=>el.remove());return;}
    for(const id of ['profileHeaderName','aiPageTitle']){
      const target=by(id);
      if(!target?.parentElement)continue;
      const badge=target.parentElement.querySelector('.n-portrait')||document.createElement('span');
      badge.className='n-portrait';if(!badge.isConnected)target.before(badge);
      badge.innerHTML=petSvg(s.pet);
    }
  }
  function refresh(){
    const s=ctx.snapshot();bind(s);
    if(s.verified&&scope){
      const earned=C.progress(s);
      for(const k in earned)earned[k]=Math.min(10000,Math.max(earned[k],val(k,0)));
      setMany(earned);
    }
    const p=Object.fromEntries(Object.keys(data).map(k=>[k,val(k)]));p.theme??='auto';p.trees??=0;p.house??=0;
    companion(s,p);
    if(!drag)arrange();
    paint(s,p);
    ['Today','Planner','Island','Chat','More'].forEach((en,i)=>{document.querySelectorAll('.nav button span')[i].textContent=T(['Өнөөдөр','Planner','Арал','Чат','Бусад'][i],en)});
    by('launchStart')?.querySelector('span')?.replaceChildren(T('Эхэлцгээе','Let’s begin'));
    by('launchRocketButton')?.setAttribute('aria-label',T('Хөөргөх','Launch'));
    by('importTable').textContent=T('Хуваарийн зураг оруулах','Import timetable photo');
    by('islandTitle').textContent=title('island');
    if(s.session.active&&s.verified)globalThis.Festival?.update(s,p,active);
    if(active!=='island'||!scope)return;
    if(!s.verified){by('islandMount').textContent=T('Бүртгэлийг шалгаж байна…','Checking account…');return}
    const params={p,pet:s.pet,change,mini,petSvg,ctx};
    if(view){view.update(params);return}
    const gen=++sceneGen;
    import('/island.js?v=4.0.0').then(({mount})=>{
      if(gen===sceneGen)view=mount(by('islandMount'),params);
    }).catch(()=>{if(gen===sceneGen)by('islandMount').innerHTML='<div class="n-fallback">'+mini(p)+'</div>'});
  }
  function cheer(){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    document.querySelectorAll('.n-pet,#petStage .pet-svg').forEach(el=>el.animate?.([{translate:'0'},{translate:'0 -15px',rotate:'-9deg'},{translate:'0'}],{duration:540}));
  }
  function init(api){
    ctx=api;
    board();globalThis.Festival?.init(api,change);globalThis.StudyImport?.init(api);
    const galaxy=$('.galaxy');
    galaxy.innerHTML=Array.from({length:144},(_,i)=>'<i style="left:'+((i*2371)%997)/10+'%;top:'+((i*571)%991)/10+'%;--t:-'+i%13*.4+'s;--d:'+(i%13===0?3:i%4===0?2:1)+'px"></i>').join('');
    for(let i=0;i<16;i++){
      const smoke=document.createElement('i');smoke.className='n-smoke';
      smoke.style.cssText='--dx:'+(i%2?-1:1)*(20+7*i)+'px;--dy:'+(i*29%95)+'px;--delay:'+i*18+'ms';
      $('.launch-scene').append(smoke);
    }
    document.addEventListener('temuul:language',()=>{stopScene();queue()});
    window.addEventListener('online',()=>{sync();queue()});
    window.addEventListener('storage',e=>{if(e.key===key()){try{const d=JSON.parse(e.newValue);data=C.merge(data,d?.data);dirty||=!!d?.dirty;sync();queue()}catch{}}});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)queue()});
    setInterval(()=>{if(!document.hidden)queue()},60000);
    refresh();
  }
  return {init,page,queue,clock,cheer};
})();
