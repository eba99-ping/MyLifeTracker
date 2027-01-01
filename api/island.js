import {get,put,BlobPreconditionFailedError} from '@vercel/blob';
import {auth,record} from '../identity.js';
import {landscape,give,visitDay} from '../calendar.js';
import {createHash} from 'node:crypto';

const hash=s=>createHash('sha256').update(s).digest('hex');
const namespace=()=>process.env.VERCEL_ENV==='production'?'nova':'nova-preview';
const pathFor=uid=>namespace()+'/'+hash(uid)+'.json';
const empty=()=>({days:[],prizes:{},gifts:{},sent:{},island:null});
async function read(uid){
  const b=await get(pathFor(uid),{access:'private',useCache:false,headers:{'Accept-Encoding':'identity'}});
  if(!b)return {state:empty()};
  if(b.statusCode!==200||!b.blob.etag||b.blob.etag.startsWith('W/'))throw Error('read');
  return {state:await new Response(b.stream).json(),etag:b.blob.etag};
}
async function update(uid,fn){
  for(let i=0;i<6;i++){
    const {state,etag}=await read(uid),before=JSON.stringify(state);
    fn(state);
    const body=JSON.stringify(state);
    if(before===body)return state;
    try{
      await put(pathFor(uid),body,{access:'private',addRandomSuffix:false,...(etag?{ifMatch:etag}:{allowOverwrite:false})});
      return state;
    }catch(e){
      if(!(e instanceof BlobPreconditionFailedError)&&!/already exists|precondition|if-match/i.test(e.message))throw e;
    }
  }
  throw Error('busy');
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','private,no-store');
  const fail=n=>res.status(n).json({error:n});
  if(req.method!=='POST')return fail(405);
  if(process.env.VERCEL_ENV==='preview'||!process.env.BLOB_READ_WRITE_TOKEN)return fail(503);
  const token=req.headers.authorization?.match(/^Bearer (\S{20,4096})$/)?.[1];
  if(!token)return fail(401);
  const {action,zone='Asia/Ulaanbaatar',friend,item,id,scene}=req.body||{};
  const now=Date.now();
  try{
    const uid=await auth(token);if(!uid)return fail(401);
    if(typeof zone!=='string'||zone.length>64)return fail(400);
    try{new Intl.DateTimeFormat('en',{timeZone:zone})}catch{return fail(400)}
    if(action==='send'||action==='visit'){
      if(typeof friend!=='string'||!/^[0-9a-f]{32}$/.test(friend))return fail(400);
      const link=await record(friend,token),members=link.members?.arrayValue?.values?.map(v=>v.stringValue)||[];
      const peer=members.find(x=>x!==uid);
      if(link.status?.stringValue!=='active'||members.length!==2||!peer||!members.includes(uid))return fail(403);
      if(action==='visit')return res.status(200).json({scene:(await read(peer)).state.island});
      if(!['rose','moon','leaf'].includes(item))return fail(400);
      // One free decorative gift per pair and UTC day. Reserve before delivery.
      const day=Math.floor(now/86400000),key=hash(uid+'|'+peer+'|'+day);
      const state=await update(uid,s=>{
        if(s.sent[key])return;
        if(Object.values(s.sent).filter(g=>Math.floor(g.at/86400000)===day).length>=12)throw Error('limit');
        s.sent[key]={id:key,friend,item,at:now};
      });
      const gift=state.sent[key];
      await update(peer,s=>give(s,gift));
      await update(uid,s=>{s.sent[key].delivered=true});
      return res.status(200).json({gift});
    }
    if(!['status','open','share'].includes(action))return fail(400);
    if(action==='open'&&(typeof id!=='string'||!/^[0-9a-f]{64}$/.test(id)))return fail(400);
    let birthday='';
    if(action==='status'){
      const tracker=await record(uid+'/data/tracker',token,'users');
      birthday=tracker.profile?.mapValue?.fields?.birthday?.stringValue||'';
    }
    const state=await update(uid,s=>{
      if(action==='status')visitDay(s,now,zone,birthday);
      if(action==='share')s.island=scene?landscape(scene):null;
      if(action==='open'&&s.gifts[id]&&!s.gifts[id].opened){
        s.gifts[id].opened=now;
        s.prizes['gift-'+id]={item:s.gifts[id].item,at:now};
      }
    });
    const {prizes,gifts,sent,island,days}=state;
    return res.status(200).json({prizes,gifts,sent,shared:!!island,days:days.length});
  }catch(e){return fail(e.message==='limit'?429:503)}
}
