/* Regression test for preschool English reading rate (no real audio required). */
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../public/english-voice.js"),"utf8");
const saved=new Map(),played=[];
const synth={
 getVoices(){return [{name:"Test English",lang:"en-US",voiceURI:"english-test"}];},
 speak(utterance){played.push({text:utterance.text,rate:utterance.rate,lang:utterance.lang});},
 cancel(){},
 addEventListener(){}
};
const window={speechSynthesis:synth};
const localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,String(v))};
class SpeechSynthesisUtterance{constructor(text){this.text=text;}}
let timer=0;
vm.runInNewContext(source,{window,localStorage,SpeechSynthesisUtterance,
 setTimeout(){return ++timer;},clearTimeout(){}});
const engine=window.BeEnglishVoice;
assert.equal(engine.getSpeedMode(),"slow","Preschool slow must be default");
assert.equal(engine.getRate("question"),.7,"Question pacing must be slow");
assert.equal(engine.getRate("option"),.66,"Option pronunciation should be slightly slower");
assert.equal(engine.getRate("praise"),.73,"Praise should remain gentle");
engine.speak("What color is the sun?",{purpose:"question"});
engine.speak("Yellow",{purpose:"option"});
engine.speak("Well done!",{purpose:"praise"});
assert.deepEqual(played.map(v=>v.rate),[.7,.66,.73],"All spoken parts must use selected speed");
assert(engine.setSpeedMode("very-slow"));
engine.speak("What color is the sun?",{purpose:"question"});
assert.equal(played.at(-1).rate,.58);
assert(engine.setSpeedMode("normal"));
engine.speak("What color is the sun?",{purpose:"question"});
assert.equal(played.at(-1).rate,.87);
assert.equal(saved.get("be-vui-hoc-english-reading-speed-v1"),"normal");
assert.equal(engine.setSpeedMode("invalid-speed"),false,"Invalid preset should be ignored");
assert.equal(engine.getSpeedMode(),"normal");
console.log("Kidclub English reading speed checks passed: default slow, options, praise and saved presets.");
