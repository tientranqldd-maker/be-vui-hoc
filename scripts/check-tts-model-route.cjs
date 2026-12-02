/* Same-origin TinyVoca-Vi model transport checks (no network or real model needed). */
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../src/worker.js"),"utf8");
const client=fs.readFileSync(path.join(__dirname,"../public/tiny-voca/worker.js"),"utf8");
assert(source.includes("MODEL_URL="),"Model upstream must be pinned");
assert(source.includes('env.ASSETS.fetch(request)'),"Existing web app must remain available");
assert(!client.includes("huggingface.co"),"Browser worker must never contact Hugging Face directly");
assert(client.includes("new URL(url, self.location.href)"),"Browser worker must request same-origin model URL");
assert(client.includes('credentials: "same-origin"'),"Client must fetch model from app origin");
assert(client.includes("MIN_MODEL_BYTES"),"Client must reject invalid/truncated model files");
const rewritten=source.replace("export default {","globalThis.bvhWorker = {");
assert.notEqual(rewritten,source,"Cloudflare worker entrypoint missing");
new vm.Script(rewritten);
const MODEL_PATH="/tiny-voca/assets/tiny-voca-vi-v0.2.2.onnx";
const MODEL="https://be-vui-hoc.example.workers.dev"+MODEL_PATH;
const TEST_LENGTH=14330000;
const assetCalls=[],pending=[],cacheEntries=new Map();
let upstreamCalls=0,badUpstream=false,throwUpstream=false;
const cache={
 async match(request){return cacheEntries.get(request.url)?.clone();},
 async put(request,response){cacheEntries.set(request.url,response.clone());}
};
const sandbox={
 URL,Headers,Request,Response,AbortSignal,
 caches:{default:cache},
 fetch:async url=>{
  upstreamCalls++;
  assert.equal(url,"https://huggingface.co/datmt24/tiny-voca-vi/resolve/main/onnx/tiny-voca-vi-v0.2.2-hnvocos-fp16.onnx");
  if(throwUpstream)throw new TypeError("Origin temporarily unavailable");
  if(badUpstream)return new Response("<html>not an ONNX model</html>",{status:200,headers:{"content-type":"text/html","content-length":"30"}});
  return new Response(new Uint8Array(1024),{status:200,headers:{"content-type":"application/octet-stream","content-length":String(TEST_LENGTH)}});
 }
};
vm.runInNewContext(rewritten,sandbox);
const entry=sandbox.bvhWorker;
const env={ASSETS:{fetch(request){assetCalls.push(new URL(request.url).pathname);return new Response("UI works",{status:200});}}};
const ctx={waitUntil(p){pending.push(p);}};
async function main(){
 const html=await entry.fetch(new Request("https://be-vui-hoc.example.workers.dev/kidclub-vietnamese.html"),env,ctx);
 assert.equal(await html.text(),"UI works");
 assert.deepEqual(assetCalls,["/kidclub-vietnamese.html"]);
 const first=await entry.fetch(new Request(MODEL),env,ctx);
 assert.equal(first.status,200);
 assert.equal(first.headers.get("content-type"),"application/octet-stream");
 assert.equal(first.headers.get("x-bvh-model"),"tiny-voca-vi-v0.2.2");
 assert.equal(upstreamCalls,1);
 await Promise.all(pending);
 const second=await entry.fetch(new Request(MODEL),env,ctx);
 assert.equal(second.status,200);
 assert.equal(upstreamCalls,1,"Second model request must use edge cache");
 const head=await entry.fetch(new Request(MODEL,{method:"HEAD"}),env,ctx);
 assert.equal(head.status,200);
 assert.equal(upstreamCalls,1);
 const post=await entry.fetch(new Request(MODEL,{method:"POST"}),env,ctx);
 assert.equal(post.status,405);
 cacheEntries.clear();badUpstream=true;
 const invalid=await entry.fetch(new Request(MODEL),env,ctx);
 assert.equal(invalid.status,502,"HTML must not be returned as a model");
 cacheEntries.clear();badUpstream=false;throwUpstream=true;
 const unavailable=await entry.fetch(new Request(MODEL),env,ctx);
 assert.equal(unavailable.status,503,"Upstream failures must produce clear HTTP errors");
 console.log("TinyVoca model proxy checks passed: UI preserved, same-origin, edge caching, HEAD, invalid body, origin outage.");
}
main().catch(e=>{console.error(e);process.exitCode=1});
