const C='dictado-v26',F=['./','index.html','app.js','vendor/vexflow.js','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png','icon-maskable.png','audio/ocarina_c5.mp3','lib/supabase.js','pergamino.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
const guardar=(req,r)=>{if(r&&r.status===200){const cp=r.clone();caches.open(C).then(c=>c.put(req,cp))}return r};
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET'||q.headers.has('range'))return;
 const u=new URL(q.url),propio=u.origin===location.origin,nucleo=propio&&(q.mode==='navigate'||/\.(html|js|webmanifest)$/.test(u.pathname)||u.pathname.endsWith('/'));
 if(nucleo){ // primero la red: así cada versión nueva aparece enseguida; sin internet, lo guardado
  e.respondWith(fetch(q).then(r=>guardar(q,r)).catch(()=>caches.match(q,{ignoreSearch:true}).then(h=>h||caches.match('index.html'))));return}
 e.respondWith(caches.match(q,{ignoreSearch:true}).then(h=>h||fetch(q).then(r=>guardar(q,r))))});
