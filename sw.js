const CACHE='souka-pwa-v14';
const ASSETS=[".", "index.html", "manifest.webmanifest", "icon.svg", "studio/model.js", "studio/voicepack.js", "studio/bundle0.js", "studio/bundle1.js", "studio/bundle2.js", "studio/bundle3.js", "studio/bundle4.js", "studio/bundle5.js", "studio/bundle6.js"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==location.origin)return;
  const networkFirst=/\.(html|css|js|json)$/.test(url.pathname)||url.pathname.endsWith('/');
  const fromNetwork=()=>fetch(e.request).then(res=>{
    const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return res;
  });
  e.respondWith(networkFirst
    ? fromNetwork().catch(()=>caches.match(e.request,{ignoreSearch:true}).then(hit=>hit||caches.match('index.html')))
    : caches.match(e.request,{ignoreSearch:true}).then(hit=>hit||fromNetwork().catch(()=>caches.match('index.html'))));
});
