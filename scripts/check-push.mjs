import {greetings} from '../greetings.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const src=fs.readFileSync('api/push.js','utf8').replace(/^import .*;$/gm,'').replace('export default async function','async function').replace('export async function','async function');
let list=[],deliveries=[],actor='b',eventSender='a',status='active';
const queued=[];
const ctx=vm.createContext({console,greetings,BlobPreconditionFailedError:class extends Error{},Queue:class{async send(topic,body,options){queued.push({topic,body,options});}},URL,Date,AbortSignal,Response,createHash,process:{env:{TEMUUL_PUSH_KEYS:'{}',BLOB_READ_WRITE_TOKEN:'mock'}},
  get:async()=>({statusCode:200,stream:JSON.stringify(list),blob:{etag:'tag'}}),
  put:async(_,body)=>{list=JSON.parse(body);},createRemoteJWKSet:()=>({}),
  jwtVerify:async()=>({payload:{workflow_ref:'eba99-ping/MyLifeTracker/.github/workflows/reminders.yml@refs/heads/main',event_name:'schedule'}}),
  sendNotification:async(_,body)=>deliveries.push(JSON.parse(body)),
  fetch:async url=>({ok:true,json:async()=>url.includes('lookup')?{users:[{localId:actor}]}:{fields:url.includes('messages/')?
    {sender:{stringValue:eventSender},createdAt:{timestampValue:new Date().toISOString()},text:{stringValue:'secret text'}}:
    {members:{arrayValue:{values:['a','b'].map(stringValue=>({stringValue}))}},status:{stringValue:status}}}})
});
vm.runInContext(src,ctx);
let result;
async function run(body,auth=true){
  const res={setHeader(){},status(n){this.code=n;return this;},json(value){result=value;},end(){}};
  await ctx.handler({body,method:'POST',headers:{origin:'https://my-life-tracker-seven.vercel.app',authorization:auth?'Bearer '+'a'.repeat(100):''}},res);
  return res.code;
}
const sub={endpoint:'https://web.push.apple.com/test',keys:{auth:'a'.repeat(22),p256dh:'b'.repeat(87)}};
const reg={action:'subscribe',sub,events:[[Date.now()+200000,1]]};
assert.equal(await run(reg,false),401);
assert.equal(await run({...reg,sub:{...sub,endpoint:'https://example.com/'}}),400);
assert.equal(await run(reg),200);
assert.equal(queued.length,1);assert.equal(queued[0].topic,'temuul-reminders');
assert.equal(list[0].greeting.version,2);
assert(!JSON.stringify(queued).includes(sub.endpoint));
assert.equal(await run({action:'later',endpoint:sub.endpoint}),200);
assert.equal(queued.at(-1).options.delaySeconds,20);
assert.equal(await run({action:'later',endpoint:sub.endpoint}),429);
assert.equal(await run({action:'test',endpoint:'invalid'}),410);
actor='a';
assert.equal(await run({action:'later',endpoint:sub.endpoint}),410);
const message={action:'send',kind:'message',id:'e'.repeat(32),event:'h'.repeat(20)};
status='closed';assert.equal(await run(message),403);status='active';
eventSender='b';assert.equal(await run(message),403);eventSender='a';
assert.equal(await run(message),200);await run(message);assert.equal(deliveries.length,1);
assert(!JSON.stringify(deliveries).includes('secret text'));
list[0].events[0][0]=Date.now()-100;
assert.equal(await run({action:'tick'}),200);await run({action:'tick'});
assert.equal(deliveries.length,2);assert.equal(deliveries[1].url,'/#study');
list[0].testAt=Date.now()-100;list[0].testResult.at=list[0].testAt;
await ctx.runDue();await ctx.runDue();assert.equal(deliveries.length,3);
assert.equal(deliveries.at(-1).tag,'test');
assert.equal(deliveries.at(-1).url,'/?world=inbox#world');
assert.equal(await run({action:'testStatus',endpoint:sub.endpoint}),410);
actor='b';
assert.equal(await run({action:'testStatus',endpoint:sub.endpoint}),200);
assert.equal(result.result.state,'accepted');
assert.equal(deliveries.at(-1).web_push,8030);
assert.equal(deliveries.at(-1).notification.navigate,'https://my-life-tracker-seven.vercel.app/?world=inbox#world');
assert.equal(await run({action:'test',endpoint:sub.endpoint}),200);
assert.equal(deliveries.at(-1).url,'/?world=inbox#world');
assert.equal(await run({action:'test',endpoint:sub.endpoint}),429);
assert.equal(await run({...reg,events:[]}),200);
assert.deepEqual(JSON.parse(JSON.stringify(list[0].events)),[]);
await ctx.runDue();assert.equal(deliveries.length,4);
actor='b';await run({action:'remove',endpoint:sub.endpoint});assert.equal(list.length,0);
console.log('PASS: mock push registration, participant checks, deduplication, generic payloads, reminder scheduling and unsubscribe');

