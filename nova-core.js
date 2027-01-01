/* Deterministic data helpers shared by the offline client and tests. */
globalThis.TemuulNovaCore=(()=>{
  const keys=['order','trees','school','house','land','garden','streak','theme','gift','roof','pos0','pos1','pos2','pos3','pos4','pos5','pos6','pos7'];
  const counts=['trees','school','house','land','garden','streak'];
  const widgets=['island','progress','action','tasks','classes','pet','focus','streak','goals','money','journal','weather','motivation'];
  const fields=[...keys,...widgets.flatMap(w=>[w+'Size',w+'Hide'])];
  const valid=(k,v)=> k==='order'?Array.isArray(v)&&v.length===widgets.length&&new Set(v).size===v.length&&v.every(x=>widgets.includes(x)):
    counts.includes(k)?Number.isInteger(v)&&v>=0&&v<=10000:
    k.endsWith('Size')?['s','m','l'].includes(v):k.endsWith('Hide')?typeof v==='boolean':
    k.startsWith('pos')?['pine','lantern','flowers','stone',''].includes(v):
    k==='gift'?['','birthday','lunar','newyear','naadam','hundred','rose','moon','leaf'].includes(v):
    k==='theme'?['auto','sunset','winter','steppe'].includes(v):['indigo','rust','sage'].includes(v);
  function merge(a={},b={}){
    const out={};
    for(const key of fields){
      for(const x of [a?.[key],b?.[key]]){
        if(!x||!valid(key,x.v)||!Number.isSafeInteger(x.t)||typeof x.id!=='string'||x.id.length>80)continue;
        const old=out[key];
        if(!old||(counts.includes(key)&&old.v!==x.v?x.v>old.v:x.t>old.t||x.t===old.t&&x.id>old.id))out[key]={t:x.t,id:x.id,v:x.v};
      }
    }
    return out;
  }
  function progress({state,pet,streak,focus}){
    const awards=Object.keys(pet.economy?.earnings||{});
    const count=kind=>awards.filter(k=>k.startsWith(kind+':')).length;
    const m=state.money;
    const done=state.tasks.reduce((n,t)=>n+Object.values(t.doneDates||{}).filter(Boolean).length,0);
    return {trees:Math.max(done,count('task')),school:Math.max(focus.sessions.length,count('focus'))+Math.max(state.study.assignments.filter(x=>x.done).length,count('assignment')),
      house:m.savingsGoal>0?Math.min(4,Math.floor(4*(m.savedAmount||0)/m.savingsGoal)):0,
      land:Math.max(state.goals.filter(g=>g.completed).length,count('goal')),garden:Object.keys(state.journal).length,streak};
  }
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  const slot=(start,periods)=>periods.reduce((a,b)=>Math.abs(minutes(start)-minutes(b.start))<Math.abs(minutes(start)-minutes(a.start))?b:a).id;
  function errors(rows,existing){
    const time=/^([01]\d|2[0-3]):[0-5]\d$/;
    return rows.map((r,i)=>{
      if(!r.subject?.trim()||!Number.isInteger(r.day)||r.day<1||r.day>7||!time.test(r.start)||!time.test(r.end)||r.start>=r.end)return 'missing';
      const conflicts=x=>r.start<x.end&&r.end>x.start||!!(r.period&&x.period===r.period);
      if(rows.some((x,j)=>i!==j&&r.day===x.day&&conflicts(x))||existing.some(x=>x.days.includes(r.day)&&conflicts(x)))return 'conflict';
      return '';
    });
  }
  return {merge,progress,widgets,errors,slot};
})();
