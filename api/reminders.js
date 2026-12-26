import {Queue} from '@vercel/queue';
import {runDue} from './push.js';

const queue=new Queue();
export default queue.handleNodeCallback(async (job,metadata)=>{
  if(metadata.topicName!=='temuul-reminders'||!Number.isSafeInteger(job?.at))return;
  await runDue();
},{retry:(_,meta)=>meta.deliveryCount>=5?{acknowledge:true}:{afterSeconds:Math.min(120,5*2**meta.deliveryCount)}});
