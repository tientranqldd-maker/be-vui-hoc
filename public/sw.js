/* BÉ VUI HỌC — Service Worker. Cache is optional; missing newly deployed files must not break the app. */
const CACHE='be-vui-hoc-shell-v35-xlite-vi-diagnostics-20261202';
const SHELL=['./','./index.html','./english.html','./kidclub-golden-bell.html','./kidclub-vietnamese.html','./kidclub-vietnamese.js?v=3','./kidclub-vietnamese-data.js?v=1','./kidclub-vietnamese.css?v=2','./english-voice.js?v=29','./kidclub-effects.js?v=30','./kidclub-coach.js?v=32','./kidclub-coach.css?v=32','./styles.css?v=26','./app.js?v=27','./scene.svg','./teacher.svg','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
const VOICES='welcome vi0 vi1 vi2 vi3 vi4 vi5 vi6 viDone a cam right retry traceDone math0 math1 math2 math3 math4 math5 mathDone bye'.split(' ').map(x=>`./audio/${x}.mp3?v=25`);
const responseOK=r=>r&&r.ok;
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 // Cache each resource independently. A missing file in a worker deployment
 // must not make the new SW fail to install.
 await Promise.allSettled([...SHELL,...VOICES].map(async path=>{
  const request=new Request(new URL(path,self.registration.scope),{cache:'reload'});
  const response=await fetch(request);
  if(responseOK(response))await cache.put(request,response);
 }));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('be-vui-hoc-shell-')&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
function offlinePage(){
 return new Response('<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bé Vui Học – Không tải được trang</title><style>body{font:18px system-ui,Arial;background:#fff5dc;color:#40325c;margin:0;min-height:100vh;display:grid;place-items:center;text-align:center}main{max-width:550px;margin:16px;padding:28px;border-radius:24px;background:white;box-shadow:0 8px 30px #43335c22}a,button{display:inline-block;padding:12px 20px;margin:7px;border:0;border-radius:14px;background:#7556cf;color:white;font:700 17px system-ui;text-decoration:none;cursor:pointer}</style><main><h1>🔔 Chưa mở được trò chơi</h1><p>Trang này chưa có trong bộ nhớ ngoại tuyến và không thể tải từ máy chủ. Có thể bạn đang mở một bản triển khai cũ.</p><p>Kiểm tra kết nối và phiên bản triển khai Cloudflare, rồi thử tải lại.</p><button onclick="location.reload()">🔄 Tải lại</button><a href="./">🏡 Trang chủ</a></main></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const range=request.headers.get('Range');
  const isPage=request.mode==='navigate'||/\.html$/i.test(url.pathname)||url.pathname.endsWith('/');
  const isDocument=/\.(html|js|css)$/i.test(url.pathname)||url.pathname.endsWith('/');
  if(isDocument){
   try{
    const network=await fetch(request);
    // Preserve HTTP status such as 404, 403 or 500: it is not 'offline'.
    if(!network.ok)return network;
    const cache=await caches.open(CACHE);
    cache.put(request,network.clone()).catch(()=>{});
    return network;
   }catch(e){
    const cached=await caches.match(request);
    if(cached)return cached;
    return isPage?offlinePage():new Response('Tài nguyên tạm thời không tải được.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
   }
  }
  const hit=await caches.match(request.url);
  if(range&&hit){
   const match=/^bytes=(\d+)-(\d*)$/.exec(range);
   if(match){
    const bytes=await hit.arrayBuffer(),start=Number(match[1]),end=match[2]?Math.min(Number(match[2]),bytes.byteLength-1):bytes.byteLength-1;
    if(start>=bytes.byteLength||end<start)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${bytes.byteLength}`}});
    return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':hit.headers.get('Content-Type')||'audio/mpeg','Content-Range':`bytes ${start}-${end}/${bytes.byteLength}`,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
   }
  }
  if(hit&&!range)return hit;
  try{
   const network=await fetch(request);
   if(network.ok&&!range){const cache=await caches.open(CACHE);cache.put(request.url,network.clone()).catch(()=>{});}
   return network;
  }catch(e){return hit||new Response('Không tải được tài nguyên.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}
 })());
});