let now=Date.parse('2026-09-01T23:50:00Z');
ctx.Date=class extends Date{static now(){return now;}};
const greeting={zone:'Asia/Ulaanbaatar',lang:'mn'};
const subscribe=(config)=>run({...reg,events:[],greeting:config});
assert.equal(await subscribe({zone:'invalid/zone',lang:'en'}),400);
assert.equal(await subscribe({...greeting,enabled:'false'}),400);
assert.equal(await subscribe(greeting),200);
const first=deliveries.length;
const stamp=()=>list[0].greeting.at;
const start=stamp();
assert.equal(list[0].greeting.slot,0);
assert.equal(await subscribe(undefined),200);
assert.equal(stamp(),start);
assert.equal(queued.at(-1).options.delaySeconds,(start-now)/1000);
const counts=new Set(),times=new Set(),users=new Set();
for(let n=0;n<365;n++){
  const slots=ctx.dailySlots('fixed',21000+n);
  counts.add(slots.length);
  assert.deepEqual(slots,ctx.dailySlots('fixed',21000+n));
  assert(slots.length===3||slots.length===4);
  assert.equal(slots[0].slot,0);assert.equal(slots[1].slot,1);assert.equal(slots.at(-1).slot,4);
  times.add(slots[0].minute);
  users.add(ctx.dailySlots('owner-'+n,21000)[0].minute);
  for(const item of slots){
    const bounds=greetings[item.slot];
    assert(item.minute>=bounds.start&&item.minute<bounds.end&&item.minute>=420&&item.minute<1380);
  }
}
assert.deepEqual([...counts].sort(),[3,4]);assert(times.size>90&&users.size>90);
const firstDay=list[0].greeting.day;
while(list[0].greeting.day===firstDay){
  const g=list[0].greeting;
  now=g.at;await ctx.runDue();
  const sent=deliveries.length;
  await ctx.runDue();assert.equal(deliveries.length,sent);
  assert(stamp()>now);
  const payload=deliveries.at(-1);
  assert.match(payload.body,/[А-Яа-я]/);
  assert.equal(payload.notification.title,greetings[g.slot].title.mn);
  assert.equal(payload.notification.navigate,'https://my-life-tracker-seven.vercel.app/#today');
}
assert([3,4].includes(deliveries.length-first));
now=stamp();await ctx.runDue();
assert.notEqual(deliveries.at(-1).body,deliveries[first].body);
const count=deliveries.length;
now=stamp()+31*60000;await ctx.runDue();assert.equal(deliveries.length,count);
await subscribe({...greeting,lang:'en'});
now=stamp();
const send=ctx.sendNotification;
ctx.sendNotification=async()=>{throw Object.assign(new Error(),{statusCode:503});};
await ctx.runDue();
assert.equal(queued.at(-1).options.delaySeconds,30);
ctx.sendNotification=send;
now+=30000;await ctx.runDue();
assert.doesNotMatch(deliveries.at(-1).body,/[А-Яа-я]/);
assert.equal(deliveries.length,count+1);
await subscribe({...greeting,enabled:false});await subscribe(greeting);
assert.equal(list[0].greeting,null);
now+=86400000;await ctx.runDue();
assert.equal(deliveries.length,count+1);
await subscribe({...greeting,enabled:true});
await subscribe({...greeting,zone:'Asia/Kathmandu'});
assert.equal(list[0].greeting.zone,'Asia/Kathmandu');
for(const start of ['2026-03-08T04:00Z','2026-11-01T03:00Z']){
  const g=ctx.nextGreeting('America/New_York','en',Date.parse(start));
  const local=ctx.wallTime(ctx.localClock(g.zone),g.at);
  assert.equal(local/60000%1440,ctx.dailySlots('',g.day)[0].minute);
}
delete list[0].greeting;
await ctx.runDue();
assert.equal(list[0].greeting.version,2);
assert.equal(list[0].greeting.zone,'Asia/Ulaanbaatar');
const base={owner:'hash',updated:now,context:{name:'Бат',pet:'Nomi'}};
const date='2026-09-02',day=Date.parse(date)/86400000;
const fixture={day,slot:0,zone:'Asia/Ulaanbaatar',lang:'mn'};
async function make(slot,fields,age=0){
  return ctx.composeGreeting({...base,updated:now-age,context:{...base.context,...fields}},{...fixture,slot},now);
}
assert.match((await make(0,{birthday:'09-02'})).title,/Төрсөн/);
assert.match((await make(0,{exams:[date]})).body,/шалгалт/);
assert.match((await make(4,{done:date})).body,/дуусга/);
assert.equal((await make(1,{},3*86400000)).url,'/#pet');
assert.equal(ctx.greetingContext({name:'someone@example.com',exams:['secret']},{}).name,'');
assert.equal(ctx.greetingContext({},{}).city,'');
const oldFetch=ctx.fetch;
ctx.fetch=async()=>({ok:true,json:async()=>({current:{time:now/1000,temperature_2m:-4,weather_code:0}})});
assert.match(await ctx.weather('ulaanbaatar','mn',now),/дулаахан/);
assert.equal(await ctx.weather('ulaanbaatar','mn',now+7200000),undefined);
ctx.fetch=oldFetch;
await run({action:'remove',endpoint:sub.endpoint});
assert.equal(list.length,0);
console.log('PASS: 365 days, random slots, recurring greetings, migration, retries, contexts, opt-out, travel and DST');
for(const lang of ['mn','en']){
  const all=greetings.flatMap(slot=>slot[lang]);
  assert.equal(new Set(all).size,210);
  assert(all.every(text=>text.length>0&&text.length<100));
}
assert(greetings[0].mn.some(text=>text.includes('дулаахан хувцаслаарай')));
assert(!fs.readFileSync('world.js','utf8').includes('greetingCard'));
console.log('PASS: automatic, setup-free greetings in both languages');

