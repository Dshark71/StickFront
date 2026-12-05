const CACHE="stickfront-offline-0738";
const ROOT=new URL("./",self.registration.scope);
const assets=["index.html","castle-art.js?v=0718","orbital-art.js?v=0719","metro-art.js?v=0719","ruins-canyon-art.js?v=0722","bridge-citadel-art.js?v=0723","teleporter-art.js?v=0724","manifest.webmanifest","icon.svg"].map(p=>new URL(p,ROOT).href);
self.addEventListener("install",event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(assets.map(url=>new Request(url,{cache:"reload"})));await self.skipWaiting();})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith("stickfront-offline-")&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
 if(req.mode==="navigate"){
  event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(req);if(response.ok)return response;}catch{}return (await cache.match(assets[0]))||Response.error();})());return;
 }
 if(assets.includes(url.href))event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(req))||fetch(req);})());
});
