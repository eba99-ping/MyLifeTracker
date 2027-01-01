import {greetings} from '../greetings.js';
import {get,put,BlobPreconditionFailedError} from '@vercel/blob';
import {sendNotification} from 'web-push';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {createHash} from 'node:crypto';

import {Queue} from '@vercel/queue';
const queue=new Queue({region:'iad1',routing:'pin'});
const github='https://token.actions.githubusercontent.com';
const jwks=createRemoteJWKSet(new URL(github+'/.well-known/jwks'));
const project='my-life-tracker-6c19b';
const key='AIzaSyD2IpjP7BGUikR5cc7L2DvW0PYbPPQTPNw';
const registry='devices-v1.json';
const digest=s=>createHash('sha256').update(s).digest('hex');
const validId=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const validEvent=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{12,48}$/.test(x);
const titles={request:'Найзын хүсэлт ирлээ',message:'Шинэ зурвас ирлээ',call:'Дуудлага ирлээ',invite:'Тоглолтын урилга',post:'Найзын шинэ нийтлэл эсвэл сэтгэгдэл'};
function validSub(sub){
  try{
    if(typeof sub?.endpoint!=='string'||typeof sub?.keys?.p256dh!=='string'||typeof sub?.keys?.auth!=='string')return false;
    const u=new URL(sub.endpoint);
    return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.hash&&sub.endpoint.length<2000&&
      (/^(?:[a-z0-9-]+\.)+push\.apple\.com$/.test(u.hostname)||['fcm.googleapis.com','updates.push.services.mozilla.com','push.services.mozilla.com'].includes(u.hostname))&&
      /^[-_a-zA-Z0-9]{87}$/.test(sub.keys.p256dh)&&/^[-_a-zA-Z0-9]{22}$/.test(sub.keys.auth);
  }catch{return false;}
}
async function read(path=registry){
  // Compression turns strong entity tags into W/... tags that cannot be
  // used for a conditional update. Read the exact bytes and tag together.
  const blob=await get(path,{access:'private',useCache:false,headers:{'Accept-Encoding':'identity'}});
  if(!blob)return {list:[]};
  if(blob.statusCode!==200)throw Error();
  const etag=blob.blob.etag;
  if(!etag||etag.startsWith('W/')){
    await blob.stream.cancel?.();
    throw Error('Missing strong ETag');
  }
  return {list:await new Response(blob.stream).json(),etag};
}
async function save(db,path=registry){
  return put(path,JSON.stringify(db.list),{access:'private',addRandomSuffix:false,...(db.etag?{ifMatch:db.etag}:{allowOverwrite:false})});
}
function errorCode(e){
  if(e instanceof BlobPreconditionFailedError)return 'conflict';
  const message=String(e.message||'');
  if(/already exists/i.test(message))return 'exists';
  if(/if-match|ifmatch|etag/i.test(message))return 'version';
  return String(e.constructor?.name||e.name||'Error').replace(/[^a-zA-Z]/g,'').slice(0,48);
}
// Test conditional updates on an isolated, non-user record on each release.
async function checkRegistry(sha){
  const path='push-registry-probe.json';
  const initial=await put(path,JSON.stringify([{step:1,sha,events:Array.from({length:180},(_,i)=>[Date.now()+i*60000,0])}]),{access:'private',addRandomSuffix:false,allowOverwrite:true});
  const db=await read(path);
  if(db.list[0]?.sha!==sha)throw Error('probe read');
  if(db.etag!==initial.etag)throw Error('probe ETag mismatch');
  db.list[0].step=2;
  await save(db,path);
  if((await read(path)).list[0]?.step!==2)throw Error('probe update');
}
async function auth(token){
  const res=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(6000)});
  return res.ok?(await res.json()).users?.[0]?.localId:null;
}
async function record(path,token){
  const r=await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/connections/${path}`,{headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(6000)});
  if(!r.ok)return {};
  return (await r.json()).fields||{};
}
async function target(body,token,uid){
  const {kind,id,event}=body;
  if(!Object.hasOwn(titles,kind)||!validId(id)||!validEvent(event))return;
  const room=await record(id,token);
  const members=room.members?.arrayValue?.values?.map(v=>v.stringValue)||[];
  if(members.length!==2||!members.includes(uid))return;
  const peer=members.find(u=>u!==uid);
  const fresh=field=>{const diff=Date.now()-Date.parse(field?.timestampValue);return diff>=-5000&&diff<90000;};
  if(kind==='request')return room.status?.stringValue==='pending'&&members[1]===uid&&event===id&&fresh(room.createdAt)?peer:null;
  if(room.status?.stringValue!=='active')return;
  const path={message:'messages/'+event,invite:'matches/'+event,call:'voice/current',post:'posts/'+event}[kind];
  const d=await record(id+'/'+path,token);
  if(kind==='call')return d.caller?.stringValue===uid&&d.nonce?.stringValue===event&&d.state?.stringValue==='ringing'&&fresh(d.startedAt)?peer:null;
  const sender=d[{message:'sender',invite:'host',post:'by'}[kind]];
  return sender?.stringValue===uid&&fresh(d.createdAt)?peer:null;
}
// A Home Screen web app is tied to the origin where it was installed.
const origins=['https://temuul.vercel.app','https://my-life-tracker-seven.vercel.app'];
function notificationPayload(device,payload){
  const origin=origins.includes(device.origin)?device.origin:origins[0];
  const navigate=new URL(payload.url,origin);
  if(navigate.origin!==origin)throw Error('Invalid notification destination');
  const tag=payload.testAt?'test-'+payload.testAt:payload.tag;
  // Older workers read the flat fields. Supporting browsers can show the
  // notification directly, even if the worker never starts on a locked phone.
  return {...payload,web_push:8030,notification:{
    title:payload.title||'Тэмүүл',body:payload.body,navigate:navigate.href,tag,silent:false,
    icon:origin+'/icon-192.png',data:{url:payload.url,testAt:payload.testAt}
  }};
}
async function deliver(device,payload){
  const keys=JSON.parse(process.env.TEMUUL_PUSH_KEYS);
  try{
    const seconds=payload.greeting?Math.floor((payload.until-Date.now())/1000):900;
    if(seconds<1)return true;
    const TTL=payload.call?60:Math.min(seconds,payload.greeting?600:900);
    await sendNotification(device.sub,JSON.stringify(notificationPayload(device,payload)),{
      vapidDetails:{subject:'https://temuul.vercel.app/contact',...keys},TTL,urgency:'high',timeout:6500
    });
    return true;
  }catch(e){
    console.warn('Web Push rejected',Number(e.statusCode)||0);
    if([404,410].includes(e.statusCode))device.expired=true;
    return false;
  }
}
async function tick(token,res,action){
  let payload;
  try{
    ({payload}=await jwtVerify(token,jwks,{issuer:github,audience:'temuul-push',algorithms:['RS256']}));
  }catch{return res.status(401).json({error:'signature'});}
  if(payload.workflow_ref!=='eba99-ping/MyLifeTracker/.github/workflows/reminders.yml@refs/heads/main'||!['schedule','workflow_dispatch','push'].includes(payload.event_name))return res.status(403).json({error:'workflow'});
  if(payload.event_name==='push'&&payload.sha!==process.env.VERCEL_GIT_COMMIT_SHA)return res.status(403).json({error:'release'});
  let stage='registry';
  try{
    if(action==='check'){
      const probe=await get('queue-probe.json',{access:'private',useCache:false});
      const passed=probe?.statusCode===200&&(await new Response(probe.stream).json()).sha===payload.sha;
      return res.status(200).json({passed});
    }
    await runDue(step=>{stage=step;});
    if(payload.event_name==='push'){
      stage='registry-update';
      await checkRegistry(payload.sha);
      stage='probe';
      await queue.send('temuul-reminders',{probe:payload.sha,at:Date.now()+5000},{delaySeconds:5,retentionSeconds:600,idempotencyKey:'probe-'+payload.sha});
    }
    return res.status(200).json({ok:true});
  }catch(e){
    const reason=errorCode(e);
    return res.status(503).json({stage,reason,status:Number(e.statusCode)||0});
  }
}

// Keep only a wake-up time in the queue. Cancellations, logout and moved
// reminders take effect in the registry even after a wake-up is enqueued.
async function wake(at,now=Date.now()){
  if(!Number.isFinite(at))return;
  const due=Math.max(now+1000,Math.min(at,now+6*86400000));
  const delaySeconds=Math.max(1,Math.ceil((due-now)/1000));
  await queue.send('temuul-reminders',{at:due},{
    delaySeconds,retentionSeconds:delaySeconds+3600,
    idempotencyKey:'at-'+(process.env.VERCEL_DEPLOYMENT_ID||'local')+'-'+due
  });
}
// One future local-time greeting per device, independent of the planner horizon.
function localClock(zone){
  return new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
}
function wallTime(clock,ms){
  const parts=Object.fromEntries(clock.formatToParts(ms).map(p=>[p.type,+p.value]));
  return Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute);
}
// Stable random draws per account and local day. A refresh must never reroll
// today's schedule, even if the next queue callback arrives a little late.
function draw(seed,limit){
  return parseInt(digest(seed).slice(0,10),16)%limit;
}
function dailySlots(owner,day){
  const extra=draw(owner+':extra:'+day,4);
  const slots=extra<2?[0,1,4]:[0,1,extra,4];
  return slots.map(slot=>{
    const {start,end}=greetings[slot];
    const minute=start+draw(owner+':time:'+day+':'+slot,end-start);
    return {slot,minute};
  });
}
function nextGreeting(zone,lang,now,owner='',last){
  const clock=localClock(zone),wall=wallTime(clock,now),today=Math.floor(wall/86400000);
  for(const day of [today,today+1]){
    for(const {slot,minute} of dailySlots(owner,day)){
      const target=day*86400000+minute*60000;
      if(target<=wall||day===last?.day&&slot<=last.slot)continue;
      let at=target;
      for(let i=0;i<3;i++){
        const delta=target-wallTime(clock,at);
        if(!delta)break;
        at+=delta;
      }
      if(at>now)return {zone,lang,slot,day,at,version:2};
    }
  }
  throw Error('No upcoming greeting');
}
function greetingConfig(options,previous,now,owner){
  if(options===undefined)return previous===undefined?nextGreeting('Asia/Ulaanbaatar','mn',now,owner):previous;
  const {zone,lang,enabled}=options||{};
  if(typeof zone!=='string'||!zone||zone.length>80||!['mn','en'].includes(lang)||
    (enabled!==undefined&&typeof enabled!=='boolean'))throw Error('invalid greeting preferences');
  if(enabled===false||(enabled===undefined&&previous===null))return null;
  if(previous?.version===2&&previous.zone===zone)return {...previous,lang};
  return nextGreeting(zone,lang,now,owner);
}
const cities=new Map([
  ['ulaanbaatar',['Улаанбаатар','Ulaanbaatar',47.92,106.92]],
  ['darkhan',['Дархан','Darkhan',49.47,105.96]],
  ['erdenet',['Эрдэнэт','Erdenet',49.03,104.04]],
  ['khovd',['Ховд','Khovd',48,91.64]],
  ['choibalsan',['Чойбалсан','Choibalsan',48.07,114.54]]
]);
function greetingContext(raw,headers){
  if(!raw||typeof raw!=='object')return;
  const clean=x=>typeof x==='string'&&/^[\p{L}\p{M}'’-]{1,22}$/u.test(x)?x:'';
  const date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)?x:'';
  const city=String(headers['x-vercel-ip-city']||'').toLowerCase();
  return {name:clean(raw.name),pet:clean(raw.pet),
    birthday:typeof raw.birthday==='string'&&/^\d\d-\d\d$/.test(raw.birthday)?raw.birthday:'',
    exams:Array.isArray(raw.exams)?raw.exams.slice(0,30).map(date).filter(Boolean):[],
    done:date(raw.done),city:headers['x-vercel-ip-country']==='MN'&&cities.has(city)?city:''};
}
const forecasts=new Map();
async function weather(key,lang,now){
  const place=cities.get(key);
  if(!place)return;
  try{
    const [mn,en,lat,lon]=place;
    let cached=forecasts.get(key);
    if(!cached||cached.until<now){
      const url='https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current=temperature_2m,weather_code,wind_speed_10m&timeformat=unixtime';
      const forecast=fetch(url,{signal:AbortSignal.timeout(2200)}).then(async r=>r.ok?(await r.json()).current:null).catch(()=>null);
      cached={forecast,until:now+15*60000};forecasts.set(key,cached);
    }
    const report=await cached.forecast;
    if(!Number.isFinite(report?.time)||Math.abs(now-report.time*1000)>3600000||!Number.isFinite(report.temperature_2m))return;
    const t=Math.round(report.temperature_2m),code=report.weather_code;
    const advice=code>=95?['Аянгатай байна. Болгоомжтой яваарай ⛈️','Thunderstorms. Take care ⛈️']:
      (code>=71&&code<=77||code===85||code===86)?['Цас орж байна. Дулаахан хувцаслаарай ❄️','It’s snowing. Bundle up ❄️']:
      (code>=51&&code<=67||code>=80&&code<=82)?['Бороотой байна. Шүхрээ аваарай ☔','Rainy out. Take an umbrella ☔']:
      t<6?['Хүйтэн байна шүү, дулаахан хувцаслаарай 🧣','It’s cold. Bundle up 🧣']:
      t>=27?['Халуун байна. Усаа аваарай 💧','It’s hot. Bring water 💧']:
      report.wind_speed_10m>=30?['Салхитай байна. Хүрмээ аваарай 🍃','Windy out. Grab a jacket 🍃']:null;
    if(advice)return (lang==='mn'?mn:en)+' · '+t+'°C. '+advice[lang==='mn'?0:1]+' · Open-Meteo';
  }catch{return;}
}
async function composeGreeting(d,g,now){
  const {slot,lang,day}=g,meta=d.context||{},pool=greetings[slot],texts=pool[lang];
  const date=new Date(day*86400000).toISOString().slice(0,10);
  const pick=(mn,en)=>lang==='mn'?mn:en;
  const seed=d.owner+':'+slot;
  // A coprime step walks a full pool before repeating, per delivered slot.
  const index=(draw(seed,texts.length)+11*(d.turns?.[slot]||0))%texts.length;
  let title=pool.title[lang],body=texts[index],url='/#today';
  const name=meta.name;
  if(slot===0&&meta.birthday===date.slice(5)){
    title=pick('Төрсөн өдрийн мэнд! 🎂','Happy birthday! 🎂');
    body=pick('Хүсэл чинь биелж, инээдээр дүүрэн өдөр байг 🥳','Wishing you laughter and a wish come true 🥳');
    if(name)body=name+', '+body;
    if(meta.exams?.includes(date))body+=pick(' Шалгалтад нь амжилт!',' Good luck on your exam!');
  }else if(slot===0&&meta.exams?.includes(date)){
    body=pick('Өнөөдрийн шалгалтад нь амжилт! Тайван уншаад нэг нэгээр нь бодоорой 🍀','Good luck on your exam today! One question at a time 🍀');
    url='/#study';
  }else if(meta.done===date&&slot>=2&&d.praised!==date){
    body=pick('Өнөөдрийн бүх ажлаа дуусгачихлаа! Чамаар бахархаж байна 🏆','Everything on today’s list is done! Proud of you 🏆');
    d.praised=date;
  }else if(meta.pet&&now-d.updated>=2*86400000&&slot===1&&day%2===0){
    title=meta.pet+pick(' мэнд хүргэж байна 🐾',' says hello 🐾');
    const messages=[
      pick('Чамайг саналаа. Зав гарвал хамт тоглох уу?','Miss you! Want to play when you have a moment?'),
      pick('Намайг нэг илээд өгөх үү? 🐾','Got a moment for a little pat? 🐾'),
      pick('Би энд чамайг хүлээгээд л байна. Хоёулаа жаахан тоглоё!','I’m right here. Let’s play together!'),
      pick('Сайн уу? Өнөөдөр надад ямар өнгө зохих бол? 🎨','Hi! Which color should I wear today? 🎨')
    ];
    body=messages[(day/2)%messages.length];url='/#pet';
  }else{
    if(slot===0&&meta.city&&draw(seed+':weather:'+day,3)===0){
      const forecast=await weather(meta.city,lang,now);
      if(forecast&&forecast!==d.lastWeather){body=forecast;d.lastWeather=forecast;}
    }
    if(body===texts[index]){d.turns??={};d.turns[slot]=(d.turns[slot]||0)+1;}
  }
  if(name&&title===pool.title[lang]&&draw(seed+':name:'+day,3)===0)title=name+' · '+title;
  const local=wallTime(localClock(g.zone),now);
  const until=(day*86400000+23*3600000)-(local-now+now%60000);
  return {title,body,url,tag:'greeting-'+day+'-'+slot,greeting:true,until};
}
function nextTime(list){
  let next=Infinity;
  for(const d of list){
    if(d.greeting)next=Math.min(next,d.greeting.at);
    if(d.testAt)next=Math.min(next,d.testAt);
    for(const [at] of d.events)next=Math.min(next,at);
  }
  return next;
}
export async function runDue(stage=()=>{}){
  const db=await read(),now=Date.now(),jobs=[],pending=[];
  let changed=false;
  for(const d of db.list){
    const ready=d.events.filter(([at])=>at<=now);
    const test=d.testAt&&d.testAt<=now;
    // Enroll legacy push registrations on the server, including closed apps.
    if(d.greeting!==null&&d.greeting?.version!==2&&now-d.updated<90*86400000){
      d.greeting=nextGreeting(d.greeting?.zone||'Asia/Ulaanbaatar',d.greeting?.lang||'mn',now,d.owner);
      changed=true;
    }
    const g=d.greeting;
    if(g&&g.at<=now){
      changed=true;
      const active=now-d.updated<90*86400000;
      d.greeting=active?nextGreeting(g.zone,g.lang,now,d.owner,g):undefined;
      const wall=wallTime(localClock(g.zone),now),minute=wall/60000%1440;
      if(active&&now-g.at<30*60000&&Math.floor(wall/86400000)===g.day&&minute>=420&&minute<1380){
        pending.push(Promise.resolve(g.retryPayload||composeGreeting(d,g,now)).then(payload=>{
          jobs.push([d,payload,[g.at,3,{...g,retryPayload:payload}]]);
        }));
      }
    }
    if(!ready.length&&!test)continue;
    changed=true;
    d.events=d.events.filter(([at])=>at>now);
    if(test){
      if(d.testAt>now-180000)jobs.push([d,{tag:'test',url:'/?world=inbox#world',body:'Туршилтын мэдэгдэл ирлээ ✓',testAt:d.testAt},[d.testAt,2]]);
      delete d.testAt;
    }
    for(const study of [0,1]){
      const latest=ready.filter(([at,kind])=>kind===study&&at>now-3600000).at(-1);
      if(latest)jobs.push([d,{tag:'reminder-'+latest[0]+'-'+study,url:study?'/#study':'/#today',body:study?'Хичээлийн сануулга':'Ажлын сануулга'},latest]);
    }
  }
  await Promise.all(pending);
  stage('claim');
  if(changed)await save(db);
  const failed=[];
  await Promise.all(jobs.map(async ([d,p,entry])=>{
    if(!await deliver(d,p))failed.push([d,entry]);
  }));
  if(failed.length){
    const fresh=await read();
    for(const [device,[at,kind,greeting]] of failed){
      const d=fresh.list.find(x=>x.sub.endpoint===device.sub.endpoint&&x.updated===device.updated);
      if(!d)continue;
      if(device.expired){fresh.list=fresh.list.filter(x=>x!==d);continue;}
      if(kind===2||now-at>180000)continue;
      if(kind===3){
        if(d.greeting?.at===device.greeting?.at)d.greeting=greeting;
      }else d.events.push([at,kind]);
    }
    await save(fresh);
    db.list=fresh.list;
  }
  // Separate provider acceptance from evidence of display on the device.
  const checks=jobs.filter(([,p])=>p.testAt);
  if(checks.length){
    for(let attempt=0;attempt<2;attempt++){
      try{
        const fresh=await read();
        let dirty=false;
        for(const [device,payload] of checks){
          const d=fresh.list.find(x=>x.owner===device.owner&&x.sub.endpoint===device.sub.endpoint);
          if(!d||d.testResult?.at!==payload.testAt)continue;
          d.testResult.state=failed.some(([x,entry])=>x===device&&entry[1]===2)?'failed':'accepted';
          dirty=true;
        }
        if(dirty)await save(fresh);
        db.list=fresh.list;
        break;
      }catch(e){
        if(attempt===0&&e instanceof BlobPreconditionFailedError)continue;
        console.warn('Test status unavailable',errorCode(e));break;
      }
    }
  }
  stage('schedule');
  const next=nextTime(db.list);
  if(Number.isFinite(next))await wake(Math.max(now+1000,next<=now?now+30000:next),now);
  console.info('Reminder queue processed',{jobs:jobs.length,failed:failed.length});
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(process.env.VERCEL_ENV==='preview')return res.status(403).end();
  if(req.method==='GET'&&req.query?.health==='1'){
    const keys=JSON.parse(process.env.TEMUUL_PUSH_KEYS||'{}');
    const configured=Boolean(keys.privateKey&&keys.publicKey&&process.env.BLOB_READ_WRITE_TOKEN);
    return res.status(configured?200:503).json({sha:process.env.VERCEL_GIT_COMMIT_SHA,configured,publicKey:keys.publicKey});
  }
  if(req.method!=='POST')return res.status(405).end();
  const token=req.headers.authorization?.match(/^Bearer ([\w.-]{40,8192})$/)?.[1];
  if(!token)return res.status(401).end();
  if(!process.env.TEMUUL_PUSH_KEYS||!process.env.BLOB_READ_WRITE_TOKEN)return res.status(503).end();
  let stage='identity';
  try{
    const b=req.body||{};
    if(b.action==='tick'||b.action==='check')return await tick(token,res,b.action);
    if(!['subscribe','send','remove','test','later','testStatus'].includes(b.action))return res.status(400).end();
    const uid=await auth(token);
    if(!uid)return res.status(401).end();
    const who=b.action==='send'?await target(b,token,uid):uid;
    if(!who)return res.status(403).end();
    stage='read';
    const db=await read(),now=Date.now(),owner=digest(who);
    stage=b.action;
    const ok=()=>res.status(200).json({ok:true});
    const origin=origins.includes(req.headers.origin)?req.headers.origin:undefined;
    if(b.action==='testStatus'){
      const device=db.list.find(d=>d.owner===owner&&d.sub.endpoint===b.endpoint);
      if(!device)return res.status(410).end();
      return res.status(200).json({ok:true,result:device.testResult||null});
    }
    if(b.action==='subscribe'){
      if(!validSub(b.sub)||!Array.isArray(b.events)||b.events.length>200||
        b.events.some(pair=>!Array.isArray(pair)||pair.length!==2||!Number.isSafeInteger(pair[0])||![0,1].includes(pair[1])||Math.abs(pair[0]-now)>16*86400000))return res.status(400).end();
      const sub={endpoint:b.sub.endpoint,keys:{auth:b.sub.keys.auth,p256dh:b.sub.keys.p256dh}};
      const prev=db.list.find(d=>d.sub.endpoint===sub.endpoint);
      if(prev&&prev.owner!==owner)return res.status(409).end();
      const events=b.events.filter(([at])=>at>now).sort((a,b)=>a[0]-b[0]);
      const context=greetingContext(b.context,req.headers)??prev?.context;
      let greeting;
      try{greeting=greetingConfig(b.greeting,prev?.greeting,now,owner);}
      catch{return res.status(400).end();}
      const result=async()=>{
        let queued=true;
        try{await wake(nextTime(db.list));}
        catch(e){queued=false;console.error('Reminder scheduling failed',e.name);}
        return res.status(200).json({ok:true,queued,count:events.length,greetingAt:greeting?.at||null});
      };
      if(prev&&JSON.stringify(context)===JSON.stringify(prev.context)&&(!origin||origin===prev.origin)&&JSON.stringify(prev.sub.keys)===JSON.stringify(sub.keys)&&JSON.stringify(prev.greeting)===JSON.stringify(greeting)&&JSON.stringify(prev.events)===JSON.stringify(events)&&now-prev.updated<86400000)return result();
      db.list=db.list.filter(d=>d.sub.endpoint!==sub.endpoint&&now-d.updated<90*86400000);
      if(db.list.filter(d=>d.owner===owner).length>=6||db.list.length>=300)return res.status(429).end();
      db.list.push({...prev,owner,context,origin:origin||prev?.origin,sub,events,greeting,updated:now,seen:prev?.seen||{}});
      await save(db);return result();
    }
    if(b.action==='remove'){
      db.list=db.list.filter(d=>d.owner!==owner||d.sub.endpoint!==b.endpoint);await save(db);return ok();
    }
    if(b.action==='later'){
      const device=db.list.find(d=>d.owner===owner&&d.sub.endpoint===b.endpoint);
      if(!device)return res.status(410).end();
      if(now-(device.lastTest||0)<30000)return res.status(429).end();
      if(origin)device.origin=origin;
      device.testAt=now+20000;device.lastTest=now;
      device.testResult={at:device.testAt,state:'scheduled'};
      await save(db);
      await wake(device.testAt,now);
      return res.status(200).json({ok:true,at:device.testAt});
    }
    const test=b.action==='test';
    if(test&&b.endpoint&&!db.list.some(d=>d.owner===owner&&d.sub.endpoint===b.endpoint))return res.status(410).end();
    const mark=digest(test?'test':b.kind+b.id+b.event);
    const devices=db.list.filter(d=>d.owner===owner&&(!test||!b.endpoint||d.sub.endpoint===b.endpoint)&&now-d.updated<90*86400000&&now-(d.seen[mark]||0)>(test?12000:120000)&&(test||b.kind==='call'||now-(d.last||0)>1500));
    if(!devices.length)return test?res.status(429).end():ok();
    for(const d of devices){
      if(test&&origin&&b.endpoint===d.sub.endpoint)d.origin=origin;
      d.seen=Object.fromEntries(Object.entries(d.seen).filter(([,at])=>at>now-120000));
      d.seen[mark]=now;d.last=now;
    }
    await save(db);
    const world=['post','invite'].includes(b.kind);
    const payload=test?{body:'Туршилтын мэдэгдэл ирлээ',tag:'test',testAt:now,url:'/?world=inbox#world'}:{
      body:titles[b.kind],tag:'temuul-'+b.kind+'-'+b.id,call:b.kind==='call',url:world?'/?world='+(b.kind==='invite'?'arena':'social')+'&friend='+b.id+'#world':'/?call='+b.id+'#connections'};
    const sent=await Promise.all(devices.map(d=>deliver(d,payload)));
    if(devices.some(d=>d.expired)){
      const fresh=await read();
      fresh.list=fresh.list.filter(d=>!devices.some(v=>v.expired&&v.sub.endpoint===d.sub.endpoint));
      await save(fresh);
    }
    if(test&&!sent.some(Boolean))return res.status(devices.some(d=>d.expired)?410:502).end();
    return ok();
  }catch(e){
    const code=errorCode(e);
    console.error('Push operation failed',stage,code);
    return res.status(code==='conflict'?409:503).json({ok:false,stage,retryable:code==='conflict'});
  }
}
