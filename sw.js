const CACHE = 'temuul-v4.0.0-p3';
const APP_SHELL = ['/calendar.js?v=4.0.0','/nova.css?v=4.0.0','/nova-core.js?v=4.0.0','/nova.js?v=4.0.0','/study-import.js?v=4.0.0','/island.js?v=4.0.0','/festival.js?v=4.0.0','/world-core.js?v=4.0.0','/world.js?v=4.0.0','/world.css?v=4.0.0','/', '/index.html', '/redesign.css?v=4.0.0', '/motion.css?v=4.0.0', '/launch.css?v=4.0.0', '/growth.css?v=4.0.0', '/locale.js?v=4.0.0', '/growth-core.js?v=4.0.0', '/pet-pixel.js?v=4.0.0', '/pet-motion.css?v=4.0.0', '/coach.css?v=4.0.0', '/daily-plus.css?v=4.0.0', '/daily-plus.js?v=4.0.0', '/connections.js?v=4.0.0', '/voice.js?v=4.0.0', '/games.css?v=4.0.0', '/games.js?v=4.0.0', '/games-core.js?v=4.0.0', '/games-extra.js?v=4.0.0', '/manifest.json', '/favicon.svg?v=4.0.0', '/temuul-mark.png?v=4.0.0', '/icon-192.png?v=4.0.0', '/icon-512.png?v=4.0.0', '/icon-maskable-512.png?v=4.0.0', '/apple-touch-icon.png?v=4.0.0', '/fcm_setup.js', '/fcm_setup.js?v=4.0.0'];

self.addEventListener('notificationclick',event => {
  event.notification.close();
  const data = event.notification.data||{};
  event.waitUntil((async()=>{
    const windows = await clients.matchAll({type:'window',includeUncontrolled:true});
    if(event.action==='snooze'){
      const open = windows.find(client=>new URL(client.url).origin===self.location.origin);
      if(open){
        open.postMessage({type:'REMINDER_ACTION',action:'snooze',eventId:data.eventId||''});
        return open.focus();
      }
      return clients.openWindow(`/?reminderAction=snooze&event=${encodeURIComponent(data.eventId||'')}#today`);
    }
    const target = data.url||'/#today';
    const open = windows.find(client=>new URL(client.url).origin===self.location.origin);
    if(open){
      if('navigate' in open) await open.navigate(target);
      return open.focus();
    }
    return clients.openWindow(target);
  })());
});

self.addEventListener('push',event=>{
  let item={};
  try{item=event.data.json();}catch{}
  const url=typeof item?.url==='string'&&/^\/(?:\?(?:world=inbox|(?:call|world=(?:arena|social)&friend)=[a-f0-9]{32}))?#(?:today|study|pet|connections|world)$/.test(item.url)?item.url:'/#today';
  const testAt=item?.tag==='test'&&Number.isSafeInteger(item.testAt)?item.testAt:0;
  const shown=self.registration.showNotification(String(item?.title||'Тэмүүл').slice(0,70),{
    body:String(item?.body||'Шинэ мэдэгдэл').slice(0,100),icon:'/icon-192.png',badge:'/icon-192.png',
    tag:testAt?'test-'+testAt:String(item?.tag||'temuul'),silent:false,data:{url,testAt}
  });
  event.waitUntil(shown.then(async()=>{
    // Record only the test timestamp, never text or an endpoint. There may be no open page.
    if(testAt){
      try{
        const cache=await caches.open('push-test-v1');
        await cache.put('/.push-test',new Response(JSON.stringify({at:testAt,shownAt:Date.now()})));
      }catch{}
    }
    const windows=await clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of windows)client.postMessage({type:'PUSH_SHOWN',tag:item?.tag,testAt});
  }));
});

self.addEventListener('install',event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate',event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('temuul-v') && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch',event => {
  const {request} = event;
  const url = new URL(request.url);
  if(request.method !== 'GET' || url.origin !== self.location.origin) return;
  if(/^\/admin(?:\.html)?\/?$/.test(url.pathname)){
    event.respondWith(fetch(event.request,{cache:'no-store'}));return;
  }
  if(request.mode === 'navigate'){
    if(url.pathname !== '/' && url.pathname !== '/index.html') return;
    event.respondWith((async()=>{
      const offlineShell = () => caches.open(CACHE).then(cache => cache.match('/')).catch(() => null);
      try{
        const response = await fetch(request);
        return response.status >= 500 ? await offlineShell() || response : response;
      }catch{
        return await offlineShell() || Response.error();
      }
    })());
    return;
  }
  if(!APP_SHELL.includes(url.pathname + url.search)) return;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request)).catch(() => null)
    .then(cached => cached || fetch(request)));
});

self.addEventListener('message',event => {
  if(event.data === 'SKIP_WAITING') self.skipWaiting();
  if(event.data?.type==='SHOW_NOTIFICATION' && event.data.title){
    event.waitUntil(self.registration.showNotification(event.data.title,event.data.options||{}));
  }
});
