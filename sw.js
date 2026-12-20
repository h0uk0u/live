const CACHE='souka-pwa-v8';
const ASSETS=[".", "todo.js", "todo.css", "index.html", "style.css", "app.js", "bg.js", "manifest.webmanifest", "icon.svg", "model/face.js", "model/rig.js", "model/runtime.js", "model/assets.js"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("souka-pwa-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==location.origin)return;
  const networkFirst=/\.(html|css|js)$/.test(url.pathname)||url.pathname.endsWith('/');
  const fromNetwork=()=>fetch(e.request).then(res=>{
    const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return res;
  });
  e.respondWith(networkFirst
    ? fromNetwork().catch(()=>caches.match(e.request,{ignoreSearch:true}).then(hit=>hit||caches.match('index.html')))
    : caches.match(e.request,{ignoreSearch:true}).then(hit=>hit||fromNetwork().catch(()=>caches.match('index.html'))));
});
