import {get,put} from '@vercel/blob';
import {sendNotification} from 'web-push';
import {createRemoteJWKSet,jwtVerify} from 'jose';
import {createHash} from 'node:crypto';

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
    const u=new URL(sub.endpoint);
    return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.hash&&sub.endpoint.length<2000&&
      ['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','push.services.mozilla.com'].includes(u.hostname)&&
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
    if([404,410].includes(e.statusCode))device.expired=true;
    return false;
  }
}
async function tick(token,res){
  let payload;
  try{
    ({payload}=await jwtVerify(token,jwks,{issuer:github,audience:'temuul-push',algorithms:['RS256']}));
  }catch{return res.status(401).end();}
  if(payload.workflow_ref!=='eba99-ping/MyLifeTracker/.github/workflows/reminders.yml@refs/heads/main'||!['schedule','workflow_dispatch'].includes(payload.event_name))return res.status(403).end();
  const db=await read(),now=Date.now(),jobs=[];
  for(const d of db.list){
    const due=d.events.filter(([at])=>at<=now&&at>now-3600000);
    if(!due.length)continue;
    d.events=d.events.filter(([at])=>at>now);
    const study=due.at(-1)[1];
    jobs.push([d,{tag:'reminder-'+due.at(-1)[0],url:study?'/#study':'/#today',body:study?'Хичээлийн сануулга':'Ажлын сануулга'}]);
  }
  if(jobs.length){
    await save(db);
    await Promise.all(jobs.map(([d,p])=>deliver(d,p)));
  }
  return res.status(200).json({ok:true});
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).end();
  const token=req.headers.authorization?.match(/^Bearer ([\w.-]{40,8192})$/)?.[1];
  if(!token)return res.status(401).end();
  if(!process.env.TEMUUL_PUSH_KEYS||!process.env.BLOB_READ_WRITE_TOKEN)return res.status(503).end();
  try{
    const b=req.body||{};
    if(b.action==='tick')return await tick(token,res);
    if(!['subscribe','send','remove','test'].includes(b.action))return res.status(400).end();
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
      const events=b.events.filter(([at])=>at>now);
      if(prev&&JSON.stringify(prev.events)===JSON.stringify(events)&&now-prev.updated<86400000)return ok();
      db.list=db.list.filter(d=>d.sub.endpoint!==sub.endpoint&&now-d.updated<90*86400000);
      if(db.list.filter(d=>d.owner===owner).length>=6||db.list.length>=300)return res.status(429).end();
      db.list.push({owner,sub,events,updated:now,seen:prev?.seen||{}});
      await save(db);return ok();
    }
    if(b.action==='remove'){
      db.list=db.list.filter(d=>d.owner!==owner||d.sub.endpoint!==b.endpoint);await save(db);return ok();
    }
    const test=b.action==='test',mark=digest(test?'test':b.kind+b.id+b.event);
    const devices=db.list.filter(d=>d.owner===owner&&now-d.updated<90*86400000&&now-(d.seen[mark]||0)>(test?12000:120000)&&now-(d.last||0)>(b.kind==='call'?1000:4000));
    if(!devices.length)return test?res.status(429).end():ok();
    for(const d of devices){
      d.seen=Object.fromEntries(Object.entries(d.seen).filter(([,at])=>at>now-120000));
      d.seen[mark]=now;d.last=now;
    }
    await save(db);
    const world=['post','invite'].includes(b.kind);
    const payload=test?{body:'Туршилтын мэдэгдэл ирлээ',tag:'test',url:'/#world'}:{
      body:titles[b.kind],tag:'temuul-'+b.kind+'-'+b.id,call:b.kind==='call',url:world?'/?world='+(b.kind==='invite'?'arena':'social')+'&friend='+b.id+'#world':'/?call='+b.id+'#connections'};
    const sent=await Promise.all(devices.map(d=>deliver(d,payload)));
    if(devices.some(d=>d.expired)){
      const fresh=await read();
      fresh.list=fresh.list.filter(d=>!devices.some(v=>v.expired&&v.sub.endpoint===d.sub.endpoint));
      await save(fresh);
    }
    if(test&&!sent.some(Boolean))return res.status(502).end();
    return ok();
  }catch{return res.status(503).json({ok:false});}
}
