/* Regression checks for 20-question Kidclub Vietnamese game.
 * No cloud deployment, database or audio hardware required.
 */
"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const get=x=>fs.readFileSync(path.join(__dirname,"..",x),"utf8");
const data=get("public/kidclub-vietnamese-data.js"),game=get("public/kidclub-vietnamese.js");
const html=get("public/kidclub-vietnamese.html"),sw=get("public/sw.js"),home=get("public/app.js"),english=get("public/kidclub-golden-bell.html");
for(const [name,code] of [["vietnamese question bank",data],["vietnamese game",game]])new vm.Script(code,{filename:name});
const loaded={window:{}};
vm.runInNewContext(data,loaded);
const qs=loaded.window.KidclubVietnameseQuestions;
assert.equal(qs.length,20,"Exactly 20 Vietnamese questions required");
assert(qs.every(q=>q.length===6&&q[1].length===3&&q[3].length===3&&Number.isInteger(q[2])&&q[2]>=0&&q[2]<3));
assert.deepEqual(Array.from(qs,q=>q[2]),[1,0,1,1,1,1,1,0,1,1,1,1,2,1,1,0,1,0,1,1],"User supplied correct answers must remain unchanged");
assert(qs[14][1][1]==="114","Keep the Vietnamese fire emergency answer");
assert(qs[19][1][1]==="Nền đỏ, sao vàng","Keep Vietnam flag question");
assert(html.includes('lang="vi"')&&html.includes("kidclub-vietnamese-data.js?v=1")&&html.includes("kidclub-vietnamese.js?v=4"));
assert(html.includes("kidclub-effects.js?v=30")&&html.includes("kidclub-vietnamese.css?v=2"));
assert(sw.includes("'./kidclub-vietnamese.html'")&&sw.includes("'./kidclub-vietnamese-data.js?v=1'")&&sw.includes("'./kidclub-vietnamese.js?v=4'")&&sw.includes("'./kidclub-vietnamese.css?v=2'"));
assert(home.includes('href="./kidclub-vietnamese.html"')&&english.includes('href="./kidclub-vietnamese.html"'));
assert(game.includes('answered?q[3][q[2]]:"🔔"'),"Do not reveal answer illustration until after response");
assert(game.includes('if(state.phase!=="play"||state.reveal||!Number.isInteger(n)||n<0||n>2)return;'),"Must prevent double scoring");
assert(game.includes("11000")&&game.includes("24000"),"Idle prompts must exist");
assert(game.includes("function explain()")&&game.includes("function readChoice(n)"));
assert(game.includes('state.index===14?String('),"Read 113, 114, 115 as digit sequences");
assert(!game.includes("speechSynthesis"),"Vietnamese quiz must use independent TinyVoca-Vi");
assert(html.includes("tiny-voca-client.js?v=2"),"Standalone TTS client must load before quiz");
const map=new Map();const memory={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
const listeners={},spoken=[],app={innerHTML:"",addEventListener(type,cb){listeners[type]=cb}};
const document={
 visibilityState:"visible",getElementById:id=>id==="app"?app:null,querySelector(){return null},
 querySelector(){return null},addEventListener(){}
};
let nextTimer=0;const timers=new Map();
function setTimeoutFake(cb,time){const id=++nextTimer;timers.set(id,{cb,time});return id;}
function clearTimeoutFake(id){timers.delete(id);}
const tiny={
 calls:[],settings(){return {voiceId:1,speed:.9,voices:[{id:1,name:"Quỳnh Anh"},{id:2,name:"Trúc Ly"},{id:0,name:"Mai Anh"}],rates:[{value:.75,label:"Chậm"},{value:.9,label:"Vừa"},{value:1.1,label:"Nhanh"}]};},
 getStatus(){return {state:"ready",ready:true,modelBytes:14000000};},
 speak(text,options={}){this.calls.push(String(text));spoken.push(String(text));options.onState?.({state:"speaking",message:"Cô đang đọc…"});return true;},
 stop(){},preload(){return true},subscribe(){return ()=>{}},setVoice(){return true},setSpeed(){return true}
};
const win={KidclubVietnameseQuestions:qs,BVHViTTS:tiny,addEventListener(){},scrollTo(){},
 KidclubEffects:{button(){return ""},stop(){},toggle(){},answer(){}}};
vm.runInNewContext(game,{window:win,document,localStorage:memory,setTimeout:setTimeoutFake,clearTimeout:clearTimeoutFake,
 confirm:()=>true});
function click(action,id){
 assert(listeners.click,"Click handler should be attached");
 listeners.click({target:{closest(){return {dataset:{action,id:String(id??"")}}}}});
}
assert(app.innerHTML.includes("20 câu hỏi tiếng Việt"),"Intro must clearly identify the Vietnamese competition");
click("start");
assert(app.innerHTML.includes(qs[0][0]),"First question must render");
assert(spoken.includes(qs[0][0]),"First question must be read when started");
click("hear-choice",1);
assert(spoken.includes(qs[0][1][1]),"Every option should have an independent audio action");
click("explain");
assert(app.innerHTML.includes(qs[0][5]),"Teacher hint should appear without revealing answer");
click("choose",qs[0][2]);
let snapshot=JSON.parse(memory.getItem("be-vui-hoc-kidclub-vietnamese-v1")).kid0;
assert.equal(snapshot.score,1);
click("choose",qs[0][2]); // duplicate click must not add points
assert.equal(JSON.parse(memory.getItem("be-vui-hoc-kidclub-vietnamese-v1")).kid0.score,1);
click("next");
for(let i=1;i<20;i++){
 assert(app.innerHTML.includes(qs[i][0].replace(/"/g,"&quot;")),"Question "+(i+1)+" should render");
 click("choose",qs[i][2]);
 if(i<19)click("next");
}
click("next");
snapshot=JSON.parse(memory.getItem("be-vui-hoc-kidclub-vietnamese-v1")).kid0;
assert.equal(snapshot.phase,"finish");
assert.equal(snapshot.answers.length,20);
assert.equal(snapshot.score,30);
assert.equal(snapshot.best,30);
assert(app.innerHTML.includes("30 ⭐")||app.innerHTML.includes("30 / 30"),"Result must show full points");
assert.equal(memory.getItem("be-vui-hoc-kidclub-quiz-v1"),null,"Do not overwrite English quiz progress");
click("restart");
click("start");
click("choose",(qs[0][2]+1)%3);
snapshot=JSON.parse(memory.getItem("be-vui-hoc-kidclub-vietnamese-v1")).kid0;
assert.equal(snapshot.score,0,"Wrong answers must not earn points");
assert.equal(snapshot.best,30,"Restart should preserve personal best");
console.log("Kidclub Vietnamese checks passed: 20/20 questions, answers, speech, hints, progress, scoring, language isolation.");
