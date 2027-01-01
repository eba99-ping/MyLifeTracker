const project='my-life-tracker-6c19b';
const key='AIzaSyD2IpjP7BGUikR5cc7L2DvW0PYbPPQTPNw';
export async function auth(token){
  const res=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(6000)});
  return res.ok?(await res.json()).users?.[0]?.localId:null;
}
export async function record(path,token,base="connections"){
  const r=await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${base}/${path}${base==="users"?"?mask.fieldPaths=profile.birthday":""}`,{headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(6000)});
  if(!r.ok)return {};
  return (await r.json()).fields||{};
}
