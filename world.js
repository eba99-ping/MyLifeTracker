globalThis.TemuulWorld=(()=>{
  'use strict';
  const C=WorldCore,$=s=>document.querySelector(s),tr=(mn,en)=>TemuulLocale.language==='en'?en:mn;
  const labels={map:['Аялал','Journey'],social:['Найзууд','Friends'],home:['Өрөө','Home'],season:['Улирал','Season'],arena:['Тэмцээн','Arena'],me:['Профайл','Profile'],inbox:['Мэдэгдэл','Inbox']};
  const icons=['✧','◎','⌂','♕','⚔','◉','✉'];
  const places=['Гараа','Хонгор тал','Нарсан ой','Болор нуур','Манант даваа','Цэнхэр хөндий','Салхит толгод','Солонгон гүүр','Сарны арал','Оддын хот','Гэрэлт цамхаг','Үүлэн өргөө','Тэнгэрийн хаалга','Алтан оргил','Туяат хязгаар','Сүүн зам'];
  const palettes=['#9678ff','#ee785f','#36b68c','#ea71c5','#4daae8','#e6aa37'];
  const clothes=['🧣','🎀','🦺','🧥','👑'];
  const esc=x=>ctx.esc(String(x??'')), by=id=>document.getElementById(id);
  const btn=(key,text,arg='',cls='')=>`<button type="button" class="w-btn ${cls}" data-w="${key}" data-val="${esc(arg)}">${text}</button>`;
  const box=(heading,body,cl='')=>`<article class="w-box ${cl}"><h3>${heading}</h3>${body}</article>`;
  const bar=(value,max)=>`<progress value="${Math.min(value,max)}" max="${max}"></progress>`;
  const fmt=ms=>new Date(ms).toLocaleString(TemuulLocale.language==='en'?'en-GB':'mn-MN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('temuul.world.'+scope+'.'+key))??fallback;}catch{return fallback;}};
  function put(key,item){try{localStorage.setItem('temuul.world.'+scope+'.'+key,JSON.stringify(item));return true;}catch{ctx.toast('Хадгалах зай хүрэлцэхгүй байна');return false;}}
  let ctx,scope,fb,user,pref,notes=[],tab='map',open=false,selected='',busy=false,photo='',draftPhoto='',draftPost='',photoVersion=0;
  const friendsById=new Map(), streams=new Map(), stops=new Map();
  const summary=()=>C.score(ctx.data().pet.economy,ctx.today(),ctx.localDate,ctx.addDays);
  const active=()=>friendsById.get(selected);
  const doc=(id,kind,key)=>fb.doc(fb.db,'connections',id,kind,key);
  const mine=()=>user?.uid;
  const art=(pet,outfit='')=>pet?`<span class="w-animal"><svg viewBox="0 0 200 205">${TemuulPixelPet.artwork(pet)}</svg><i>${clothes.includes(outfit)?outfit:''}</i></span>`:'';
  const levelReward=n=>n%10===0?clothes[n/10-1]:n%5===0?'◉ '+C.frames[Math.floor(n/10)+1]:n%3===0?'🏅 '+n:'🪙 +5';
  const has=id=>!!ctx.data().pet.trophies?.[id];
  const collected=()=>Object.keys(ctx.data().pet.trophies||{}).filter(k=>k.startsWith('season:'));
  function notice(id,title,dest,thread=''){
    if(!ctx||!scope||notes.some(n=>n.id===id))return;
    notes=[{id,title,dest,thread,at:Date.now(),read:false},...notes].slice(0,80);saveNotes();
  }
  function saveNotes(){
    put('inbox',notes);
    const count=notes.filter(n=>!n.read).length,b=$('#worldBell b');
    b.hidden=!count;b.textContent=count>9?'9+':count;
    by('worldBell').setAttribute('aria-label',tr('Мэдэгдэл','Notifications')+' '+count);
    if(open&&tab==='inbox')render();
  }
  function latest(id,key,data){
    if(key&&data.sender!==mine()&&data.createdAt?.toMillis()>Date.now()-86400000)notice('msg-'+key,'Шинэ зурвас','connections',id);
  }
  function earned(key,amount){
    if(!ctx)return;
    notice('xp-'+key,'✧ +'+amount+' XP','season');
    const s=summary();
    if(key.startsWith('task:')&&C.levels.includes(s.steps))notice('step-'+s.steps,'Нээгдлээ · '+places[C.levels.indexOf(s.steps)],'map');
    scheduleCard();
  }
  function sky(){
    return `<svg class="w-sky" viewBox="0 0 760 270" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><linearGradient id="w-dusk" x2="0" y2="1"><stop stop-color="#29245e"/><stop offset=".64" stop-color="#865fc5"/><stop offset="1" stop-color="#ffcb99"/></linearGradient>
      <radialGradient id="w-sun"><stop offset=".4" stop-color="#fff8c9"/><stop offset=".42" stop-color="#ffe6b2" stop-opacity=".45"/><stop offset="1" stop-color="#ffeaa8" stop-opacity="0"/></radialGradient></defs>
      <rect width="760" height="270" fill="url(#w-dusk)"/><circle cx="575" cy="112" r="103" fill="url(#w-sun)"/>
      ${Array.from({length:49},(_,i)=>`<circle cx="${(i*139)%750}" cy="${(i*63)%125}" r="${i%4===0?1.8:.9}" fill="#fff" opacity=".7"/>`).join('')}
      <path fill="#6a5ba5" d="M0 163 140 86 300 180 413 116 479 165 536 135 611 165 722 96 760 115V270H0"/>
      <path fill="#ffdaba" d="m387 131 26-15 28 21-29-9-7 7-5-7zm295-10 40-25 38 19-35-6-11 8-3-7z"/>
      <path fill="#3f397a" d="M0 139 182 180 316 127 435 197 505 163 579 200 675 149 760 179V270H0"/>
      <path fill="#262351" d="M0 168Q194 151 353 220T760 192V270H0"/>
      <path fill="#c49af6" d="M504 270Q677 240 550 223T568 191Q473 211 559 220T413 270"/>
      ${[0,1,2,3,4,5,6,7,8].map((n)=>`<path fill="#222046" transform="translate(${n<5?300+n*27:525+n*28} ${n<5?220+n*6:266-n*6}) scale(${.8+(n%3)*.32})" d="M-3 5v-20h-15l10-16h-6l10-17h-5l9-21 10 21H5l10 17H9l11 16H3V5"/>`).join('')}</svg>`;
  }
  function journey(){
    const s=summary(),idx=C.levels.filter(x=>x<=s.steps).length-1,next=C.levels[idx+1],p=ctx.data();
    const pending=p.tasks.filter(t=>!t.doneDates?.[ctx.today()]).sort((a,b)=>Number(b.priority==='high')-Number(a.priority==='high')||(a.time||'99').localeCompare(b.time||'99')).slice(0,3);
    return `<div class="w-hero">${sky()}<div><small>LIFE MAP　/　${idx+1} · 16</small><h2>${places[idx]}</h2>
      <p>${s.steps} ажил дуусгасан · ${next?places[idx+1]+' хүртэл '+(next-s.steps):'Бүх газар нээгдлээ'}</p>${bar(s.steps-C.levels[idx],(next||s.steps+1)-C.levels[idx])}
      ${btn('go',tr('Өнөөдрийн ажил','Today')+' →','today','bright')}</div>${art(p.pet,pref.outfit)}</div>
      <div class="w-columns"><div>${box(tr('Миний зам','My path'),`<div class="w-path">${C.levels.map((n,i)=>`<div class="${i===idx?'here':i<idx?'past':''}"><b>${i<idx?'✓':i+1}</b><span>${places[i]}</span><small>${n} ✓</small></div>`).join('')}</div>`)}</div>
      <div>${box(tr('Өнөөдрийн төлөвлөгөө','Daily plan'),pending.map(t=>`<p>${esc(t.time||'✧')}　${esc(t.title)}</p>`).join('')||'<p>Дараагийн жижиг алхмаа сонгоорой.</p>', 'plan').replace('</article>',btn('coach','AI · Дэлгэрэнгүй төлөвлөгөө ↗')+'</article>')}
      ${box('Season Pass · '+s.month,`<p>Lv. ${s.level} / 50　·　${s.points} XP</p>${bar(s.level,50)}${btn('tab','Шагнал үзэх →','season','primary')}`)}
      ${box('Pet World',`<p>${esc(p.pet.name)}　·　Lv. ${p.level.level}</p>${btn('tab','Өрөөнд орох','home')} ${btn('tab','Найзууд','social')}`)}</div></div>`;
  }
  function season(){
    const s=summary();
    const task=(title,count,goal,id)=>`<p>${title} · ${Math.min(goal,count)} / ${goal}</p>${bar(count,goal)}${btn('bonus',has(id)?'✓ Авсан':'+5 зоос',id,count>=goal&&!has(id)?'primary':'locked')}`;
    return `<div class="w-columns">${box('Season Pass　·　'+s.month,`<h2>Lv. ${s.level} / 50</h2>${bar(s.points,1000)}<p>${s.points} XP · Ажил, дадал, даалгавар, Focus, зорилго бүр +10 XP. 20 XP тутам нэг шагнал. Сар бүр шинэ улирал эхэлнэ.</p>${task('Өдрийн сорилт',s.daily,3,'day:'+ctx.today())}${task('7 хоногийн сорилт',s.weekly,15,'week:'+s.start)}`)}
      ${box('Шагналын зам',`<p>Хүрээ, хувцсаа Профайл дээрээс сонгоорой.</p><div class="w-prizes">${Array.from({length:50},(_,i)=>{const n=i+1;return btn('claim',`<small>LV ${n}</small>${levelReward(n)}`,n,has('season:'+s.month+':'+n)?'past':n>s.level?'locked':'primary');}).join('')}</div>`)}</div>`;
  }
  function claim(id){
    const s=summary(),pet=ctx.data().pet;pet.economy=TemuulGrowth.economy(pet.economy);
    if(has(id))return;
    const n=Number(id.split(':').at(-1)),tier=id===`season:${s.month}:${n}`&&Number.isInteger(n)&&n>=1&&n<=s.level;
    if(!tier&&!(id==='day:'+ctx.today()&&s.daily>=3||id==='week:'+s.start&&s.weekly>=15))return;
    const gift=tier?levelReward(n):'🪙 +5';
    pet.trophies={...pet.trophies,[id]:{at:Date.now()}};
    if(gift.startsWith('🪙'))pet.economy.earnings['prize:'+id]={at:Date.now()};
    ctx.savePet();notice(id,'Шагнал · '+gift,'me');ctx.toast(gift+' ✓');render();
  }
  function house(data,guest=false){
    const prop=['🧸','🪴','🛋️','💡','🛏️','📚'];
    return `<div class="w-room scene-${['moon','beach','meadow'].includes(data.room)?data.room:'day'}"><span class="w-window">✦</span>
      <div class="w-furniture">${prop.filter((_,i)=>data.props?.includes(i)).map(x=>`<span>${x}</span>`).join('')}</div>
      <div class="w-residents">${art(data.pet,data.outfit)}${guest?art(ctx.data().pet,pref.outfit):art(data.baby)}</div></div>`;
  }
  function home(){
    const p=ctx.data().pet,s=summary(),wallet=TemuulGrowth.wallet(p.economy),card=buildCard();
    return `<div class="w-columns">${box(esc(p.name)+' · Pet World',house({...card,pet:p})+btn('play','Хамт тоглох')+btn('go','Дэлгүүр ↗','pet')+`<p>🪙 ${wallet.coins}　·　Тавилга авах эсвэл нуух</p><div class="w-flex">${TemuulGrowth.shop.filter(i=>i.prop).map(i=>btn('buy',i.prop+' '+(wallet.owned.includes(i.id)?(p.roomLayout?.[i.id]?.enabled?'✓':'＋'):i.price+' 🪙'),i.id)).join('')}</div>`)}
    ${box('Өндөгний цуглуулга',`<p>${s.steps} ажил дуусгасан. Дараагийн өндгөө нээгээд хамтрагчаа сонгоорой.</p>${C.eggs.map(([name,shape,color,cost],i)=>`<div class="w-row">${has('egg:'+i)?art({shape,color,xp:0}):'<b>🥚</b>'}<strong>${name}</strong>${btn('egg',has('egg:'+i)?pref.baby===i?'✓ Сонгосон':'Сонгох':s.steps>=cost?'Хагалах':(cost-s.steps)+' ажил',i,s.steps<cost?'locked':'')}</div>`).join('')}`)}</div>`;
  }
  function buildCard(){
    const {pet,profile,level}=ctx.data(),wallet=TemuulGrowth.wallet(pet.economy),egg=C.eggs[pref.baby];
    return {avatar:typeof profile.avatar==='string'&&profile.avatar.length<=160000?profile.avatar:'',name:(profile.name||user?.displayName||'Тэмүүл').slice(0,48),frame:pref.frame,cover:pref.cover,outfit:pref.outfit,
      pet:pref.pet?{name:pet.name,shape:pet.shape,color:pet.color,xp:pref.stats?pet.xp:0,accessory:pet.accessory}:null,
      baby:pref.pet&&egg?{shape:egg[1],color:egg[2],xp:0}:null,level:pref.stats?level.level:0,
      room:pet.room||'',props:TemuulGrowth.shop.filter(x=>x.prop).flatMap((x,i)=>wallet.owned.includes(x.id)&&pet.roomLayout?.[x.id]?.enabled?[i]:[]),
      steps:pref.stats?summary().steps:-1,medals:pref.stats?collected().length:0};
  }
  const jpeg=s=>typeof s==='string'&&s.length<=220000&&/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(s)?'data:image/jpeg;base64,'+s:'';
  function face(card,own=false){
    const avatar=own?ctx.avatarSrc():/^https:\/\/lh3\.googleusercontent\.com\/[^\s]+$/.test(card.avatar)?card.avatar:jpeg(String(card.avatar||'').replace(/^data:image\/jpeg;base64,/,''));
    const col=palettes[card.frame]||palettes[0],cover=jpeg(card.cover);
    return `<div class="w-cover" style="--accent:${col}">${cover?`<img alt="" src="${cover}">`:sky()}
      <div class="w-frame">${avatar?`<img referrerpolicy="no-referrer" src="${esc(avatar)}" alt="">`:esc(card.name.slice(0,1))}</div></div>
      <h2>${esc(card.name)}</h2>${card.steps>=0?`<p>Lv. ${card.level}　·　✓ ${card.steps} ажил　·　🏅 ${card.medals}</p>`:''}`;
  }
  function profileView(){
    const unlocked=collected().map(k=>levelReward(Number(k.split(':').at(-1))));
    return `<div class="w-columns">${box('Profile 2.0',face(buildCard(),true)+`<div class="w-flex">${btn('edit','Зураг, нэр засах')}<label class="w-btn">Ковер зураг<input id="coverFile" type="file" accept="image/*" hidden></label>${pref.cover?btn('clearCover','×'):''}</div><h4>Хүрээ ба өнгө</h4>${palettes.map((c,i)=>btn('frame',`<i style="background:${c}"></i>${i===pref.frame?'✓':i>0&&!unlocked.includes('◉ '+C.frames[i])?'Lv '+(10*i-5):''}`,i,'swatch')).join('')}
      <h4>Өрөөний хувцас</h4>${[...clothes,'×'].map((x,i)=>btn('wear',x,i,clothes[i]&&!unlocked.includes(x)?'locked':'')).join('')}<p>Түвшний шагналаа Улирал хэсэгт аваарай.</p>`)}
      <div>${box('Харагдах байдал',`<p>Хэрэглэгчийн нэрээр хайхад нэр, нүүр зураг болон зөвшөөрсөн үзүүлэлт харагдана. Ковер, өрөө зөвхөн найзуудад харагдана.</p>${[['pet','Pet харуулах'],['stats','Түвшин ба амжилт харуулах'],['online','Онлайн төлөв харуулах']].map(([k,v])=>`<label class="w-toggle"><input type="checkbox" data-setting="${k}" ${pref[k]?'checked':''}> ${v}</label>`).join('')}<small>Бүртгэлээр нэвтэрсэн үед тохиргоо төхөөрөмжүүдийн хооронд хадгалагдана.</small>`)}
      ${box('Цомын тавиур',`<p>🏆 ${collected().length} шагнал · ${summary().steps} алхам</p><div class="w-flex">${unlocked.filter(x=>!x.includes('🪙')).slice(-20).map(x=>`<span class="w-tag">${x}</span>`).join('')}</div>${btn('tab','Season Pass →','season')}`)}</div></div>`;
  }


  const peerName=f=>f?.card?.name||f?.name||'Найз';
  let prefsReady=false,stopPrefs,cardTimer,postStop,gameError='',postError='',lastCard='',firstLoad=true;
  function scheduleCard(force=false){
    clearTimeout(cardTimer);
    cardTimer=setTimeout(async()=>{
      if(!user||!navigator.onLine||!friendsById.size||!prefsReady||!ctx.synced())return;
      const tag=scope,card=buildCard(),hash=JSON.stringify([card,...friendsById.keys()]);
      if(hash===lastCard&&!force)return;
      try{
        const pending=[...friendsById.keys()];
        while(pending.length&&scope===tag){
          const batch=fb.writeBatch(fb.db);
          for(const id of pending.splice(0,10))batch.set(doc(id,'worldCards',mine()),card);
          await batch.commit();
        }
        if(tag===scope)lastCard=hash;
      }catch{if(tag===scope)ctx.toast('Профайл найзуудад шинэчлэгдсэнгүй. Дахин холбогдоорой.');}
    },550);
  }
  function presence(){
    if(!user||!navigator.onLine)return;
    if(!prefsReady)return;
    const online=pref.online&&!document.hidden;
    if(!pref.online&&!pref.wasOnline)return;
    for(const id of friendsById.keys())fb.setDoc(doc(id,'presence',mine()),{online,at:fb.serverTimestamp()}).catch(()=>{});
    if(pref.wasOnline!==pref.online){pref.wasOnline=pref.online;put('settings',pref);}
  }
  function friends(docs){
    if(!user)return;
    const ids=new Set();
    for(const item of docs){
      const d=item.data(),id=item.id;
      if(d.status==='pending'&&d.members[0]===mine())notice('req-'+id,'Найзын хүсэлт','connections',id);
      if(d.status!=='active')continue;
      ids.add(id);
      if(friendsById.has(id))continue;
      const peer=d.members.find(x=>x!==mine()),f={id,peer,name:d.members[0]===mine()?d.guestName||d.names[1]:d.names[0],games:[]};
      friendsById.set(id,f);
      const listen=(ref,fn)=>fb.onSnapshot(ref,snap=>{
        if(friendsById.get(id)!==f)return;
        fn(snap);
        if(open&&['social','arena'].includes(tab))render();
      },()=>{if(friendsById.get(id)===f){gameError='Холболт тасарлаа. Дахин ачаалаарай.';if(open)render();}});
      const watchers=[
        listen(doc(id,'worldCards',peer),snap=>f.card=snap.data()),
        listen(doc(id,'presence',peer),snap=>f.presence=snap.data()),
        listen(fb.query(fb.collection(fb.db,'connections',id,'matches'),fb.orderBy('createdAt','desc'),fb.limit(30)),snap=>{
          f.games=snap.docs.flatMap(item=>{
            try{return [{...C.replay(item.data()),id:item.id}];}catch{return [];}
          });
          const g=f.games[0];
          if(g?.state==='invite'&&g.guest===mine())notice('invite-'+g.id,'Тоглолтын урилга','arena',id);
          if(g?.state==='done')notice('end-'+g.id,'Тоглолт дууслаа','arena',id);
        })
      ];
      stops.set(id,()=>watchers.forEach(fn=>fn()));
    }
    for(const id of friendsById.keys())if(!ids.has(id)){
      stops.get(id)?.();stops.delete(id);friendsById.delete(id);streams.delete(id);
    }
    const requested=new URL(location.href).searchParams.get('friend');
    if(requested&&ids.has(requested)){
      selectFriend(requested);const url=new URL(location.href);url.searchParams.delete('friend');url.searchParams.delete('world');history.replaceState(null,'',url);
    }else if(!ids.has(selected)){selectFriend([...ids][0]||'');}
    firstLoad=false;scheduleCard();presence();if(open)render();
  }
  function watchPosts(){
    postStop?.();postStop=null;postError='';
    if(!user||!active()||!open||tab!=='social')return;
    const id=selected,scopeAtStart=scope;
    const q=fb.query(fb.collection(fb.db,'connections',id,'posts'),fb.orderBy('createdAt','desc'),fb.limit(40));
    postStop=fb.onSnapshot(q,snap=>{
      if(scope!==scopeAtStart||selected!==id||!active())return;
      const data=snap.docs.map(item=>({...item.data(),id:item.id}));
      streams.set(id,data);
      if(open&&tab==='social')render();
    },()=>{postError='Нийтлэл уншигдсангүй.';render();});
  }
  function record(f){
    let wins=0,streak=0,ended=false,played=0;
    for(const g of f.games){
      if(g.state!=='done')continue;
      played++;
      if(g.x!==g.o&&(g.x>g.o?g.host:g.guest)===mine()){wins++;if(!ended)streak++;}
      else ended=true;
    }
    return {played,wins,streak};
  }
  function list(){
    const fs=[...friendsById.values()].sort((a,b)=>tab==='arena'?record(b).wins-record(a).wins:(b.card?.steps??-1)-(a.card?.steps??-1));
    return box(tab==='arena'?'1 vs 1 · Сүүлийн 30 тоглолт':'Найзуудын ахиц',fs.map((f,i)=>{
      const on=f.presence?.online&&Date.now()-f.presence.at?.toMillis()<180000;
      const r=record(f);
      return btn('select',`<span>${i+1}. ${esc(peerName(f))} ${on?'<em>● Online</em>':''}</span><small>${tab==='arena'?`${r.wins} ялалт · 🔥 ${r.streak}`:f.card?.steps>=0?'✓ '+f.card.steps:'—'}</small>`,f.id,'peer '+(selected===f.id?'selected':''));
    }).join('')+btn('go','＋ Найз нэмэх','connections'));
  }
  function social(){
    const f=active();
    if(!f)return emptyFriends();
    const posts=streams.get(selected),now=Date.now();
    const body=(posts||[]).filter(p=>!p.parent&&(p.kind!=='story'||p.createdAt?.toMillis()>now-86400000)).map(p=>{
      const own=p.by===mine(),replies=posts.filter(r=>r.parent===p.id),likes=replies.filter(r=>r.kind==='react');
      const seen=new Set(),react=likes.filter(r=>!seen.has(r.by)&&seen.add(r.by)).map(r=>esc(r.text)).join(' ');
      const checks=new Set(replies.filter(r=>r.kind==='check').map(r=>r.by));
      return box(`${own?'Би':esc(peerName(f))} · ${p.kind==='story'?'Story · 24h':p.kind==='challenge'?'Сорилт':'Нийтлэл'}`,
        `<small>${p.createdAt?fmt(p.createdAt.toMillis()):'…'}</small><p>${esc(p.text)}</p>${jpeg(p.photo)?`<img class="w-post" src="${jpeg(p.photo)}" alt="Нийтлэлийн зураг">`:''}
        ${p.kind==='challenge'?`<div>${bar(checks.size,2)} ${checks.size}/2　${checks.has(mine())?'✓':btn('check','Би биелүүллээ',p.id)}</div>`:''}
        <div class="w-flex">${['👍','💜','🔥'].map(x=>btn('react',x,p.id+':'+x)).join('')} ${react} ${own?btn('remove','Устгах',p.id):''}</div>
        ${replies.filter(r=>r.kind==='comment').reverse().map(r=>`<p class="w-comment"><b>${r.by===mine()?'Би':esc(peerName(f))}</b>　${esc(r.text)} ${r.by===mine()?btn('remove','×',r.id):''}</p>`).join('')}
        <form data-comment="${esc(p.id)}"><input maxlength="400" required name="text" placeholder="Сэтгэгдэл"><button class="w-btn">Илгээх</button></form>`);
    }).join('');
    return `<div class="w-columns social"><div>${list()}${f.card?box('Найзын өрөө',face(f.card)+(f.card.pet?house(f.card,true)+btn('play','Хамт тоглох'):'')+btn('tab','Тоглолт →','arena')):''}</div>
      <div>${box('Би + '+esc(peerName(f)),`<p>Зөвхөн та хоёр харна. Story 24 цагийн дараа харагдахгүй.</p><textarea maxlength="400" id="postText" placeholder="Өнөөдөр юу бүтээв?">${esc(draftPost)}</textarea>
      ${draftPhoto?`<img class="w-preview" src="${jpeg(draftPhoto)}" alt="">${btn('unphoto','×')}`:''}
      <div class="w-flex"><label class="w-btn">＋ Зураг<input type="file" id="postFile" accept="image/*" hidden></label>${btn('post','Нийтлэх','post','primary')}${btn('post','Story','story')}${btn('post','Сорилт','challenge')}</div>`)}
      ${body||box('✦',postError||(posts?'Хамтдаа хийх эхний сорилтоо бичээрэй.':'Ачаалж байна…'))}</div></div>`;
  }
  function emptyFriends(){
    return box(tr('Хамтдаа тоглоё','Play together'),`<p>${!user?'Google эсвэл имэйлээр нэвтрээд найзуудаа холбоорой.':firstLoad?'Найзуудыг хайж байна…':'Чат хэсэгт найзынхаа username-аар хүсэлт илгээгээрэй.'}</p>${btn('go','Чат нээх →','connections','primary')} ${btn('go','Тоглоомууд','games')}`);
  }
  async function post(kind,text,parent='',pic=''){
    if(!active()||!navigator.onLine)throw Error();
    if(!text&&!pic)return ctx.toast('Зураг эсвэл бичвэр нэмээрэй.');
    const id=selected,account=scope;
    const ref=await fb.addDoc(fb.collection(fb.db,'connections',id,'posts'),{kind,by:mine(),text,photo:pic,parent,createdAt:fb.serverTimestamp()});
    if(account!==scope)return;
    if(id===selected&&!parent){draftPhoto=draftPost='';photoVersion++;if(by('postText'))by('postText').value='';}
    push('post',id,ref.id);
  }
  function arena(){
    const f=active();if(!f)return emptyFriends();
    const last=f.games[0],r=record(f);
    let game='';
    if(!last||['done','cancel','left'].includes(last.state)){
      if(last?.state==='done')game+=`<h2>${last.x===last.o?'Тэнцлээ':(last.x>last.o?last.host:last.guest)===mine()?'🏆 Яллаа':'Найз яллаа'} · ${last.x} – ${last.o}</h2>`;
      game+='<p>Хэвтээ, босоо эсвэл ташуу 3 ижил тэмдэг өрөөрэй. Цомын төлөө түрүүлж 2 хожих буюу 5 үе тоглоно.</p>'+btn('invite','Гурав өрөх',1,'primary')+btn('invite','Гурав өрөхөөс зайлсхий',3)+btn('invite','🏆 Цомын тэмцээн',2);
    }else{
      const g=last;
      game+=`<p>${g.target===2?'🏆 Цом':g.variant==='avoid'?'Гурав өрвөл хожигдоно':'Гурав өрөх'} · X ${g.x} – ${g.o} O　·　Та ${g.host===mine()?'X':'O'}</p>`;
      if(g.state==='invite')game+=g.host===mine()?'<p>Урилга илгээгдлээ…</p>':btn('accept','Урилга авах',g.id,'primary');
      else game+=`<p>${g.state==='round'?'Дараагийн үе · ':''}${g.turn===mine()?'Таны ээлж':'Найзын ээлж'}</p><div class="w-board">${[...(g.state==='round'?'.........':g.board)].map((c,i)=>btn('move',c==='.'?'·':c,g.id+':'+g.moves.length+':'+i,c!=='.'||g.turn!==mine()?'locked':'')).join('')}</div>`;
      if(!g.moves)game+=btn('cancel','Болих',g.id);else game+=btn('leave','Тоглолтыг орхих',g.id);
    }
    return `<div class="w-columns social">${list()}${box(esc(peerName(f))+' · '+r.wins+' ялалт · 🔥 '+r.streak,game+`<p>Найзуудтайгаа хийсэн сүүлийн тоглолтуудын ялалт, дараалсан хожлоор эрэмбэлнэ.</p>`)}</div>`;
  }
  async function match(key,value){
    const f=active(),g=f?.games[0];if(!f||!navigator.onLine)throw Error();
    if(key==='invite'){
      if(g&&!['done','cancel','left'].includes(g.state))return;
      const game={host:mine(),guest:f.peer,moves:'',target:value==='2'?2:1,variant:value==='3'?'avoid':'classic',status:'invite',createdAt:fb.serverTimestamp()};
      const created=await fb.addDoc(fb.collection(fb.db,'connections',f.id,'matches'),game);
      push('invite',f.id,created.id);return;
    }
    const [id,length,pos]=value.split(':');
    if(g?.id!==id)return;
    const uid=mine();
    await fb.runTransaction(fb.db,async tx=>{
      const path=doc(f.id,'matches',id),data=(await tx.get(path)).data();
      if(!data||data.moves!==g.moves||data.status!==g.status)throw Error();
      if(key==='move'){
        if(Number(length)!==g.moves.length||g.turn!==uid||g.state!=='round'&&g.board[pos]!=='.')throw Error();
        C.replay({...data,moves:data.moves+pos});tx.update(path,{moves:data.moves+pos});
      }else tx.update(path,{status:key==='accept'?'active':key==='leave'?'left':'cancel'});
    });
  }
  const subscribed=()=>Boolean(user&&get('sub',false)&&globalThis.Notification?.permission==='granted');
  let pushInfo='',sending=false,lastSync='',scheduleTimer,retryTimer,attempts=0;
  function info(text,flash=false){
    pushInfo=text;
    if(flash)ctx.toast(text);
    if(open&&tab==='inbox')render();
    ctx.refreshPush?.();
  }
  let checkTimer,readingTest=false;
  function testSummary(ios){
    const check=get('lockTest',null);
    if(!check||Date.now()-check.at>86400000)return '';
    const labels={
      scheduled:tr('Хүсэлтийг сервер авлаа. Одоо дэлгэцээ түгжээрэй.','Scheduled. Lock your screen now.'),
      waiting:tr('Илгээлтийн хариу хүлээж байна.','Waiting for the delivery service.'),
      accepted:tr('Хүргэлтийн үйлчилгээ хүлээн авлаа. Дэлгэц дээр гарсан эсэх тодорхойгүй.','Accepted by the push service. Display is unconfirmed.'),
      shown:tr('Төхөөрөмж мэдэгдлийг харуулах хүсэлтийг хүлээн авлаа.','Your device accepted the display request.'),
      failed:tr('Илгээлт амжилтгүй. Мэдэгдлээ унтраагаад дахин асаана уу.','Delivery failed. Turn push off and back on.'),
      unknown:tr('Илгээлтийг баталгаажуулж чадсангүй. Дахин туршаарай.','Delivery unconfirmed. Try again.')
    };
    const state=check.state==='scheduled'&&Date.now()>=check.at?'waiting':check.state;
    return `<section class="w-check" role="status"><strong>${tr('Сүүлийн туршилт','Last test')} · ${esc(new Date(check.at).toLocaleTimeString('en-GB'))}</strong>
      <p>${esc(labels[state]||labels.unknown)}</p>${ios&&['accepted','shown','unknown'].includes(state)?`<small>${tr('Түгжээтэй үед харагдаагүй бол Settings → Notifications → Тэмүүл → Lock Screen-ийг асааж, Focus болон Scheduled Summary-г шалгаарай.','If nothing appeared, turn on Settings → Notifications → Тэмүүл → Lock Screen. Check Focus and Scheduled Summary.')}</small>`:''}</section>`;
  }
  function inspectTest(){
    clearTimeout(checkTimer);
    if(!open||tab!=='inbox'||document.hidden||!subscribed())return;
    const check=get('lockTest',null);
    if(!check||['shown','failed'].includes(check.state)||Date.now()-check.at>86400000)return;
    checkTimer=setTimeout(()=>readTest(check),Math.max(100,check.at-Date.now()+1200));
  }
  async function readTest(check){
    if(readingTest||document.hidden||!open||tab!=='inbox'||!subscribed())return;
    readingTest=true;
    const tag=scope;
    let state=check.state;
    try{
      let receipt;
      try{receipt=await (await caches.match('/.push-test'))?.json();}catch{}
      if(receipt?.at===check.at)state='shown';
      else if(state!=='accepted'){
        const reg=await navigator.serviceWorker.getRegistration();
        const displayed=await reg?.getNotifications?.({tag:'test-'+check.at}).catch(()=>[]);
        if(displayed?.some(item=>item.tag==='test-'+check.at))state='shown';
        else{
          const sub=await reg?.pushManager?.getSubscription();
          if(!sub||scope!==tag)return;
          const {result}=await server({action:'testStatus',endpoint:sub.endpoint});
          if(result?.at===check.at)state=result.state;
        }
      }
    }catch(e){if(e.status===410)state='failed';}
    finally{readingTest=false;}
    if(tag!==scope||get('lockTest',null)?.at!==check.at)return;
    if(state==='scheduled')state=Date.now()-check.at<30000?'waiting':'unknown';
    if(state==='waiting'&&Date.now()-check.at>=30000)state='unknown';
    put('lockTest',{at:check.at,state});
    if(pushInfo.startsWith('20 секундын дараа илгээнэ'))pushInfo='';
    if(open&&tab==='inbox'){
      if(state==='waiting')checkTimer=setTimeout(()=>readTest({...check,state}),5000);
      render();
    }
  }
  function inbox(){
    const permission=globalThis.Notification?.permission,ready=subscribed();
    const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const install=ios&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches;
    const blocked=permission==='denied';
    const help=install?'Safari → Share → Add to Home Screen. Нүүр дэлгэц дээрх Тэмүүлээс нээгээрэй.':
      blocked?(ios?'Settings → Notifications → Тэмүүл → Allow Notifications.':'Хөтчийн тохиргоонд энэ сайтын мэдэгдлийг зөвшөөрөөрэй.'):
      !user?'Апп хаалттай үед мэдэгдэл авахын тулд Google эсвэл имэйлээр нэвтэрнэ үү.':
      !permission?'Энэ хөтөч push мэдэгдэл дэмжихгүй байна.':
      ready?tr('Өглөө, өдөр, орой мэндчилгээ өөр өөр цагт ирнэ.','Greetings arrive at different times each day.'):'Зөвшөөрөл асуухад Allow дарна уу.';
    const actions=ready?'<details class="w-push-tools"><summary>'+tr('Мэдэгдэл шалгах','Check delivery')+'</summary>'+btn('later','20 секундын дараа турших')+btn('test','Одоо турших')+btn('disable','Push унтраах')+'</details>':
      !user?btn('edit','Нэвтрэх →','','primary'):install||blocked||!permission?'':btn('enable','Мэдэгдэл асаах','','primary');
    return `<div class="w-columns social">${box(tr('Энэ төхөөрөмж','This device'),`<strong class="w-push-state">${ready?'● Push бүртгэлтэй':'○ Push идэвхгүй'}</strong>
      <p>${help}</p><div class="w-flex">${actions}</div><p role="status" id="pushInfo">${esc(pushInfo)}</p>${ready?testSummary(ios):''}
      <small>${tr('Мэндчилгээ автоматаар ирнэ. Цаг агаарын эх сурвалж','Greetings are automatic. Weather by')} <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></small>`)}
      ${box('Мэдэгдэл · '+notes.filter(n=>!n.read).length,btn('read','Бүгдийг уншсан')+notes.map((n,i)=>btn('note',`<span>${n.read?'':'● '}${esc(n.title)}</span><small>${fmt(n.at)}</small>`,i,'peer '+(n.read?'':'selected'))).join('')+(!notes.length?'<p>Шинэ мэдэгдэл алга.</p>':''))}</div>`;
  }
  function render(){
    if(!open||!pref)return;
    const old=document.activeElement,focus=old?.closest('#worldMain')?old:null;
    const input=focus?.matches('textarea,input')?focus:null,caret=input?.selectionStart;
    const comments=[...document.querySelectorAll('[data-comment]')].map(n=>[n.dataset.comment,n.elements.text.value]);
    const comment=input?.form?.dataset.comment;
    const main=by('worldMain');
    by('worldTitle').textContent=tr('Миний ертөнц','My World');
    by('worldTabs').innerHTML=Object.entries(labels).map(([k,l],i)=>btn('tab',icons[i]+' '+tr(...l),k,k===tab?'selected':'')).join('');
    main.innerHTML=(gameError&&['social','arena'].includes(tab)?'<p role="alert">'+gameError+'</p>':'')+({map:journey,social,arena,home,season,me:profileView,inbox})[tab]();
    for(const form of main.querySelectorAll('[data-comment]'))form.elements.text.value=comments.find(([id])=>id===form.dataset.comment)?.[1]||'';
    const target=comment?[...main.querySelectorAll('[data-comment]')].find(el=>el.dataset.comment===comment)?.elements.text:input?.id?by(input.id):null;
    if(target&&target.type!=='file'){target.focus({preventScroll:true});target.setSelectionRange?.(caret,caret);}
    main.querySelectorAll('.locked,.past.w-btn').forEach(el=>el.disabled=true);
  }
  function page(name){
    if(!ctx)return;
    open=name==='world';
    if(!open){watchPosts();return;}
    render();watchPosts();inspectTest();
  }
  function visit(next,id){
    if(!Object.hasOwn(labels,next))return;
    if(id&&friendsById.has(id))selectFriend(id);
    tab=next;
    if(!open)ctx.switchPage('world');
    else {render();watchPosts();inspectTest();window.scrollTo(0,0);}
  }
  function selectFriend(id){
    if(id===selected)return;
    selected=id;draftPhoto=draftPost='';photoVersion++;watchPosts();
  }
  function settings(change){
    const next={...pref,...change,updatedAt:Date.now()};
    if(!put('settings',next))return;
    pref=next;if(user)saveSettings();scheduleCard();presence();
    if('pet'in change||'stats'in change)TemuulConnections.publish('pet');
  }
  async function act(key,v,node){
    const n=Number(v),p=ctx.data().pet;
    switch(key){
      case 'go':return ctx.switchPage(v);
      case 'tab':return visit(v);
      case 'edit':return by('openProfile').click();
      case 'coach':ctx.switchPage('ai');by('aiInput').value='Өнөөдрийн ажил, хичээлийн хуваарь, зорилгод тулгуурлан цагтай төлөвлөгөө, амрах завсарлагатай гаргаарай.';by('aiInput').focus();return;
      case 'claim':return claim('season:'+summary().month+':'+n);
      case 'bonus':return claim(v);
      case 'egg':
        if(summary().steps<C.eggs[n][3])return;
        if(!has('egg:'+n)){p.trophies={...p.trophies,['egg:'+n]:{at:Date.now()}};ctx.savePet();ctx.toast('🐣 '+C.eggs[n][0]);}
        settings({baby:n});break;
      case 'buy':{
        p.economy=TemuulGrowth.economy(p.economy);const item=TemuulGrowth.shop.find(x=>x.id===v&&x.prop);if(!item)return;
        const wallet=TemuulGrowth.wallet(p.economy),owned=wallet.owned.includes(v);
        if(!owned&&wallet.coins<item.price)return ctx.toast('Зоос хүрэлцэхгүй байна');
        if(!owned)p.economy.purchases[v]={at:Date.now()};
        p.roomLayout={...p.roomLayout,[v]:{slot:p.roomLayout?.[v]?.slot||'left',enabled:!owned||!p.roomLayout?.[v]?.enabled}};
        ctx.savePet();scheduleCard();break;
      }
      case 'play':{
        const scene=node.closest('article').querySelector('.w-room');scene.classList.remove('w-playing');void scene.offsetWidth;scene.classList.add('w-playing');return;
      }
      case 'wear':if(!clothes[n]||collected().some(k=>levelReward(+k.split(':').pop())===clothes[n]))settings({outfit:clothes[n]||''});break;
      case 'frame':if(!n||collected().some(k=>levelReward(+k.split(':').pop())==='◉ '+C.frames[n]))settings({frame:n});else ctx.toast('Улирлын шагналаа нээгээрэй');break;
      case 'clearCover':settings({cover:''});break;
      case 'select':selectFriend(v);break;
      case 'post':await post(v,draftPost.trim(),'',draftPhoto);break;
      case 'unphoto':draftPhoto='';photoVersion++;break;
      case 'comment':await post('comment',node.elements.text.value.trim(),v);for(const form of document.querySelectorAll('[data-comment]'))if(form.dataset.comment===v)form.elements.text.value='';break;
      case 'react':{const [id,emoji]=v.split(':');await post('react',emoji,id);break;}
      case 'check':await post('check','✓',v);break;
      case 'remove':if(confirm('Устгах уу?'))await fb.deleteDoc(doc(selected,'posts',v));break;
      case 'leave':if(!confirm('Тоглолтыг орхих уу?'))return;await match('leave',v);break;
      case 'invite':case 'accept':case 'cancel':case 'move':await match(key,v);break;
      case 'enable':await ctx.requestNotifications();break;
      case 'disable':await disable();break;
      case 'test':case 'later':await testPush(key);break;
      case 'read':notes.forEach(x=>x.read=true);saveNotes();break;
      case 'note':{
        const item=notes[n];if(!item)return;item.read=true;saveNotes();
        if(Object.hasOwn(labels,item.dest))return visit(item.dest,item.thread);
        ctx.switchPage(item.dest);if(item.thread)TemuulConnections.select(item.thread);return;
      }
    }
    render();
  }
  async function run(key,v,node){
    if(busy)return;
    busy=true;node.setAttribute('aria-busy','true');
    try{await act(key,v,node);}catch{ctx.toast(navigator.onLine?'Үйлдэл амжилтгүй. Дахин оролдоорой.':'Интернет шаардлагатай.');}
    finally{busy=false;node.removeAttribute('aria-busy');}
  }
  function compose(text){
    const d=C.draft(text);if(!d||photo)return false;
    if(!d.title||d.title.length>100){ctx.toast('Ажлын нэрээ 1–100 тэмдэгтээр бичээрэй.');return true;}
    ctx.showTaskModal();by('taskName').value=d.title;by('taskTime').value=d.time;
    by('taskDate').value=ctx.addDays(ctx.today(),Number(d.tomorrow));
    by('taskPeriod').value=d.time>='18:00'?'evening':d.time>='12:00'?'day':'morning';
    by('aiInput').value='';return true;
  }
  function takePhoto(){
    const v=photo;photo='';by('aiImageStatus').textContent='';by('aiClearPhoto').hidden=true;by('aiPhoto').value='';return v||undefined;
  }
  const prefsRef=()=>fb.doc(fb.db,'users',mine(),'data','world');
  function saveSettings(){
    if(user)fb.setDoc(prefsRef(),{...pref}).catch(()=>ctx.toast('Тохиргоо энэ төхөөрөмж дээр хадгалагдлаа.'));
  }
  function loadSettings(){
    stopPrefs?.();prefsReady=!user;
    if(!user)return;
    const tag=scope;
    stopPrefs=fb.onSnapshot(prefsRef(),{includeMetadataChanges:true},snap=>{
      if(scope!==tag||snap.metadata.fromCache)return;
      const remote=snap.data();
      if((remote?.updatedAt||0)<(pref.updatedAt||0)){saveSettings();return;}
      if(remote&&remote.updatedAt!==pref.updatedAt){
        const privacy=remote.pet!==pref.pet||remote.stats!==pref.stats;
        pref={...pref,...remote};put('settings',pref);
        if(privacy)TemuulConnections.publish('pet');
      }
      prefsReady=true;scheduleCard();presence();if(open)render();
    },()=>{if(scope===tag)ctx.toast('Профайлын тохиргоог уншиж чадсангүй.');});
  }
  function account(){
    if(!ctx)return;
    const next=ctx.identity();
    if(scope===next.scope&&user===next.user&&pref)return;
    stops.forEach(fn=>fn());stops.clear();friendsById.clear();streams.clear();postStop?.();postStop=null;
    clearTimeout(scheduleTimer);clearTimeout(retryTimer);pushInfo=lastSync='';attempts=0;
    ({fb,user,scope}=next);scope=scope||'device';selected=draftPost=draftPhoto=lastCard=gameError='';firstLoad=true;photoVersion++;takePhoto();
    pref={online:false,pet:true,stats:true,frame:0,cover:'',outfit:'',baby:null,...get('settings',{})};
    loadSettings();notes=get('inbox',[]);saveNotes();render();
    if(user){syncPush();inspectTest();}
  }
  function init(api){
    ctx=api;const target=new URL(location.href).searchParams.get('world');if(Object.hasOwn(labels,target))tab=target;account();
    document.addEventListener('click',e=>{
      const a=e.target.closest('[data-world]'),b=e.target.closest('[data-w]');
      if(a){if(a.closest('#profileModal'))ctx.closeModal('profileModal');visit(a.dataset.world);}
      if(b)run(b.dataset.w,b.dataset.val,b);
    });
    by('worldMain').oninput=e=>{if(e.target.id==='postText')draftPost=e.target.value;};
    by('worldMain').onsubmit=e=>{e.preventDefault();run('comment',e.target.dataset.comment,e.target);};
    document.addEventListener('change',async e=>{
      const el=e.target;
      if(el.dataset.setting){settings({[el.dataset.setting]:el.checked});render();return;}
      if(!['aiPhoto','coverFile','postFile'].includes(el.id)||!el.files[0])return;
      const version=++photoVersion;
      try{
        const {payload}=await TemuulConnections.imagePayload(el.files[0]);
        if(version!==photoVersion)return;
        if(el.id==='aiPhoto'){photo=payload;by('aiClearPhoto').hidden=false;by('aiImageStatus').textContent='Зураг бэлэн · Илгээхэд Gemini рүү очно.';}
        else if(el.id==='coverFile'){settings({cover:payload});render();}
        else{draftPhoto=payload;render();}
      }catch{ctx.toast('12 MB хүртэлх зураг сонгоорой');}finally{el.value='';}
    });
    by('aiClearPhoto').onclick=takePhoto;
    by('aiTask').onclick=()=>{const input=by('aiInput');input.value='/task '+input.value.replace(/^\/task\s*/,'');input.placeholder='/task маргааш 08:30 Ном унших';input.focus();};
    document.addEventListener('temuul:language',()=>{render();syncPush();});
    document.addEventListener('visibilitychange',()=>{
      presence();
      if(document.hidden&&scheduleTimer){clearTimeout(scheduleTimer);scheduleTimer=null;enable(false);}
      else if(!document.hidden){syncPush();inspectTest();if(open&&tab==='inbox')render();}
    });
    navigator.serviceWorker?.addEventListener('message',e=>{
      if(e.data?.type==='PUSH_SHOWN'&&e.data.tag==='test'){
        if(e.data.testAt&&get('lockTest',null)?.at===e.data.testAt)put('lockTest',{at:e.data.testAt,state:'shown'});
        info('✓ Энэ төхөөрөмж туршилтын мэдэгдлийг хүлээн авлаа.');
      }
    });
    setInterval(()=>{if(!document.hidden){presence();if(open&&tab==='social')render();}},120000);
    window.addEventListener('online',()=>{scheduleCard(true);syncPush();});
  }


  async function server(body,retry=true){
    const who=user;if(!who)throw Error();
    const token=await who.getIdToken();
    if(who!==user)throw Error();
    const res=await fetch('/api/push',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),keepalive:true,signal:AbortSignal.timeout(20000)});
    if(!res.ok){
      const detail=await res.json().catch(()=>null);
      if(res.status===409&&retry&&detail?.retryable&&body.action!=='send'){
        await new Promise(resolve=>setTimeout(resolve,200+Math.random()*300));
        if(who!==user)throw Error();
        return server(body,false);
      }
      throw Object.assign(Error('push '+res.status),{status:res.status,stage:detail?.stage,retryable:detail?.retryable});
    }
    return res.json();
  }
  function push(kind,id,event){
    const who=user;
    if(who)server({action:'send',kind,id,event}).catch(e=>{
      if(!e.status||[409,503].includes(e.status))setTimeout(()=>{if(user===who)server({action:'send',kind,id,event}).catch(()=>{});},1200);
    });
  }
  // Reuse permission already granted on this installation. Never request
  // permission in the background or override an explicit device opt-out.
  function canAutoSync(){
    return user&&globalThis.Notification?.permission==='granted'&&!get('pushOff',get('sub',null)===false);
  }
  function syncPush(){
    clearTimeout(scheduleTimer);scheduleTimer=null;
    if(!canAutoSync()||!navigator.onLine||!ctx.synced())return;
    scheduleTimer=setTimeout(()=>{scheduleTimer=null;enable(false);},400);
  }
  function pushError(e){
    if(e.retryable)return tr('Бүртгэл зэрэг шинэчлэгдлээ. Түр хүлээгээд дахин оролдоорой.','Concurrent update. Try again shortly.');
    if(e.status===503&&e.stage==='subscribe')return tr('Мэдэгдлийн бүртгэлийг хадгалж чадсангүй. Дахин оролдоорой.','Could not save this device. Try again.');
    if(e.status===503&&['test','later'].includes(e.stage))return tr('Туршилтын хүсэлтийг боловсруулж чадсангүй. Дахин оролдоорой.','Could not process the test. Try again.');
    return ({400:'Төхөөрөмжийн бүртгэл буруу байна. Хөтчөө шинэчлээрэй.',401:'Дахин нэвтэрч мэдэгдлээ асаагаарай.',409:'Бүртгэл давхцлаа. Дахин оролдоорой.',410:'Бүртгэлийн хугацаа дууссан. Мэдэгдлээ дахин асаагаарай.',429:'30 секунд хүлээгээд дахин туршаарай.',502:'Хүргэлтийн үйлчилгээ мэдэгдлийг хүлээн авсангүй.',503:'Мэдэгдлийн үйлчилгээ түр саатлаа. Дахин оролдоорой.'})[e.status]||
      (e.name==='NotAllowedError'?'Утасны тохиргооноос мэдэгдлийг зөвшөөрөөрэй.':'Push бүртгэлээ шалгаад дахин оролдоорой.');
  }
  async function testPush(action='test'){
    const tag=scope;
    if(!subscribed())return ctx.requestNotifications();
    try{
      const sub=await (await navigator.serviceWorker.getRegistration())?.pushManager?.getSubscription();
      if(!sub)throw {status:410};
      info('Серверт хүсэлт илгээж байна…');
      const result=await server({action,endpoint:sub.endpoint});
      if(tag===scope&&action==='later'&&result.at){
        put('lockTest',{at:result.at,state:'scheduled'});inspectTest();
      }
      if(tag!==scope||pushInfo.startsWith('✓'))return;
      info(action==='later'?'20 секундын дараа илгээнэ. Одоо дэлгэцээ түгжээрэй.':'Мэдэгдлийг хүргэлтийн үйлчилгээ хүлээн авлаа.',true);
    }catch(e){
      if(tag!==scope)return;
      if(e.status===410){put('scheduled',[]);put('sub',false);lastSync='';}
      info(pushError(e),true);
    }
  }
  async function enable(interactive=true){
    if(!user){if(interactive)info('Апп хаалттай үед мэдэгдэл авахын тулд эхлээд нэвтэрнэ үү.',true);return;}
    if(!navigator.serviceWorker||globalThis.Notification?.permission!=='granted'){
      if(interactive)info('Суулгасан апп дотроос мэдэгдлээ зөвшөөрөөрэй.',true);return;
    }
    if(sending){if(!interactive)syncPush();return;}
    sending=true;
    const tag=scope;
    try{
      if(interactive)info('Энэ төхөөрөмжийг бүртгэж байна…');
      const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(reject,6500))]),key='BJdXGbPsKsFB2dCftmvk0GTm9LJf7ncZXnXLsDs5xCWEIhLDPdv-wJ7MCqOsSZguADxmedwApuG8y967QuZGIMo';
      let sub=await reg.pushManager.getSubscription();
      if(sub&&sub.options?.applicationServerKey){
        const old=btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
        if(old!==key){
          if(!interactive){put('scheduled',[]);put('sub',false);info('Мэдэгдлээ дахин асаагаарай.');return;}
          await sub.unsubscribe();sub=null;
        }
      }
      if(!interactive&&!canAutoSync())return;
      const bytes=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')+'='),x=>x.charCodeAt(0));
      sub=sub||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
      if(tag!==scope)return;
      const data=ctx.data(),today=ctx.today(),profile=data.profile||{};
      const name=profile.name?.trim()||'';
      const context={
        name:!name||name==='My Profile'||name.includes('@')||name===profile.email?.split('@')[0]?'':name.split(/\s+/)[0],
        pet:data.pet?.name||'',birthday:profile.birthday||'',
        exams:[...new Set((data.examDays||[]).filter(date=>date>=today))].sort().slice(0,30),
        done:data.progress?.total>0&&data.progress.done===data.progress.total?today:''
      };
      const upcoming=data.events.filter(e=>e.at>Date.now()&&e.at-Date.now()<16*86400000).slice(0,200);
      const events=upcoming.map(e=>[e.at.getTime(),e.kind==='class'?1:0]);
      const greeting={zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Ulaanbaatar',lang:tr('mn','en')};
      const state=JSON.stringify([tag,sub.endpoint,events,greeting,context,today]);
      if(!interactive&&(lastSync===state||!canAutoSync()))return;
      const result=await server({action:'subscribe',sub:sub.toJSON(),events,greeting,context});
      if(tag!==scope)return;
      // Preserve claims while the app wakes up and the server processes a due reminder.
      const recent=get('scheduled',[]).filter(([,at])=>at<=Date.now()&&at>Date.now()-12*3600000);
      put('scheduled',result.queued===false?recent:recent.concat(upcoming.map(e=>[e.id,e.at.getTime()])));
      if(interactive)put('pushOff',false);
      put('sub',true);lastSync=result.queued===false?'':state;attempts=0;clearTimeout(retryTimer);
      if(result.queued===false)info('Чат бүртгэгдлээ. Цагтай сануулгыг дараа дахин шалгаарай.',true);
      else if(interactive||!pushInfo)info('Бүртгэлтэй · '+events.length+' цагтай сануулга',interactive);
    }catch(e){
      if(tag!==scope)return;
      info(pushError(e),interactive);
      if(!interactive&&attempts++<3&&canAutoSync()){
        clearTimeout(retryTimer);retryTimer=setTimeout(syncPush,10000*attempts);
      }
    }finally{sending=false;}
  }
  async function disable(logout=false){
    if(!logout)put('pushOff',true);
    if(logout&&!get('sub',false))return;
    clearTimeout(retryTimer);
    clearTimeout(scheduleTimer);
    const reg=await navigator.serviceWorker.getRegistration(),sub=await reg?.pushManager?.getSubscription();
    if(sub){
      await sub.unsubscribe();
      await server({action:'remove',endpoint:sub.endpoint}).catch(()=>{});
    }
    clearTimeout(checkTimer);put('lockTest',null);put('scheduled',[]);put('sub',false);lastSync='';info('Энэ төхөөрөмжийн push унтарлаа.');
  }
  return {peers:()=>Array.from(friendsById.values(),({id,name})=>({id,name})),init,account,page,notice,latest,earned,friends,compose,takePhoto,hasPhoto:()=>!!photo,
    hiddenPet:()=>!pref?.pet,hiddenStats:()=>!pref?.stats,scheduleCard,push,enable,disable,syncPush,subscribed,testPush,info,request:()=>ctx.requestNotifications()};
})();
