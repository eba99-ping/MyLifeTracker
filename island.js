// Orthographic low-poly renderer. World coordinates are (east, altitude, south).
const tau=2*Math.PI, sin=Math.sin,cos=Math.cos;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const ring=(x,y,z,r,n=8,offset=0)=>Array.from({length:n},(_,i)=>[x+cos(offset+i*tau/n)*r,y,z+sin(offset+i*tau/n)*r]);
const mix=(c,m)=>'#'+c.slice(1).match(/../g).map(h=>Math.round(clamp(parseInt(h,16)*m,0,255)).toString(16).padStart(2,'0')).join('');
export function mount(root,initial){
  let {p,pet,ctx,change,mini,petSvg}=initial;
  const {tr:T,esc}=ctx;
  let yaw=-.45,zoom=1,frame=0,clock=0,previous=0,selected='home',decorate='',hit=[],jump=-5,guest=null;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML=`<div class="n-stage"><canvas aria-label="${T('Миний арал','My island')}" tabindex="0"></canvas>
    <button class="n-walker"></button><div class="n-hud"></div><div class="n-zoom"></div></div>
    <div class="n-picks"></div><div class="n-box n-info"></div><div class="n-box n-build"></div>`;
  const $=s=>root.querySelector(s),canvas=$('canvas'),g=canvas.getContext('2d'),walker=$('.n-walker');
  const button=(id,name,on=false)=>'<button data-at="'+id+'" aria-pressed="'+on+'">'+esc(name)+'</button>';
  $('.n-zoom').innerHTML=button('left','↶')+button('right','↷')+button('out','−')+button('in','+');
  const buildings={
    home:[T('Гэр','Home'),'house','money',T('Хуримтлал үүсгэх','Build savings')],
    school:[T('Номын сан','Library'),'school','study',T('Хичээл, төвлөрөл','Study & focus')],
    garden:[T('Цэцэрлэг','Garden'),'garden','journal',T('Тэмдэглэл бичих','Write an entry')],
    forest:[T('Ой','Forest'),'trees','planner',T('Ажил дуусгах','Complete tasks')],
    bridge:[T('Шинэ газар','New land'),'land','goals',T('Зорилго биелүүлэх','Complete goals')],
    sky:[T('Гэрэлт цамхаг','Beacon'),'streak','habits',T('Дараалсан өдөр','Active streak')]
  };
  const spots=[[-3.1,.7],[-2.4,2.45],[-.7,3],[1.3,2.8],[3.1,1.1],[3,-1],[1,-3],[-2.6,-2]];
  function ui(){
    const q=guest||p;
    const [name,key,to,action]=buildings[selected];
    walker.innerHTML=petSvg(guest?{shape:'bunny',xp:420}:pet);
    walker.hidden=!!guest;walker.setAttribute('aria-label',T('Илэх','Pet'));
    $('.n-hud').textContent=guest?T('Зочилж байна','Visiting'):pet.name+' · Lv. '+ctx.snapshot().level;
    $('.n-picks').innerHTML=guest?button('back',T('Буцах','Return')):Object.keys(buildings).map(k=>button(k,buildings[k][0],selected===k)).join('');
    $('.n-info').hidden=!!guest;
    $('.n-info').innerHTML='<div class="n-row"><strong>'+name+' · '+(q[key]||0)+'</strong>'+button('go',action+' ↗')+'</div>';
    $('.n-build').hidden=!!guest;
    const choices=(labels,field,alt)=>Object.entries(labels).map(([k,n])=>button(field+'-'+k,n,(q[field]||alt)===k)).join('');
    $('.n-build').innerHTML='<b>'+T('Орчин','Landscape')+'</b><div>'+choices({auto:T('Улирлаар','Seasonal'),sunset:T('Жаргах нар','Sunset'),winter:T('Өвөл','Winter'),...(q.land||q.gift==='naadam'||document.body.dataset.event==='naadam'?{steppe:T('Тал','Steppe')}:{})},'theme','auto')+'</div><b>'+T('Дээвэр','Roof')+'</b><div>'+choices({indigo:T('Нил ягаан','Indigo'),rust:T('Тоосгон','Terracotta'),sage:T('Ногоон','Sage')},'roof','indigo')+'</div><b>'+T('Чимэглэл','Decoration')+'</b><div>'+Object.entries({pine:T('Гацуур','Pine'),flowers:T('Цэцэг','Flowers'),stone:T('Чулуу','Stone'),lantern:T('Дэнлүү','Lantern'),remove:T('Арилгах','Remove')}).map(([k,n])=>button('item-'+k,n,decorate===k)).join('')+'</div>'+(decorate?'<small>'+T('Газар дээрх дугаарыг сонгоорой','Pick a numbered spot')+'</small><div>'+spots.map((_,i)=>button('spot-'+i,String(i+1))).join('')+'</div>':'');
    if(!g){$('.n-fallback').innerHTML=mini(q);return}
    draw();
  }
  function draw(){
    if(!g)return;
    const q=guest||p,w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(2,devicePixelRatio);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
    g.setTransform(dpr,0,0,dpr,0,0);
    const t=motion.matches?0:clock;
    const now=new Date(),month=now.getMonth()+1,hr=q.theme==='sunset'?18:now.getHours()+now.getMinutes()/60;
    const night=hr<5.5||hr>=20,twilight=!night&&(hr<7.5||hr>=17.5),snow=q.theme==='winter'||(q.theme==='auto'&&[12,1,2].includes(month));
    const autumn=q.theme==='auto'&&month>=9&&month<=11;
    const top=night?'#131637':twilight?'#64549d':'#77bcdf',base=night?'#66568b':twilight?'#ffbc90':'#ffedcc';
    const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,top);sky.addColorStop(.82,base);g.fillStyle=sky;g.fillRect(0,0,w,h);
    const oval=(x,y,rx,ry,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,tau);g.fill()};
    if(night||q.streak>=3)for(let i=0;i<58;i++)oval(w*((i*73)%103)/103,h*((i*37)%99)/132,1,1,'#ffffd6');
    const sunY=twilight?h*.36:h*.19;
    g.shadowColor='#fff3aa';g.shadowBlur=32;oval(w*.78,sunY,23,23,'#fff5c8');g.shadowBlur=0;
    for(let i=0;i<7;i++){
      const x=(i*173+t*(2+i%3))%(w+180)-90,y=h*(.15+.114*i);
      oval(x,y,56,9,'#fffdf230');oval(x+4,y-7,24,13,'#fffdf236');
    }
    const S=Math.min(w/(q.land?13:10.4),h/9.2)*zoom;
    const co=cos(yaw),si=sin(yaw),mid=h*.55+sin(t*.9)*2;
    const project=([x,y,z])=>[w/2+S*(x*co-z*si),mid+S*((x*si+z*co)*.46-y*.888),(x*si+z*co)*.888+y*.46];
    const faces=[];hit=[];
    function face(points,color,layer=0){
      const pts=points.map(project);
      faces.push([pts.reduce((a,b)=>a+b[2],0)/pts.length+layer,pts,color]);
    }
    function solid(a,b,color,layer=0){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        face([a[i],a[j],b[j],b[i]],mix(color,.85+.17*cos(tau*i/a.length+.4)),layer);
      }
      face(b,mix(color,1.07),layer+.03);
    }
    function column(x,y,z,r,height,color,n=7,r2=r,layer=0){
      solid(ring(x,y,z,r,n),ring(x,y+height,z,r2,n),color,layer);
    }
    const light=night?.79:1;
    const grass=snow?'#d4eff4':autumn?'#d1ae61':q.theme==='steppe'?'#b7c960':'#88c88a';
    solid(ring(0,-2.9,0,.8,14),ring(0,-.65,0,4,14),'#716087',-13);
    solid(ring(0,-.65,0,4,14),ring(0,-.13,0,4.4,14),'#866461',-10);
    solid(ring(0,-.14,0,4.4,14),ring(0,0,0,4.48,14),mix(grass,light),-8);
    function shadow(x,z,r){face(ring(x+.12,.02,z+.08,r),'#32316033',-5)}
    function tree(x,z,r){
      shadow(x,z,.47*r);column(x,0,z,.085*r,.56*r,'#7d5344');
      for(let i=0;i<3;i++)column(x,(.3+.32*i)*r,z,(.48-.07*i)*r,.8*r,mix(snow&&i===2?'#edfaff':autumn?'#e18c54':i===1?'#368579':'#23816b',light+i*.1),6,.01);
    }
    function flowers(x,z,n){
      for(let i=0;i<n;i++){
        const a=x+cos(2.4*i)*.28,b=z+sin(2.4*i)*.25;
        column(a,0,b,.02,.18,'#428265',4);column(a,.17,b,.09,.12,['#fff1a4','#ff849f','#deafff'][i%3],5,.05);
      }
    }
    const mark=(k,x,y,z)=>hit.push([k,...project([x,y,z])]);
    function house(x,z,r,library){
      const rect=(y,a,b)=>[[-a,-b],[a,-b],[a,b],[-a,b]].map(([dx,dz])=>[x+dx*r,y*r,z+dz*r]);
      shadow(x,z,1.33*r);
      solid(rect(0,.85,.63),rect(1,.85,.63),mix(library?'#c2b9ea':'#ffe1ad',light));
      solid(rect(.94,1,.8),rect(1.7,.55,.01),snow?'#e4eeff':library?'#4978ad':({rust:'#cd634c',sage:'#4b9278'}[q.roof]||'#7152b6'));
      for(const a of [-.56,0,.56]){
        const pts=[[a-.13,a?.41:0],[a+.13,a?.41:0],[a+.13,.8],[a-.13,.8]].map(([dx,y])=>[x+dx*r,y*r,z+.64*r]);
        if(co>0)face(pts,a?(night?'#ffe789':'#6497bd'):'#855047',.38);
      }
      column(x+.48*r,1.12*r,z-.23*r,.15*r,.76*r,'#ae7978',4);
    }
    for(let i=0;i<3;i++){
      column(-1.5+i*.94,0,-2.55,1.13,1.44+i*.33,mix('#9386a9',light),6,.22);
      column(-1.5+i*.94,1+i*.33,-2.55,.5,.77,'#f1f4ff',6,.01);
    }
    face(ring(1.28,.02,1.55,1.16,12),'#51b9d9',-5);
    for(let j=0;j<3;j++)face(ring(1.04+j*.21,.025,1.48+sin(t+j)*.34,.12,5),'#cbffff',-4);
    for(let i=0;i<7;i++)face(ring(-1+i*.18,.01,.45+i*.46,.23,6),'#eed4a6',-4);
    house(-1.17,-.55,.82+.09*(q.house||0));mark('home',-1.17,.8,-.55);
    if(q.school){house(1.35,-1,.6+Math.min(q.school*.045,.46),true);mark('school',1.35,.7,-1)}
    for(let i=0;i<Math.min(13,2+(q.trees||0));i++){
      const a=2.85+i*.239;tree(3.55*cos(a),3.45*sin(a),.64+(i*71%6)/10);
    }
    mark('forest',-3.2,.6,0);
    for(let i=0;i<Math.min(8,1+(q.garden||0));i++)flowers(-2.1+.49*(i%4),1.1+.51*Math.floor(i/4),4);
    mark('garden',-1.5,.2,1.4);
    if(q.land){
      column(5.14,-1,0,.48,1,grass,7,1.17,-7);
      for(let i=0;i<9;i++)column(3.42+i*.17,0,0,.22,.08,'#bc8459',4);
      tree(5.35,.15,.94);mark('bridge',5.1,.4,0);
      if(q.land>=2)house(5.1,-.24,.45,true);
    }
    if(q.streak>=3){column(2.65,0,.2,.31,1.3,'#f0a86a',6,.16);column(2.65,1.3,.2,.27,.46,'#fff5aa',5,.01);mark('sky',2.65,1.4,.2)}
    spots.forEach(([x,z],i)=>{
      const item=q['pos'+i];
      if(item==='pine')tree(x,z,.88);
      if(item==='stone')column(x,0,z,.37,.4,'#9b92a2',6,.22);
      if(item==='flowers')flowers(x,z,6);
      if(item==='lantern'){column(x,0,z,.04,.8,'#715752');column(x,.8,z,.17,.3,'#ffd483',5)}
    });
    faces.sort((a,b)=>a[0]-b[0]);
    for(const [,pts,c] of faces){
      g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.closePath();g.fillStyle=c;g.fill();
    }
    if(decorate&&!guest)spots.forEach(([x,z],i)=>{
      const [a,b]=project([x,.28,z]);oval(a,b,13,13,'#473575');g.fillStyle='white';g.textAlign='center';g.font='bold 13px system-ui';g.fillText(i+1,a,b+4);hit.unshift(['spot-'+i,a,b]);
    });
    const asleep=night&&(hr<6||hr>=23)&&clock-jump>4;
    walker.classList.toggle('asleep',asleep);
    const [x,y]=project(asleep?[-1.25,.04,.38]:[sin(t*.35)*1.48,.04,.44+.14*cos(t*.7)]);
    walker.style.width=Math.max(38,S*1.25)+'px';
    walker.style.transform='translate(-50%,-90%) translate('+x+'px,'+(y-(asleep?0:Math.abs(sin(t*4))*2)-Math.max(0,1-(clock-jump)*1.5)*22)+'px) scaleX('+(asleep||cos(t*.35)>0?1:-1)+')';
    if(!night)for(let i=0;i<3;i++){
      const x=(w*.21+t*12+i*21)%(w+40)-20,y=h*.17+i%2*9;
      g.beginPath();g.moveTo(x-6,y+sin(t*5)*3);g.lineTo(x,y);g.lineTo(x+6,y+sin(t*5)*3);g.strokeStyle='#544679';g.lineWidth=1.6;g.stroke();
      const [a,b]=project([-1.6+sin(t+i)*.66,.48+.2*sin(3*t+i),1.2+i*.27]);oval(a,b,2+Math.abs(sin(t*8))*3,2,'#ffac68');
    }
    const event=document.body.dataset.event;
    if(event==='newyear'){
      for(let i=0;i<38;i++){
        const a=i*tau/38,[x,y,depth]=project([cos(a)*4.4,-.04,sin(a)*4.4]);
        if(depth<.18)continue;
        const c=['#ffcf60','#ff839d','#80eaff','#dbacff'][i%4];
        g.shadowColor=c;g.shadowBlur=8;oval(x,y,2.1,2.1,c);g.shadowBlur=0;
      }
      for(let j=0;j<3;j++){
        const f=(t*.45+j*.36)%1;
        if(f>.7)continue;
        const x=w*(.19+j*.32),y=h*(.22-.055*(j%2));
        g.globalAlpha=1-f;
        for(let i=0;i<14;i++)oval(x+cos(i*tau/14)*f*49,y+sin(i*tau/14)*f*47+f*f*13,1.6,1.6,['#fff2ae','#f3caff','#dffffe'][j]);
        g.globalAlpha=1;
      }
    }
    if(snow)for(let i=0;i<52;i++)oval((i*167+sin(t)*5)%w,(i*37+t*16)%h,1.4,1.4,'#ffffffcc');
  }
  const tick=ms=>{
    if(previous)clock+=Math.min(.05,(ms-previous)/1000);previous=ms;draw();frame=requestAnimationFrame(tick);
  };
  function run(){cancelAnimationFrame(frame);previous=0;if(g&&!motion.matches&&!document.hidden)frame=requestAnimationFrame(tick);else draw()}
  function action(id){
    const [k,v]=id.split('-');
    if(k==='in'||k==='out')zoom=clamp(zoom*(k==='in'?1.14:.88),.72,1.8);
    else if(k==='left'||k==='right')yaw+=(k==='left'?-.42:.42);
    else if(k==='back'){guest=null;decorate=''}
    else if(guest)return;
    else if(k==='go')ctx.switchPage(buildings[selected][2]);
    else if(k==='item')decorate=decorate===v?'':v;
    else if(k==='spot'&&decorate)change('pos'+v,decorate==='remove'?'':decorate);
    else if(['roof','theme'].includes(k))change(k,v);
    else if(Object.hasOwn(buildings,k))selected=k;
    ui();
  }
  root.onclick=e=>{const b=e.target.closest('[data-at]');if(b)action(b.dataset.at)};
  walker.onclick=()=>{jump=clock;ctx.toast(pet.name+T(' баярлаж байна!',' is happy!'));if(!motion.matches)walker.animate([{translate:'0 -15px'},{translate:'0'}],450)};
  const pointers=new Map();let moved=0,lastDist=0;
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);lastDist=moved=0};
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);if(!prev)return;
    const dx=e.clientX-prev[0];moved+=Math.abs(dx)+Math.abs(e.clientY-prev[1]);
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    if(pointers.size>1){
      const [a,b]=pointers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(lastDist)zoom=clamp(zoom*d/lastDist,.72,1.8);lastDist=d;
    }else yaw+=dx*.012;
    draw();
  };
  canvas.onpointercancel=e=>pointers.delete(e.pointerId);
  canvas.onpointerup=e=>{
    pointers.delete(e.pointerId);if(moved>6||guest)return;
    const item=hit.find(([,x,y])=>Math.hypot(x-e.offsetX,y-e.offsetY)<26);if(item)action(item[0]);
  };
  canvas.onkeydown=e=>{const k={ArrowLeft:'left',ArrowRight:'right','+':'in','-':'out'}[e.key];if(k){e.preventDefault();action(k)}};
  function visit(e){guest=e.detail;decorate='';ui();root.scrollIntoView({block:'center'})}
  document.addEventListener('nova:visit',visit);
  const resize=new ResizeObserver(draw);resize.observe(canvas);
  document.addEventListener('visibilitychange',run);motion.addEventListener('change',run);
  if(!g){canvas.hidden=true;walker.remove();$('.n-stage').insertAdjacentHTML('afterbegin','<div class="n-fallback">'+mini(p)+'</div>');$('.n-zoom').hidden=true}
  ui();run();
  return {update(next){p=next.p;pet=next.pet;ui()},dispose(){
    cancelAnimationFrame(frame);resize.disconnect();motion.removeEventListener('change',run);document.removeEventListener('visibilitychange',run);
    document.removeEventListener('nova:visit',visit);root.onclick=null;root.replaceChildren();
  }};
}
