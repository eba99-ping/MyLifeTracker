// Month/day keys, local to the account. Reviewed dates only. See RELEASE-4.md.
export function calendar(now,zone,birthday=''){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));
  const {year,month,day}=parts,date=year+'-'+month+'-'+day,md=month+'-'+day;
  const feasts=[];
  if(md===birthday)feasts.push('birthday');
  if(md==='12-31'||md==='01-01')feasts.push('newyear');
  if(month==='07'&&+day>=11&&+day<=15)feasts.push('naadam');
  const first={'2026':'02-18','2027':'02-07'}[year];
  if(first&&date>=year+'-'+first&&Date.parse(date)-Date.parse(year+'-'+first)<3*86400000)feasts.push('lunar');
  return {date,feasts,yearFor:k=>k==='newyear'&&md==='12-31'?String(+year+1):year};
}
export function visitDay(record,now,zone,birthday){
  const cal=calendar(now,zone,birthday);
  record.zone=zone;
  if(!record.days.includes(cal.date)&&record.days.length<100&&(!record.last||now-record.last>=3600000)){
    record.days.push(cal.date);record.last=now;
  }
  if(record.days.length>=100)cal.feasts.push('hundred');
  for(const item of cal.feasts){
    const id=item+'-'+(item==='hundred'?'once':cal.yearFor(item));
    if(!record.prizes[id])record.prizes[id]={item,at:now};
  }
  return cal.date;
}
export const landscape=raw=>{
  const result={};
  for(const name of ['trees','school','land','house','garden','streak'])result[name]=Math.max(0,Math.min(({house:4,streak:3,trees:11,garden:7,school:10,land:2})[name],Math.trunc(raw?.[name])||0));
  result.roof=['indigo','sage','rust'].includes(raw?.roof)?raw.roof:'indigo';
  result.theme=['steppe','winter','sunset','auto'].includes(raw?.theme)?raw.theme:'auto';
  for(let i=0;i<8;i++)if(['pine','flowers','stone','lantern'].includes(raw?.['pos'+i]))result['pos'+i]=raw['pos'+i];
  return result;
};
export function give(record,gift){
  if(record.gifts[gift.id])return record.gifts[gift.id];
  if(Object.keys(record.gifts).length>=3000)throw Error('limit');
  record.gifts[gift.id]=gift;return gift;
}
