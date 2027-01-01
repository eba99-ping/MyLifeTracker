import {put} from '@vercel/blob';
import {Queue} from '@vercel/queue';
import {runDue} from './push.js';

const queue=new Queue();
export default queue.handleNodeCallback(async (job,metadata)=>{
  if(process.env.VERCEL_ENV==='preview')return;
  if(metadata.topicName!=='temuul-reminders'||!Number.isSafeInteger(job?.at))return;
  if(job.probe){
    if(job.probe===process.env.VERCEL_GIT_COMMIT_SHA){
      await put('queue-probe.json',JSON.stringify({sha:job.probe}),{access:'private',addRandomSuffix:false,allowOverwrite:true});
    }
    return;
  }
  await runDue();
},{retry:(_,meta)=>meta.deliveryCount>=5?{acknowledge:true}:{afterSeconds:Math.min(120,5*2**meta.deliveryCount)}});
