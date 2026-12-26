const CACHE = 'temuul-v3.0.1-r2';
const APP_SHELL = ['/world-core.js?v=3.0.1','/world.js?v=3.0.1-r2','/world.css?v=3.0.1','/', '/index.html', '/redesign.css?v=3.0.1', '/motion.css?v=3.0.1', '/launch.css?v=3.0.1', '/growth.css?v=3.0.1', '/locale.js?v=3.0.1', '/growth-core.js?v=3.0.1', '/pet-pixel.js?v=3.0.1', '/pet-motion.css?v=3.0.1', '/coach.css?v=3.0.1', '/daily-plus.css?v=3.0.1', '/daily-plus.js?v=3.0.1', '/connections.js?v=3.0.1', '/voice.js?v=3.0.1', '/games.css?v=3.0.1', '/games.js?v=3.0.1', '/games-core.js?v=3.0.1', '/games-extra.js?v=3.0.1', '/manifest.json', '/favicon.svg?v=3.0.1', '/temuul-mark.png?v=3.0.1', '/icon-192.png?v=3.0.1', '/icon-512.png?v=3.0.1', '/icon-maskable-512.png?v=3.0.1', '/apple-touch-icon.png?v=3.0.1', '/fcm_setup.js', '/fcm_setup.js?v=3.0.1'];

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
  const url=typeof item?.url==='string'&&/^\/(?:\?(?:world=inbox|(?:call|world=(?:arena|social)&friend)=[a-f0-9]{32}))?#(?:today|study|connections|world)$/.test(item.url)?item.url:'/#today';
  event.waitUntil(self.registration.showNotification('Тэмүүл',{
    body:String(item?.body||'Шинэ мэдэгдэл').slice(0,100),icon:'/icon-192.png',badge:'/icon-192.png',
    tag:String(item?.tag||'temuul'),data:{url}
  }).then(async()=>{
    const windows=await clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of windows)client.postMessage({type:'PUSH_SHOWN',tag:item?.tag});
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
