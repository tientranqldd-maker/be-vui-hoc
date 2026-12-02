/* Bé Vui Học – same-origin proxy for the pinned TinyVoca-Vi ONNX model.
 * The browser must NOT fetch Hugging Face directly (CORS / Xet / network blocks).
 * Proxy streams the public Apache-2.0 model and caches it at Cloudflare's edge.
 * Existing Static Assets are served through the sole official Worker.
 */
const MODEL_PATH="/tiny-voca/assets/tiny-voca-vi-v0.2.2.onnx";
const MODEL_URL="https://huggingface.co/datmt24/tiny-voca-vi/resolve/main/onnx/tiny-voca-vi-v0.2.2-hnvocos-fp16.onnx";
const MIN_BYTES=10*1024*1024;
const MAX_BYTES=25*1024*1024;

function errorResponse(message,status=502){
 return new Response(message,{status,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
}
async function getModel(request,ctx){
 if(request.method!=="GET"&&request.method!=="HEAD"){
  return new Response("Method Not Allowed",{status:405,headers:{"allow":"GET, HEAD"}});
 }
 const cache=typeof caches!=="undefined"?caches.default:null;
 const key=new Request(new URL(MODEL_PATH,new URL(request.url).origin).href);
 try{
  const hit=cache?await cache.match(key):null;
  if(hit){
   return request.method==="HEAD"?new Response(null,{status:200,headers:hit.headers}):hit;
  }
 }catch(e){/* Cache is optional; do not fail a first-time model download. */}
 let upstream;
 try{
  upstream=await fetch(MODEL_URL,{
   method:"GET",redirect:"follow",
   headers:{"accept":"application/octet-stream"},
   signal:AbortSignal.timeout(90000),
  });
 }catch(e){
  return errorResponse("Khong tai duoc model TinyVoca-Vi tu may chu nguon. Cloudflare: "+String(e?.message||e),503);
 }
 if(!upstream.ok||!upstream.body){
  return errorResponse("May chu nguon tra HTTP "+upstream.status+" khi tai model TinyVoca-Vi.",502);
 }
 const length=Number(upstream.headers.get("content-length")||"0");
 const type=upstream.headers.get("content-type")||"";
 if((length&&(length<MIN_BYTES||length>MAX_BYTES))||/text\/html|application\/json|text\/plain/i.test(type)){
  return errorResponse("Model nguon sai dinh dang (type="+type+", bytes="+length+").",502);
 }
 const headers=new Headers({
  "content-type":"application/octet-stream",
  "cache-control":"public, max-age=604800, immutable",
  "x-content-type-options":"nosniff",
  "x-bvh-model":"tiny-voca-vi-v0.2.2",
 });
 if(length)headers.set("content-length",String(length));
 if(upstream.headers.get("etag"))headers.set("etag",upstream.headers.get("etag"));
 const result=new Response(upstream.body,{status:200,headers});
 if(cache&&ctx?.waitUntil){
  try{ctx.waitUntil(cache.put(key,result.clone()).catch(()=>{}));}catch(e){}
 }
 return request.method==="HEAD"?new Response(null,{status:200,headers}):result;
}

export default {
 async fetch(request,env,ctx){
  const pathname=new URL(request.url).pathname;
  if(pathname==="/tiny-voca/health"){
   return new Response(JSON.stringify({
    service:"be-vui-hoc",
    model:"tiny-voca-vi-v0.2.2",
    delivery:"cloudflare-same-origin-proxy",
    modelPath:MODEL_PATH
   }),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  }
  if(pathname===MODEL_PATH)return getModel(request,ctx);
  // All existing lessons, games, PWA files and child progress remain static.
  return env.ASSETS.fetch(request);
 }
};
