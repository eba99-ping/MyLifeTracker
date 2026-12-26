import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const src=fs.readFileSync('api/push.js','utf8').replace(/^import .*;$/gm,'').replace('export default async function','async function').replace('export async function','async function');
let list=[],deliveries=[],actor='b',eventSender='a',status='active';
const queued=[];
const ctx=vm.createContext({console,Queue:class{async send(topic,body,options){queued.push({topic,body,options});}},URL,Date,AbortSignal,Response,createHash,process:{env:{TEMUUL_PUSH_KEYS:'{}',BLOB_READ_WRITE_TOKEN:'mock'}},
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
