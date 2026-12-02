/* TinyVoca-Vi integration checks: on-device PCM, no Windows voice or MP3 required. */
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const client=read("public/tiny-voca-client.js");
const worker=read("public/tiny-voca/worker.js");
const g2p=read("public/tiny-voca/g2p.js");
const game=read("public/kidclub-vietnamese.js");
const home=read("public/app.js");
const index=read("public/index.html");
const kidclubHtml=read("public/kidclub-vietnamese.html");
const sw=read("public/sw.js");
for(const [name,code] of [["client",client],["worker",worker],["g2p",g2p],["Kidclub Vietnamese",game],["main lessons",home],["PWA",sw]]){
 new vm.Script(code,{filename:name});
}
assert(!game.includes("speechSynthesis"),"Kidclub Vietnamese must not rely on Windows system voice");
assert(!home.includes("playBundled("),"Main lessons must not use legacy MP3 fallback");
assert(home.includes("window.BVHViTTS"),"Main lessons must use the independent engine");
assert(game.includes("window.BVHViTTS"),"Kidclub must use the independent engine");
assert(index.includes('tiny-voca-client.js?v=2')&&kidclubHtml.includes('tiny-voca-client.js?v=2'));
assert(sw.includes("'./tiny-voca-client.js?v=2'")&&sw.includes("'./tiny-voca/worker.js?v=0.2.2-bvh2'"));
assert(!sw.includes("...VOICES"),"PWA must not precache legacy MP3");
assert(worker.includes("onnxruntime-web@1.20.1"),"Worker must use pinned ONNX runtime");
assert(worker.includes("tiny-voca-vi-v0.2.2-hnvocos-fp16.onnx"),"Worker must request pinned model");
assert(worker.includes("caches.open(CACHE_NAME)"),"Model must be cached after download");
const gctx={self:{}};vm.runInNewContext(g2p,gctx);
const output=gctx.self.TinyVocaG2P.phonemize("Con gà đẻ trứng.");
assert(output.phonemeIds.length>5&&output.toneIds.length===output.phonemeIds.length,"Vietnamese G2P must work without Windows voice");
const storage=new Map(),events=[],workers=[],started=[];
const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v))};
class FakeWorker{
 constructor(url){this.url=url;this.messages=[];workers.push(this);}
 postMessage(msg){this.messages.push(msg);}
 terminate(){}
}
class FakeAudioContext{
 constructor(){this.state="running";this.currentTime=0;this.destination={};}
 createBuffer(n,length,sampleRate){
  const samples=new Float32Array(length);
  return {duration:length/sampleRate,getChannelData(){return samples;}};
 }
 createBufferSource(){
  const source={connect(){},stop(){},onended:null,start(at){started.push(at);this.onended?.();}};
  return source;
 }
 resume(){this.state="running";return Promise.resolve();}
}
let id=0;
const win={AudioContext:FakeAudioContext}; // Intentionally no speechSynthesis.
vm.runInNewContext(client,{
 window:win,localStorage,Worker:FakeWorker,
 Float32Array,Number,Array,Map,Set,
 setTimeout(){return ++id;},clearTimeout(){},
});
const api=win.BVHViTTS;
assert(api&&api.settings().voiceId===1,"Default must be female voice Quỳnh Anh");
assert(api.speak("Con gà đẻ trứng.",{onState:info=>events.push(info.state),onEnd:ok=>events.push(ok?"finished":"failed")}));
assert.equal(workers.length,1,"One persistent worker per page");
const w=workers[0];
assert(w.url.includes("tiny-voca/worker.js")&&w.messages[0].type==="init");
w.onmessage({data:{type:"ready",modelBytes:14330000,fromCache:false}});
const message=w.messages.find(x=>x.type==="speak");
assert(message&&message.text==="Con gà đẻ trứng."&&message.voiceId===1&&message.speed===.9);
assert.deepEqual([message.pause,message.stress],[1.12,1]);
w.onmessage({data:{type:"chunk",id:message.id,audio:new Float32Array([0,.3,-.3,0]),sampleRate:24000}});
w.onmessage({data:{type:"done",id:message.id}});
assert(events.includes("speaking")&&events.includes("finished"),"PCM playback must reach completion");
assert(started.length===1,"One PCM buffer must play via Web Audio API");
assert(api.setVoice(2)&&api.setSpeed(.75),"Voice/speed settings must be editable");
assert(api.speak("Bé vui học."));
const newMessage=w.messages.filter(x=>x.type==="speak").at(-1);
assert.equal(newMessage.voiceId,2);
assert.equal(newMessage.speed,.75);
assert.equal(storage.get("be-vui-hoc-tiny-voca-voice-v1"),"2");
api.stop();
assert.equal(w.messages.at(-1).type,"stop","Stop must cancel worker synthesis");
w.onmessage({data:{type:"chunk",id:newMessage.id,audio:new Float32Array([.2]),sampleRate:24000}});
assert.equal(started.length,1,"Cancelled audio must not play");
console.log("TinyVoca-Vi checks passed: local G2P, model cache, audio PCM, voice switch, cancel, no OS TTS/MP3.");
