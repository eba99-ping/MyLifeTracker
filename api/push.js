import {get,put} from '@vercel/blob';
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
async function read(){
  const blob=await get(registry,{access:'private',useCache:false});
  if(!blob)return {list:[]};
  if(blob.statusCode!==200)throw Error();
  return {list:await new Response(blob.stream).json(),etag:blob.blob.etag};
}
async function save(db){
  return put(registry,JSON.stringify(db.list),{access:'private',addRandomSuffix:false,...(db.etag?{ifMatch:db.etag}:{allowOverwrite:false})});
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
async function deliver(device,payload){
  const keys=JSON.parse(process.env.TEMUUL_PUSH_KEYS);
  try{
    await sendNotification(device.sub,JSON.stringify(payload),{vapidDetails:{subject:'https://temuul.vercel.app/contact',...keys},TTL:payload.call?60:900,urgency:'high',timeout:6500});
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
      stage='probe';
      await queue.send('temuul-reminders',{probe:payload.sha,at:Date.now()+5000},{delaySeconds:5,retentionSeconds:600,idempotencyKey:'probe-'+payload.sha});
    }
    return res.status(200).json({ok:true});
  }catch(e){
    const reason=String(e.name||'Error').replace(/[^a-zA-Z]/g,'').slice(0,60);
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
    idempotencyKey:'at-'+due
  });
}
// One future local-time greeting per device, independent of the planner horizon.
const greetings=[
  {hour:8,mn:[
    '☀️ Өглөөний мэнд! Сайхан амарсан уу? Өнөөдрийг тайван эхлээрэй.',
    '🌤️ Сайн унтав уу? Цонхоо онгойлгоод жаахан цэвэр агаар амьсгалах уу?',
    '🌱 Өглөөний мэнд! Өнөөдөр өөртөө ямар жижигхэн баяр бэлэглэх вэ?',
    '☀️ Сайхан амарсан уу? Өглөөний цайгаа тухтай уугаарай.',
    '🌼 Шинэ өглөөний мэнд! Өнөөдөр чамд нэг сайхан зүйл тохиолдоосой.',
    '🌤️ Өглөөний мэнд! Дуртай дуугаа тавиад өдрөө эхлүүлэх үү?',
    '☀️ Сайхан амарсан уу? Өнөөдөр яаралгүй, өөрийнхөө хэмнэлээр урагшлаарай.'
  ],en:[
    '☀️ Good morning! Did you sleep well? Take your time waking up.',
    '🌤️ Morning! How about a little fresh air by the window?',
    '🌱 Good morning! What small treat will you give yourself today?',
    '☀️ Sleep well? Enjoy a quiet moment with your breakfast.',
    '🌼 Good morning! I hope something lovely surprises you today.',
    '🌤️ Morning! How about starting the day with your favorite song?',
    '☀️ Rested up? Take today at your own pace.'
  ]},
  {hour:13,mn:[
    '🍲 Өдрийн мэнд! Хоолоо идсэн үү? Жаахан тухлаарай.',
    '🌿 Өдөр чинь хэр өнгөрч байна? Түр завсарлаад мөрөө суллаарай.',
    '💧 Өдрийн мэнд! Нэг аяга ус уугаад цааш үргэлжлүүлэх үү?',
    '☁️ Зав гарвал гадаа жаахан алхаарай. Үдээс хойших ажилд нь амжилт!',
    '🍎 Хоолоо идсэн үү? Өнөөдрийн хамгийн гоё мөч чинь юу байв?',
    '🌻 Өдрийн мэнд! Хэдхэн минут дуртай зүйлдээ зориулаарай.',
    '🌿 Өдөр чинь завгүй байна уу? Түр амсхийгээд нэг нэгээр нь хийгээрэй.'
  ],en:[
    '🍲 How about lunch? Take a little time to enjoy it.',
    '🌿 How is your day going? Pause and relax your shoulders.',
    '💧 Afternoon check-in! Time for a glass of water?',
    '☁️ Got a moment for a short walk? Have a lovely afternoon.',
    '🍎 Had lunch yet? What’s been the best part of your day so far?',
    '🌻 Good afternoon! Take a few minutes for something you love.',
    '🌿 Busy day? Take a breather, then one thing at a time.'
  ]},
  {hour:22,mn:[
    '🌙 Өнөөдөр их хичээлээ. Одоо тухтай амраарай. Сайхан зүүдлээрэй!',
    '✨ Унтахаасаа өмнө өнөөдрийн нэг сайхан мөчөө санаарай. Сайхан амраарай!',
    '🌙 Өнөөдөр ямар ч өдөр байсан, одоо амрах цаг. Сайхан нойрсоорой.',
    '💫 Маргааш дахиад уулзъя. Дулаахан хучаад сайхан амраарай!',
    '🌌 Өдрийн ажлаа түр орхиод өөртөө амрах зав гаргаарай. Сайхан зүүдлээрэй.',
    '🌙 Оройн мэнд! Утсаа түр тавиад тухтай амрах уу? Сайхан нойрсоорой.',
    '✨ Өнөөдөр хийсэн жижиг зүйлсээрээ ч бахархаарай. Сайхан амраарай!'
  ],en:[
    '🌙 You worked hard today. Rest easy and sweet dreams!',
    '✨ Think of one lovely moment from today. Sleep well!',
    '🌙 Whatever today brought, you can rest now. Good night.',
    '💫 See you tomorrow. Get cozy and sleep well!',
    '🌌 Leave the day’s work for tomorrow. Sweet dreams.',
    '🌙 Ready to put your phone down and get cozy? Good night!',
    '✨ Be proud of the little things you did today. Sleep well!'
  ]}
];
function localClock(zone){
  return new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
}
function wallTime(clock,ms){
  const parts=Object.fromEntries(clock.formatToParts(ms).map(p=>[p.type,+p.value]));
  return Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute);
}
function nextGreeting(zone,lang,now){
  const clock=localClock(zone),wall=wallTime(clock,now),day=Math.floor(wall/86400000);
  const next=greetings.findIndex(g=>g.hour>new Date(wall).getUTCHours());
  const slot=next<0?0:next,localDay=day+Number(next<0);
  const target=localDay*86400000+greetings[slot].hour*3600000;
  // Re-evaluate the target's offset across daylight-saving changes.
  let at=target;
  for(let i=0;i<3;i++){
    const delta=target-wallTime(clock,at);
    if(!delta)break;
    at+=delta;
  }
  return {zone,lang,slot,day:localDay,at};
}
function greetingConfig(options,previous,now){
  if(options===undefined)return previous;
  const {zone,lang,enabled}=options||{};
  if(typeof zone!=='string'||!zone||zone.length>80||!['mn','en'].includes(lang)||
    (enabled!==undefined&&typeof enabled!=='boolean'))throw Error('invalid greeting preferences');
  if(enabled===false||(enabled===undefined&&previous===null))return null;
  if(previous?.zone===zone)return {...previous,lang};
  return nextGreeting(zone,lang,now);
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
  const db=await read(),now=Date.now(),jobs=[];
  let changed=false;
  for(const d of db.list){
    const ready=d.events.filter(([at])=>at<=now);
    const test=d.testAt&&d.testAt<=now;
    const g=d.greeting;
    if(g&&g.at<=now){
      changed=true;
      const active=now-d.updated<90*86400000;
      d.greeting=active?nextGreeting(g.zone,g.lang,now):undefined;
      if(active&&now-g.at<30*60000){
        const pool=greetings[g.slot][g.lang];
        jobs.push([d,{tag:'greeting-'+g.day+'-'+g.slot,url:'/#today',body:pool[g.day%pool.length]},[g.at,3,g]]);
      }
    }
    if(!ready.length&&!test)continue;
    changed=true;
    d.events=d.events.filter(([at])=>at>now);
    if(test){
      if(d.testAt>now-180000)jobs.push([d,{tag:'test',url:'/?world=inbox#world',body:'Туршилтын мэдэгдэл ирлээ ✓'},[d.testAt,2]]);
      delete d.testAt;
    }
    for(const study of [0,1]){
      const latest=ready.filter(([at,kind])=>kind===study&&at>now-3600000).at(-1);
      if(latest)jobs.push([d,{tag:'reminder-'+latest[0]+'-'+study,url:study?'/#study':'/#today',body:study?'Хичээлийн сануулга':'Ажлын сануулга'},latest]);
    }
  }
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
  stage('schedule');
  const next=nextTime(db.list);
  if(Number.isFinite(next))await wake(Math.max(now+1000,next<=now?now+30000:next),now);
  console.info('Reminder queue processed',{jobs:jobs.length,failed:failed.length});
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method==='GET'&&req.query?.health==='1'){
    const keys=JSON.parse(process.env.TEMUUL_PUSH_KEYS||'{}');
    const configured=Boolean(keys.privateKey&&keys.publicKey&&process.env.BLOB_READ_WRITE_TOKEN);
    return res.status(configured?200:503).json({sha:process.env.VERCEL_GIT_COMMIT_SHA,configured,publicKey:keys.publicKey});
  }
  if(req.method!=='POST')return res.status(405).end();
  const token=req.headers.authorization?.match(/^Bearer ([\w.-]{40,8192})$/)?.[1];
  if(!token)return res.status(401).end();
  if(!process.env.TEMUUL_PUSH_KEYS||!process.env.BLOB_READ_WRITE_TOKEN)return res.status(503).end();
  try{
    const b=req.body||{};
    if(b.action==='tick'||b.action==='check')return await tick(token,res,b.action);
    if(!['subscribe','send','remove','test','later'].includes(b.action))return res.status(400).end();
    const uid=await auth(token);
    if(!uid)return res.status(401).end();
    const who=b.action==='send'?await target(b,token,uid):uid;
    if(!who)return res.status(403).end();
    const db=await read(),now=Date.now(),owner=digest(who);
    const ok=()=>res.status(200).json({ok:true});
    if(b.action==='subscribe'){
      if(!validSub(b.sub)||!Array.isArray(b.events)||b.events.length>200||
        b.events.some(pair=>!Array.isArray(pair)||pair.length!==2||!Number.isSafeInteger(pair[0])||![0,1].includes(pair[1])||Math.abs(pair[0]-now)>16*86400000))return res.status(400).end();
      const sub={endpoint:b.sub.endpoint,keys:{auth:b.sub.keys.auth,p256dh:b.sub.keys.p256dh}};
      const prev=db.list.find(d=>d.sub.endpoint===sub.endpoint);
      if(prev&&prev.owner!==owner)return res.status(409).end();
      const events=b.events.filter(([at])=>at>now).sort((a,b)=>a[0]-b[0]);
      let greeting;
      try{greeting=greetingConfig(b.greeting,prev?.greeting,now);}
      catch{return res.status(400).end();}
      const result=async()=>{
        let queued=true;
        try{await wake(nextTime(db.list));}
        catch(e){queued=false;console.error('Reminder scheduling failed',e.name);}
        return res.status(200).json({ok:true,queued,count:events.length,greetingAt:greeting?.at||null});
      };
      if(prev&&JSON.stringify(prev.greeting)===JSON.stringify(greeting)&&JSON.stringify(prev.events)===JSON.stringify(events)&&now-prev.updated<86400000)return result();
      db.list=db.list.filter(d=>d.sub.endpoint!==sub.endpoint&&now-d.updated<90*86400000);
      if(db.list.filter(d=>d.owner===owner).length>=6||db.list.length>=300)return res.status(429).end();
      db.list.push({...prev,owner,sub,events,greeting,updated:now,seen:prev?.seen||{}});
      await save(db);return result();
    }
    if(b.action==='remove'){
      db.list=db.list.filter(d=>d.owner!==owner||d.sub.endpoint!==b.endpoint);await save(db);return ok();
    }
    if(b.action==='later'){
      const device=db.list.find(d=>d.owner===owner&&d.sub.endpoint===b.endpoint);
      if(!device)return res.status(410).end();
      if(now-(device.lastTest||0)<30000)return res.status(429).end();
      device.testAt=now+20000;device.lastTest=now;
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
      d.seen=Object.fromEntries(Object.entries(d.seen).filter(([,at])=>at>now-120000));
      d.seen[mark]=now;d.last=now;
    }
    await save(db);
    const world=['post','invite'].includes(b.kind);
    const payload=test?{body:'Туршилтын мэдэгдэл ирлээ',tag:'test',url:'/?world=inbox#world'}:{
      body:titles[b.kind],tag:'temuul-'+b.kind+'-'+b.id,call:b.kind==='call',url:world?'/?world='+(b.kind==='invite'?'arena':'social')+'&friend='+b.id+'#world':'/?call='+b.id+'#connections'};
    const sent=await Promise.all(devices.map(d=>deliver(d,payload)));
    if(devices.some(d=>d.expired)){
      const fresh=await read();
      fresh.list=fresh.list.filter(d=>!devices.some(v=>v.expired&&v.sub.endpoint===d.sub.endpoint));
      await save(fresh);
    }
    if(test&&!sent.some(Boolean))return res.status(devices.some(d=>d.expired)?410:502).end();
    return ok();
  }catch(e){console.error('Push operation failed',e.name);return res.status(e.name==='BlobPreconditionFailedError'?409:503).json({ok:false});}
}
