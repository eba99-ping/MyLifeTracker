import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import '../nova-core.js';
import {calendar,landscape,give,visitDay} from '../calendar.js';

const C=TemuulNovaCore;
const field=(v,t,id='a')=>({v,t,id});
const local={pos2:field('pine',10),tasksHide:field(true,6),house:field(4,2)};
const remote={pos2:field('',11),tasksSize:field('m',10),house:field(1,8),order:field([],40)};
const merged=C.merge(local,remote);
assert.deepEqual(merged,C.merge(remote,local));
assert.deepEqual(C.merge(merged,local),merged);
assert.equal(merged.pos2.v,'');
assert.equal(merged.house.v,4);
assert.equal(merged.tasksHide.v,true);assert.equal(merged.tasksSize.v,'m');
assert(!merged.order);
assert.equal(C.merge({pos0:field('<svg>',1)}).pos0,undefined);
const example={state:{tasks:[{doneDates:{d:true}}],goals:[{completed:true}],study:{assignments:[{done:true}]},money:{savingsGoal:10,savedAmount:10},journal:{d:{body:'secret'}}},focus:{sessions:[{}]},pet:{economy:{earnings:{'task:a:d':{at:10}}}},streak:2};
assert.deepEqual(C.progress(example),{trees:1,school:2,land:1,house:4,garden:1,streak:2});
assert.equal(C.widgets.length,13);
const a={subject:'Math',day:1,start:'08:00',end:'08:45'};
assert.deepEqual(C.errors([a],[]),['']);
assert.deepEqual(C.errors([a,{...a,start:'08:30',end:'09:00'}],[]),['conflict','conflict']);
assert.deepEqual(C.errors([a],[{...a,days:[1]}]),['conflict']);
assert.deepEqual(C.errors([{...a,day:0}],[]),['missing']);
assert.equal(C.slot('08:05',[{id:1,start:'08:00'},{id:2,start:'08:55'}]),1);
const yearEnd=Date.parse('2026-12-31T16:02:00Z'),zone='Asia/Ulaanbaatar';
assert.equal(calendar(yearEnd,zone).date,'2027-01-01');
assert(calendar(Date.parse('2027-02-07T03:00Z'),zone).feasts.includes('lunar'));
assert(!calendar(Date.parse('2030-02-07T03:00Z'),zone).feasts.includes('lunar'));
const rec={days:[],prizes:{}};
for(let i=0;i<105;i++)for(let j=0;j<4;j++)visitDay(rec,yearEnd+(i-1)*86400000,zone,'01-01');
assert.equal(rec.days.length,100);
assert.equal(Object.keys(rec.prizes).filter(k=>k.startsWith('newyear')).length,1);
assert(rec.prizes['hundred-once']&&rec.prizes['birthday-2027']);
assert(!JSON.stringify(landscape({...example,profile:'secret',pos1:'<a>'})).includes('secret'));
console.log('PASS: progress, per-field offline merge, removal, 13 widgets, privacy, timetable conflicts, timezone, annual and 100-day rewards');

// Run the actual API with a compare-and-swap Blob store and two isolated Firebase identities.
const source=f=>fs.readFileSync(f,'utf8').replace(/^import .*;$/gm,'').replace('export default async function','async function');
const blobs=new Map();
let actor='one',active=true;
class Conflict extends Error{}
const env=vm.createContext({console,createHash,landscape,give,visitDay,Response,Intl,Date,BlobPreconditionFailedError:Conflict,
  process:{env:{BLOB_READ_WRITE_TOKEN:'test',VERCEL_ENV:'test'}},
  auth:async token=>token.length===40?actor:null,record:async()=>({members:{arrayValue:{values:['one','two'].map(stringValue=>({stringValue}))}},status:{stringValue:active?'active':'blocked'}}),
  get:async path=>{const row=blobs.get(path);return row?{blob:{etag:row.etag},stream:new Response(row.body).body,statusCode:200}:null},
  put:async (path,body,options)=>{
    const current=blobs.get(path);
    if(current?.etag!==options.ifMatch)throw new Conflict();
    blobs.set(path,{body,etag:String(1+Number(current?.etag||0))});
  }});
vm.runInContext(source('api/island.js'),env);
async function run(body,token='x'.repeat(40),context=env){
  const res={setHeader(){},status(n){this.statusCode=n;return this},json(v){this.result=v}};
  await context.handler({method:'POST',headers:{authorization:'Bearer '+token},body},res);
  return {status:res.statusCode,...res.result};
}
const send={action:'send',friend:'a'.repeat(32),item:'rose'};
assert.equal((await run(send,'bad')).status,401);
active=false;assert.equal((await run(send)).status,403);active=true;
const gifts=await Promise.all([run(send),run(send),run({...send,item:'leaf'})]);
assert(gifts.every(g=>g.status===200));
assert.equal(new Set(gifts.map(g=>g.gift.item)).size,1);
await run({action:'share',scene:{...example,trees:7,room:'private'}});
actor='two';
const shared=await run({...send,action:'visit'});assert.equal(shared.scene.trees,7);assert(!shared.scene.room);
const book=await run({action:'status'});
assert.equal(Object.keys(book.gifts).length,1);const id=Object.keys(book.gifts)[0];
await Promise.all([run({action:'open',id}),run({action:'open',id})]);
const final=await run({action:'status'});
assert.equal(Object.keys(final.prizes).filter(k=>k.startsWith('gift-')).length,1);
actor='one';await run({action:'share',scene:null});actor='two';
assert.equal((await run({...send,action:'visit'})).scene,null);
console.log('PASS: isolated island API rejects non-friends, concurrent sends and opens give one item, sharing is revocable');
const ai=vm.createContext({process:{env:{GEMINI_API_KEY:'fixture'}},auth:async()=>true,GoogleGenAI:class{models={generateContent:async()=>({text:JSON.stringify([{subject:'Math',day:10,period:4}])})}}});
vm.runInContext(source('api/timetable.js'),ai);
assert.equal((await run({image:'junk'},undefined,ai)).status,400);
const rows=(await run({image:'/9j/AAAA'},undefined,ai)).rows;
assert.equal(rows[0].day,0);assert.equal(rows[0].teacher,'');assert.equal(rows[0].uncertain,true);
console.log('PASS: mocked Gemini import rejects malformed input and preserves unknown fields');
const sw=fs.readFileSync('sw.js','utf8');
const shell=vm.runInNewContext(sw.match(/const APP_SHELL = (\[.*?\]);/)[1]);
for(const asset of shell)if(asset!=='/')assert(fs.existsSync(asset.slice(1).split('?')[0]),asset);
console.log('PASS: all '+shell.length+' offline shell paths exist');
const html=fs.readFileSync('index.html','utf8');
const toolsPage=html.split('id="page-tools"')[1].split('</section>')[0];
const destinations=[...toolsPage.matchAll(/data-open-tool="([^"]+)"/g)].map(x=>x[1]);
assert.deepEqual(destinations,['study','pet','games','goals','focus','habits','insights','journal','money','connections','ai']);
for(const id of destinations)assert(html.includes('id="page-'+id+'"'));
assert.equal((toolsPage.match(/class="tool-card-icon"/g)||[]).length,destinations.length);
assert.equal((toolsPage.match(/class="tool-stat"/g)||[]).length,destinations.length);
console.log('PASS: 11 Tools destinations with icons and status labels');