// Emulate private storage's compressed response for a realistic schedule.
// The storage adapter must never pass a weak tag or silently drop ifMatch.
const blobs=new Map();
let serial=0;
ctx.put=async(path,body,opts)=>{
  const old=blobs.get(path);
  if(old&&opts.allowOverwrite!==true&&opts.ifMatch!==old.etag)throw new ctx.BlobPreconditionFailedError();
  const record={body,etag:'"rev-'+(++serial)+'"'};
  blobs.set(path,record);
  return {etag:record.etag};
};
ctx.get=async(path,opts)=>{
  const entry=blobs.get(path);
  if(!entry)return null;
  const compressed=entry.body.length>1024&&opts.headers?.['Accept-Encoding']!=='identity';
  return {statusCode:200,stream:entry.body,blob:{etag:(compressed?'W/':'')+entry.etag}};
};
await ctx.checkRegistry('mock-release');
assert.equal(blobs.has('devices-v1.json'),false);
const large={...reg,events:Array.from({length:150},(_,i)=>[now+60000*(i+1),0]),greeting};
assert.equal(await run(large),200);
assert.equal(await run({action:'later',endpoint:sub.endpoint}),200);
assert.equal(await run({action:'test',endpoint:sub.endpoint}),200);
const stale=await ctx.read();
assert.equal(await run({...large,events:large.events.slice(1)}),200);
await assert.rejects(()=>ctx.save(stale),ctx.BlobPreconditionFailedError);
assert.equal((await ctx.read()).list[0].events.length,149);
const committed=serial;
ctx.get=async()=>({statusCode:200,stream:'[]',blob:{etag:'W/"123"'}});
await assert.rejects(()=>ctx.read(),/ETag/);
assert.equal(serial,committed);
console.log('PASS: full-size registry, immediate and delayed push, stale-write protection');

// A push can run with no open pages. It still needs to be visible.
const listeners={},shown=[],stored=[];
const worker=vm.createContext({
  self:{addEventListener:(name,fn)=>listeners[name]=fn,registration:{showNotification:async(title,data)=>shown.push({title,data})}},
  caches:{open:async()=>({put:async(_,res)=>stored.push(await res.json())})},
  clients:{matchAll:async()=>[]},URL,Response
});
vm.runInContext(fs.readFileSync('sw.js','utf8'),worker);
async function receive(payload){
  let done;listeners.push({data:{json:()=>payload},waitUntil:p=>{done=p;}});await done;
}
await receive(deliveries.find(p=>p.testAt));
assert.equal(stored.length,1);
const sample=deliveries.find(p=>p.greeting);
await receive(sample);
assert.equal(shown.at(-1).title,sample.notification.title);
assert.equal(shown.at(-1).data.body,sample.body);
assert.equal(shown.length,2);
await receive({url:'https://example.org/elsewhere',body:'x'});
assert.equal(shown.at(-1).data.data.url,'/#today');
console.log('PASS: push presentation with no window, local test receipt and safe navigation');
