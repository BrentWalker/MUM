// MUM offline cache. Bump VERSION when the app files change, MODEL only when the big engine files change.
const VERSION='mum-0.3.1',MODEL='mum-model-2',BIG=/\/(vocals128\.onnx|ort(-gpu)?\.(js|wasm))$/;
const FILES=['./','index.html','deck.js','strip.js','cast.js','peerjs.min.js','screen/index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('mum-')&&x!==VERSION&&x!==MODEL).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  if(BIG.test(u.pathname)){e.respondWith(caches.open(MODEL).then(async c=>{const h=await c.match(u.pathname);if(h)return h;const r=await fetch(e.request);if(r.ok)e.waitUntil(c.put(u.pathname,r.clone()).catch(()=>{}));return r;}));return;}
  e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{const k=r.clone();if(r.ok)caches.open(VERSION).then(c=>c.put(e.request,k)).catch(()=>{});return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(m=>m||(e.request.mode==='navigate'?caches.match('index.html'):Response.error()))));});
