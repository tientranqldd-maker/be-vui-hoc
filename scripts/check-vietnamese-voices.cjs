/* Browser voice diagnostics regression for custom Windows without Vietnamese TTS. */
"use strict";
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const game=fs.readFileSync(path.join(root,"public/kidclub-vietnamese.js"),"utf8");
const bank=fs.readFileSync(path.join(root,"public/kidclub-vietnamese-data.js"),"utf8");
const main=fs.readFileSync(path.join(root,"public/app.js"),"utf8");
new vm.Script(game);new vm.Script(bank);
const bankContext={window:{}};
vm.runInNewContext(bank,bankContext);
const app={innerHTML:"",listeners:{},addEventListener(type,cb){this.listeners[type]=cb;}};
const status={textContent:""};
const document={
 visibilityState:"visible",
 getElementById(id){return id==="app"?app:id==="voiceStatus"?status:null;},
 querySelector(){return null;},
 addEventListener(){}
};
let available=[{name:"English X-Lite",lang:"en-US",voiceURI:"en-1",localService:true}],spoken=[],onVoicesChanged,seq=0;
const synth={
 getVoices(){return available;},
 speak(u){spoken.push({text:u.text,lang:u.lang,voice:u.voice});},
 cancel(){},addEventListener(name,cb){if(name==="voiceschanged")onVoicesChanged=cb;}
};
const storage=new Map();
const localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v))};
const window={KidclubVietnameseQuestions:bankContext.window.KidclubVietnameseQuestions,
 speechSynthesis:synth,addEventListener(){},scrollTo(){},prompt(){},
 KidclubEffects:{button(){return ""},answer(){},stop(){},toggle(){}}};
class SpeechSynthesisUtterance{constructor(text){this.text=text;}}
const navigator={clipboard:{writeText(){return Promise.resolve();}}};
const ctx={window,document,localStorage,navigator,SpeechSynthesisUtterance,confirm:()=>true,
 setTimeout(){return ++seq;},clearTimeout(){}};
vm.runInNewContext(game,ctx);
const click=(action,id)=>app.listeners.click({target:{closest(){return {dataset:{action,id:id===undefined?"":String(id)}};}}});
assert(app.innerHTML.includes("0</strong> giọng tiếng Việt"),"Diagnostic must identify absent vi voice");
assert(app.innerHTML.includes("Windows X-Lite"),"Show Windows voice-install hint");
click("start");
assert.equal(spoken.length,0,"No English fallback may read Vietnamese text");
assert(!app.innerHTML.includes('data-action="try-default-vi"'),"Wrong-language fallback must be removed");
click("test-voice");
assert.equal(spoken.length,0,"Testing without a vi voice must not use English");
const vi={name:"Microsoft An",lang:"vi-VN",voiceURI:"vi-an",localService:true};
available.push(vi);
onVoicesChanged();
click("test-voice");
assert.equal(spoken.length,1,"Detected Vietnamese voice should speak");
assert.equal(spoken[0].voice?.voiceURI,"vi-an","Must select vi-VN voice");
click("start");
click("choose",1);
assert(app.innerHTML.includes("CÂU TIẾP THEO"),"Answer flow remains usable");
assert(main.includes("const VI_VOICE_STORE='be-vui-hoc-kidclub-vi-voice-v1'"),"Main lessons must share Kidclub voice preference");
console.log("Vietnamese voice checks passed: English-only X-Lite blocked; installed Vietnamese voice accepted; answer flow preserved.");
