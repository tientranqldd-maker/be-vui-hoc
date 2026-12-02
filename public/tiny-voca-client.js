/* Bé Vui Học — independent on-device Vietnamese TTS.
 * TinyVoca-Vi v0.2.2 inference in a classic Worker (ONNX Runtime Web + WASM).
 * No speechSynthesis, MP3 catalogue, inference API, server compute or OS voices.
 * Model is downloaded at first use and cached in the browser by the worker.
 * Upstream: https://github.com/datmt/tiny-voca-vi (Apache-2.0)
 */
(function(root){
"use strict";
const VOICE_KEY="be-vui-hoc-tiny-voca-voice-v1", SPEED_KEY="be-vui-hoc-tiny-voca-speed-v1";
const VOICES=Object.freeze([{id:1,name:"Quỳnh Anh"},{id:2,name:"Trúc Ly"},{id:0,name:"Mai Anh"}]);
const RATES=Object.freeze([{value:.75,label:"Chậm"},{value:.90,label:"Vừa"},{value:1.10,label:"Nhanh"}]);
function pref(key,defaultValue){try{const value=localStorage.getItem(key);return value===null?defaultValue:value;}catch(e){return defaultValue}}
let voiceId=Number(pref(VOICE_KEY,"1")),speed=Number(pref(SPEED_KEY,"0.9"));
if(!VOICES.some(v=>v.id===voiceId))voiceId=1;
if(!RATES.some(r=>r.value===speed))speed=.90;
let worker=null,context=null,initState="idle",lastError="",progress=0,readyInfo=null;
let requestId=0,active=null,sources=[],nextStart=0,initTimeout=null;
const callbacks=new Set();
function report(state,message,extra={}){
 const info={state,message,progress,voiceId,speed,...extra};
 if(active){try{active.onState?.(info)}catch(e){}}
 for(const cb of callbacks){try{cb(info)}catch(e){}}
 return info;
}
function settings(){return {voiceId,speed,voices:VOICES,rates:RATES};}
function setVoice(value){
 const id=Number(value);
 if(!VOICES.some(v=>v.id===id))return false;
 voiceId=id;try{localStorage.setItem(VOICE_KEY,String(id))}catch(e){}
 return true;
}
function setSpeed(value){
 const rate=Number(value);
 if(!RATES.some(v=>v.value===rate))return false;
 speed=rate;try{localStorage.setItem(SPEED_KEY,String(rate))}catch(e){}
 return true;
}
function getStatus(){return {state:initState,error:lastError,progress,ready:!!readyInfo,voiceId,speed,modelBytes:readyInfo?.modelBytes||0,fromCache:readyInfo?.fromCache||false};}
function subscribe(callback){if(typeof callback!=="function")return ()=>{};callbacks.add(callback);return ()=>callbacks.delete(callback);}
function cleanupSources(){
 for(const source of sources){try{source.stop()}catch(e){}}
 sources=[];nextStart=0;
}
function finish(id,success,message){
 if(!active||active.id!==id)return;
 const item=active;active=null;
 if(success)report("ended",message||"Cô đã đọc xong. Con có thể nghe lại.");
 else report("error",message||"Chưa phát được giọng tiếng Việt.");
 try{item.onState?.({state:success?"ended":"error",message:message||"",voiceId,speed})}catch(e){}
 try{item.onEnd?.(success)}catch(e){}
}
function stop(){
 requestId++;
 const item=active;active=null;
 cleanupSources();
 if(worker&&initState==="ready"){try{worker.postMessage({type:"stop"})}catch(e){}}
 if(item){try{item.onState?.({state:"stopped",message:"Đã dừng đọc.",voiceId,speed})}catch(e){}}
}
function fail(message){
 const msg=String(message||"Không tải được TinyVoca-Vi.");
 lastError=msg;initState="error";readyInfo=null;
 if(initTimeout){clearTimeout(initTimeout);initTimeout=null;}
 report("error","⚠️ "+msg);
 if(active){const id=active.id;finish(id,false,"⚠️ "+msg);}
}
function ensureWorker(){
 if(initState==="ready"||initState==="loading")return true;
 if(typeof Worker==="undefined"||!(root.AudioContext||root.webkitAudioContext)){
  fail("Thiết bị không hỗ trợ Web Worker hoặc Web Audio.");return false;
 }
 if(worker){try{worker.terminate()}catch(e){}worker=null;}
 try{worker=new Worker("./tiny-voca/worker.js?v=0.2.2-bvh1");}
 catch(e){fail("Không mở được mô-đun TinyVoca-Vi: "+(e?.message||e));return false;}
 initState="loading";lastError="";progress=0;
 worker.onerror=e=>{fail("Lỗi tải bộ TTS: "+(e?.message||"Web Worker"));};
 worker.onmessage=({data})=>{
  if(!data||typeof data.type!=="string")return;
  if(data.type==="status"){
   progress=typeof data.progress==="number"?data.progress:progress;
   report("loading","⏳ "+(data.text||"Đang tải giọng Việt…"),{progress});
  }else if(data.type==="ready"){
   if(initTimeout){clearTimeout(initTimeout);initTimeout=null;}
   initState="ready";readyInfo=data;progress=1;
   report("ready","✅ Giọng nữ TinyVoca-Vi đã sẵn sàng.",{fromCache:!!data.fromCache});
   if(active)sendSpeech(active);
  }else if(data.type==="chunk"){
   if(!active||data.id!==active.id)return;
   playChunk(data);
  }else if(data.type==="done"){
   if(!active||data.id!==active.id)return;
   active.workerDone=true;
   if(active.playing===0)finish(active.id,true,"Cô đã đọc xong. Con có thể nghe lại.");
  }else if(data.type==="error"){
   if(data.id&&active&&data.id===active.id){
    finish(active.id,false,"⚠️ Không tổng hợp được giọng Việt: "+String(data.message||"Lỗi mô hình"));
   }else if(initState!=="ready")fail("Tải model thất bại: "+String(data.message||"Không rõ nguyên nhân"));
   else report("error","⚠️ "+String(data.message||"Lỗi mô hình"));
  }
 };
 // Only the model weights and runtime are downloaded, never a spoken-audio file.
 try{worker.postMessage({type:"init"});}
 catch(e){fail("Không thể khởi tạo Web Worker: "+(e?.message||e));return false;}
 initTimeout=setTimeout(()=>{if(initState==="loading")fail("Tải model quá lâu. Kiểm tra kết nối Internet và bấm thử lại.");},120000);
 report("loading","⏳ Lần đầu cần tải model TinyVoca-Vi (~14 MB). Các lần sau dùng cache.");
 return true;
}
function audioReady(){
 try{
  const Audio=root.AudioContext||root.webkitAudioContext;
  if(!Audio)return false;
  if(!context||context.state==="closed"){
   // Some iOS Safari builds reject an explicit sampleRate; let Web Audio resample PCM.
   try{context=new Audio({sampleRate:24000});}
   catch(e){context=new Audio();}
  }
  if(context.state==="suspended")context.resume().catch(()=>{});
  return true;
 }catch(e){lastError="Không mở được loa trình duyệt: "+(e?.message||e);return false;}
}
function playChunk(data){
 if(!active||data.id!==active.id)return;
 if(!context&&!audioReady()){finish(data.id,false,lastError);return;}
 try{
  const pcm=data.audio instanceof Float32Array?data.audio:new Float32Array(data.audio);
  if(!pcm.length)return;
  const buffer=context.createBuffer(1,pcm.length,data.sampleRate||24000);
  buffer.getChannelData(0).set(pcm);
  const node=context.createBufferSource();
  node.buffer=buffer;node.connect(context.destination);
  const at=Math.max(context.currentTime+.025,nextStart);
  nextStart=at+buffer.duration;
  const item=active;
  item.playing++;sources.push(node);
  node.onended=()=>{
   const i=sources.indexOf(node);if(i>=0)sources.splice(i,1);
   if(active!==item)return;
   item.playing=Math.max(0,item.playing-1);
   if(item.workerDone&&item.playing===0)finish(item.id,true,"Cô đã đọc xong. Con có thể nghe lại.");
  };
  node.start(at);
  report("speaking","🔊 Cô đang đọc giọng nữ "+(VOICES.find(v=>v.id===voiceId)?.name||"Quỳnh Anh")+"…");
 }catch(e){finish(data.id,false,"Không phát được âm thanh PCM: "+(e?.message||e));}
}
function sendSpeech(item){
 if(!worker||initState!=="ready"||!active||active!==item)return;
 try{
  worker.postMessage({type:"speak",id:item.id,text:item.text,voiceId:item.voiceId,speed:item.speed,pitchShift:0,pause:1.12,stress:1,shortFirst:true});
  report("synthesizing","⏳ Cô đang tạo giọng tiếng Việt trên thiết bị…");
 }catch(e){finish(item.id,false,"Không gửi được câu hỏi cho bộ đọc: "+(e?.message||e));}
}
function speak(text,options={}){
 const value=String(text??"").trim();
 stop();
 if(!value){try{options.onState?.({state:"error",message:"Không có nội dung để đọc."})}catch(e){}return false;}
 if(!audioReady()){try{options.onState?.({state:"error",message:lastError||"Thiết bị không phát được âm thanh."})}catch(e){}return false;}
 const item={id:requestId,text:value,onState:options.onState,onEnd:options.onEnd,
  voiceId:VOICES.some(v=>v.id===Number(options.voiceId))?Number(options.voiceId):voiceId,
  speed:RATES.some(v=>v.value===Number(options.speed))?Number(options.speed):speed,
  workerDone:false,playing:0};
 active=item;
 if(!ensureWorker())return false;
 if(initState==="ready")sendSpeech(item);
 return true;
}
function preload(){
 if(!audioReady())return false;
 return ensureWorker();
}
root.BVHViTTS={speak,stop,preload,getStatus,subscribe,settings,setVoice,setSpeed,version:"tiny-voca-vi-0.2.2-bvh1"};
})(window);
