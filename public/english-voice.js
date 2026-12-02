/* Shared English speech controller for Kidclub and English Adventure.
 * Uses the browser's actual English speech voices, never a Vietnamese voice.
 * When getVoices() has not populated yet, let the browser try en-US instead of disabling speech.
 */
(function(){
'use strict';
const synth=window.speechSynthesis||null;
const KEY='be-vui-hoc-english-voice-v1';
const SPEED_KEY='be-vui-hoc-english-reading-speed-v1';
const SPEEDS=Object.freeze({
  'very-slow':{label:'Rất chậm',rate:.58},
  'slow':{label:'Chậm',rate:.70},
  'normal':{label:'Bình thường',rate:.87}
});
let speedMode='slow';
try{const saved=localStorage.getItem(SPEED_KEY);if(Object.prototype.hasOwnProperty.call(SPEEDS,saved))speedMode=saved;}catch(e){}
function getSpeedMode(){return speedMode;}
function getSpeedOptions(){return Object.entries(SPEEDS).map(([value,p])=>({value,label:p.label,rate:p.rate}));}
function setSpeedMode(value){
 if(!Object.prototype.hasOwnProperty.call(SPEEDS,value))return false;
 speedMode=value;
 try{localStorage.setItem(SPEED_KEY,speedMode);}catch(e){}
 stop();
 return true;
}
function getRate(purpose='question'){
 const base=SPEEDS[speedMode].rate;
 const adjustment=purpose==='option'?-.04:purpose==='praise'?.03:0;
 return Math.max(.52,Math.min(.95,Math.round((base+adjustment)*100)/100));
}
let serial=0,current=null,timer=null,voiceURI='';
try{voiceURI=localStorage.getItem(KEY)||'';}catch(e){}
function englishVoices(){
 if(!synth)return [];
 try{
  return (synth.getVoices()||[]).filter(v=>/^en([-_]|$)/i.test(v.lang)).sort((a,b)=>
   Number(/female|jenny|aria|sonia|samantha|zira/i.test(b.name))-Number(/female|jenny|aria|sonia|samantha|zira/i.test(a.name))||
   Number(b.lang==='en-US')-Number(a.lang==='en-US')||
   a.name.localeCompare(b.name));
 }catch(e){return []}
}
function selectVoice(uri){
 voiceURI=String(uri||'');
 try{localStorage.setItem(KEY,voiceURI);}catch(e){}
 return currentVoice();
}
function currentVoice(){const v=englishVoices();return v.find(x=>x.voiceURI===voiceURI)||v[0]||null;}
function announce(){try{window.dispatchEvent(new CustomEvent('beenglish:voices',{detail:{voices:englishVoices()}}));}catch(e){}}
if(synth&&synth.addEventListener)synth.addEventListener('voiceschanged',announce);
function stop(){
 serial++;if(timer!==null){clearTimeout(timer);timer=null;}
 current=null;
 try{synth?.cancel();}catch(e){}
}
function speak(value,opts={}){
 stop();
 const id=serial,text=String(value||'').trim();
 const onState=typeof opts.onState==='function'?opts.onState:()=>{};
 function emit(state,message,extra){if(id!==serial)return;onState(Object.assign({state,message:message||'',voice:extra||''},{language:'en-US'}));}
 if(!text){emit('error','Chưa có câu tiếng Anh để đọc.');return false;}
 if(!synth||typeof SpeechSynthesisUtterance==='undefined'){emit('error','Trình duyệt không hỗ trợ bộ đọc tiếng Anh.');return false;}
 const voice=currentVoice();
 let utterance;
 try{
  utterance=new SpeechSynthesisUtterance(text);
  utterance.lang=voice?.lang||'en-US';
  if(voice)utterance.voice=voice;
  const override=typeof opts.rate==='number'&&Number.isFinite(opts.rate)?opts.rate:null;
  utterance.rate=override===null?getRate(opts.purpose):Math.max(.52,Math.min(1,override));
  utterance.pitch=1;utterance.volume=1;
  current=utterance;
  utterance.onstart=()=>{
   if(id!==serial||current!==utterance)return;
   if(timer!==null){clearTimeout(timer);timer=null;}
   emit('speaking','Đang đọc tiếng Anh'+(voice?' bằng '+voice.name:'')+'…',voice?.name);
   timer=setTimeout(()=>{
    if(id!==serial||current!==utterance)return;
    stop();onState({state:'error',message:'Bộ đọc Chrome bị đứng giữa câu. Hãy bấm nghe lại.',language:'en-US'});
   },Math.max(20000,text.length*650));
  };
  utterance.onend=()=>{
   if(id!==serial||current!==utterance)return;
   if(timer!==null){clearTimeout(timer);timer=null;}
   current=null;emit('ended','Đã đọc xong. Bé có thể bấm nghe lại.',voice?.name);
  };
  utterance.onerror=e=>{
   if(id!==serial||current!==utterance)return;
   if(timer!==null){clearTimeout(timer);timer=null;}
   current=null;
   const reason=String(e?.error||'unknown');
   if(reason==='interrupted'||reason==='canceled')return;
   emit('error','Chrome không đọc được tiếng Anh ('+reason+'). Kiểm tra âm lượng và giọng English của máy.');
  };
  emit('loading',voice?'Đang mở giọng '+voice.name+'…':'Đang thử giọng English mặc định của Chrome…');
  synth.speak(utterance);
  timer=setTimeout(()=>{
   if(id!==serial||current!==utterance)return;
   stop();onState({state:'error',message:'Chrome không bắt đầu đọc. Thử bấm lại hoặc kiểm tra giọng English trên máy.',language:'en-US'});
  },10000);
  return true;
 }catch(e){
  current=null;emit('error','Không khởi động được âm thanh trên Chrome.');return false;
 }
}
window.BeEnglishVoice={speak,stop,englishVoices,currentVoice,selectVoice,getRate,getSpeedMode,getSpeedOptions,setSpeedMode,supported:!!synth};
})();