import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const src=fs.readFileSync('api/push.js','utf8').replace(/^import .*;$/gm,'').replace('export default async function','async function').replace('export async function','async function');
let list=[],deliveries=[],actor='b',eventSender='a',status='active';
const queued=[];
const ctx=vm.createContext({console,BlobPreconditionFailedError:class extends Error{},Queue:class{async send(topic,body,options){queued.push({topic,body,options});}},URL,Date,AbortSignal,Response,createHash,process:{env:{TEMUUL_PUSH_KEYS:'{}',BLOB_READ_WRITE_TOKEN:'mock'}},
  get:async()=>({statusCode:200,stream:JSON.stringify(list),blob:{etag:'tag'}}),
  put:async(_,body)=>{list=JSON.parse(body);},createRemoteJWKSet:()=>({}),
  jwtVerify:async()=>({payload:{workflow_ref:'eba99-ping/MyLifeTracker/.github/workflows/reminders.yml@refs/heads/main',event_name:'schedule'}}),
  sendNotification:async(_,body)=>deliveries.push(JSON.parse(body)),
  fetch:async url=>({ok:true,json:async()=>url.includes('lookup')?{users:[{localId:actor}]}:{fields:url.includes('messages/')?
    {sender:{stringValue:eventSender},createdAt:{timestampValue:new Date().toISOString()},text:{stringValue:'secret text'}}:
    {members:{arrayValue:{values:['a','b'].map(stringValue=>({stringValue}))}},status:{stringValue:status}}}})
});
vm.runInContext(src,ctx);
async function run(body,auth=true){
  const res={setHeader(){},status(n){this.code=n;return this;},json(){},end(){}};
  await ctx.handler({body,method:'POST',headers:{authorization:auth?'Bearer '+'a'.repeat(100):''}},res);
  return res.code;
}
const sub={endpoint:'https://web.push.apple.com/test',keys:{auth:'a'.repeat(22),p256dh:'b'.repeat(87)}};
const reg={action:'subscribe',sub,events:[[Date.now()+200000,1]]};
assert.equal(await run(reg,false),401);
assert.equal(await run({...reg,sub:{...sub,endpoint:'https://example.com/'}}),400);
assert.equal(await run(reg),200);
assert.equal(queued.length,1);assert.equal(queued[0].topic,'temuul-reminders');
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
list[0].testAt=Date.now()-100;
await ctx.runDue();await ctx.runDue();assert.equal(deliveries.length,3);
assert.equal(deliveries.at(-1).tag,'test');
assert.equal(deliveries.at(-1).url,'/?world=inbox#world');
actor='b';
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
const slot=()=>new Date(list[0].greeting.at).toISOString();
assert.equal(slot(),'2026-09-02T00:00:00.000Z');
assert.equal(queued.at(-1).options.delaySeconds,600);
assert.equal(await subscribe(undefined),200);
const first=deliveries.length;
for(const [n,iso] of ['05','14'].entries()){
  now=list[0].greeting.at;
  await ctx.runDue();await ctx.runDue();
  assert.equal(deliveries.length,first+n+1);
  assert.match(deliveries.at(-1).body,/[А-Яа-я]/);
  assert.equal(slot(),'2026-09-02T'+iso+':00:00.000Z');
}
now=list[0].greeting.at;
await ctx.runDue();
assert.equal(slot(),'2026-09-03T00:00:00.000Z');
assert.equal(deliveries.length,first+3);
now=list[0].greeting.at;
await ctx.runDue();
assert.notEqual(deliveries.at(-1).body,deliveries[first].body);
const count=deliveries.length;
now=list[0].greeting.at+31*60000;
await ctx.runDue();
assert.equal(deliveries.length,count);
assert.equal(slot(),'2026-09-03T14:00:00.000Z');
await subscribe({...greeting,lang:'en'});
now=list[0].greeting.at;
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
assert.equal(slot(),'2026-09-05T00:00:00.000Z');
await subscribe({...greeting,zone:'Asia/Kathmandu'});
assert.equal(slot(),'2026-09-04T16:15:00.000Z');
for(const [start,due] of [['2026-03-08T04:00Z','2026-03-08T12:00Z'],['2026-11-01T03:00Z','2026-11-01T13:00Z']]){
  assert.equal(ctx.nextGreeting('America/New_York','en',Date.parse(start)).at,Date.parse(due));
}
await run({action:'remove',endpoint:sub.endpoint});
assert.equal(list.length,0);
console.log('PASS: recurring greetings, stale slots, retries, opt-out, translation, travel and DST');

const pools=vm.runInContext('greetings',ctx);
for(const lang of ['mn','en']){
  const all=pools.flatMap(slot=>slot[lang]);
  assert.equal(new Set(all).size,36);
  assert(all.every(text=>text.length>0&&text.length<100));
}
assert(pools[0].mn.some(text=>text.includes('дулаахан хувцаслаарай')));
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
