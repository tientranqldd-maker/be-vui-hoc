/* Kidclub Vietnamese Golden Bell – two rounds, 20 questions, independent progress. */
(function(){
"use strict";
const QUESTIONS=window.KidclubVietnameseQuestions||[];
const ROUNDS=[["KHÁM PHÁ KHOA HỌC & TỰ NHIÊN","🌿",1],["TOÁN TƯ DUY & KỸ NĂNG SỐNG","🧠",2]];
const STORE="be-vui-hoc-kidclub-vietnamese-v1";
const FAMILY="be-vui-hoc-family-v25";
const AUTO_STORE="be-vui-hoc-kidclub-vn-auto-v1";
const app=document.getElementById("app");
let state={phase:"intro",index:0,score:0,answers:[],reveal:false},active=0,name="Bé",autoRead=true;
let speaker=null,voiceSeq=0,voiceTimer=null,idleTimers=[],idleStage=0,coachText="",coachMode="ready",hintOpen=false,voiceInfo="";
try{autoRead=localStorage.getItem(AUTO_STORE)!=="off";}catch(e){}
function safe(v){return String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function child(){
 try{
  const d=JSON.parse(localStorage.getItem(FAMILY)||"null");
  active=d&&d.active===1?1:0;
  name=d&&d.kids&&d.kids[active]&&d.kids[active].name||"Bé";
 }catch(e){active=0;name="Bé";}
}
function allStored(){try{return JSON.parse(localStorage.getItem(STORE)||"{}")}catch(e){return {}}}
function best(){return Number(allStored()["kid"+active]?.best)||0;}
function save(){
 try{
  const all=allStored(),old=all["kid"+active]||{};
  all["kid"+active]={phase:state.phase,index:state.index,score:state.score,answers:state.answers,
   best:Math.max(Number(old.best)||0,state.phase==="finish"?state.score:0)};
  localStorage.setItem(STORE,JSON.stringify(all));
 }catch(e){status("Không thể lưu tiến độ trên thiết bị.");}
}
function load(){
 child();
 const saved=allStored()["kid"+active];
 if(!saved||!Array.isArray(saved.answers)||saved.answers.length>20||!Number.isInteger(saved.index)||saved.index<0||saved.index>20)return;
 state={
  phase:saved.phase==="finish"?"finish":saved.phase==="play"?"play":"intro",
  index:saved.index,
  score:Math.max(0,Math.min(30,Number(saved.score)||0)),
  answers:saved.answers,
  reveal:saved.index<20&&saved.answers.length>saved.index
 };
 if(state.index===20)state.phase="finish";
}
function head(){return '<header><a class="back" href="./">🏠 Trang chủ</a><div class="kid">🧒 '+safe(name)+'</div></header>';}
function intro(){
 return head()+'<section class="card"><span class="pill">KIDCLUB · LỚP LÁ 5–6 TUỔI</span>'+
 '<div class="art">🏆🔔🇻🇳</div><h1>RUNG CHUÔNG VÀNG</h1><p class="lead">20 câu hỏi tiếng Việt · 2 phần thi</p>'+
 '<nav class="intro-languages" aria-label="Chọn bộ đề"><a href="./kidclub-golden-bell.html">🇬🇧 30 câu tiếng Anh</a>'+
 '<a href="./kidclub-vietnamese.html" aria-current="page">🇻🇳 20 câu tiếng Việt</a></nav>'+
 '<div class="rounds" style="grid-template-columns:repeat(2,minmax(0,1fr))">'+ROUNDS.map((r,i)=>'<div class="round"><span>'+r[1]+'</span><strong>Phần '+(i+1)+'</strong><small>'+safe(r[0])+'</small><small>10 câu · '+r[2]+' điểm/câu</small></div>').join("")+'</div>'+
 '<p class="small">Bé chọn A, B hoặc C. Cô có thể đọc lại câu hỏi, giải thích và khuyến khích bé tự suy nghĩ.</p>'+
 '<div class="row"><button class="btn secondary" data-action="test-voice">🔊 Thử giọng tiếng Việt</button>'+
 '<button class="btn secondary coach-auto" data-action="toggle-auto" aria-pressed="'+(autoRead?"true":"false")+'">'+(autoRead?"🎙 Cô tự đọc: Bật":"🔇 Cô tự đọc: Tắt")+'</button>'+
 (window.KidclubEffects?.button()||"")+'</div><p id="voiceStatus" class="small" role="status">'+safe(voiceInfo)+'</p>'+
 '<div class="row"><button class="btn" data-action="start">🔔 BẮT ĐẦU THI</button></div></section>';
}
function coachPanel(){
 return '<div class="coach-panel"><div class="coach-avatar" id="coachAvatar" data-mode="'+safe(coachMode)+'" aria-hidden="true">👩‍🏫</div>'+
 '<div class="coach-dialogue"><div class="coach-name">Cô giáo Kidclub</div>'+
 '<p class="coach-bubble" id="coachBubble" data-mode="'+safe(coachMode)+'" role="status">'+safe(coachText||"Con nghe câu hỏi và chọn đáp án nhé!")+'</p>'+
 (hintOpen?'<p class="coach-hint" role="status">'+safe(QUESTIONS[state.index][5])+'</p>':"")+'</div></div>';
}
function question(){
 const i=state.index,q=QUESTIONS[i],answered=state.reveal&&state.answers.length>i;
 const userAnswer=state.answers[i],correct=answered&&userAnswer===q[2],roundIndex=Math.floor(i/10),r=ROUNDS[roundIndex];
 return head()+'<div class="stats"><span>'+r[1]+' Phần '+(roundIndex+1)+': '+r[0]+'</span><span>⭐ '+state.score+' điểm</span><span>Câu '+(i+1)+'/20</span></div>'+
 '<div class="meter" aria-label="Tiến độ"><i style="width:'+((i+1)/20*100)+'%"></i></div>'+
 '<section class="card quiz-card '+(answered?(correct?"is-correct":"is-wrong"):"")+'"><div class="pill">Câu hỏi '+(i+1)+'</div>'+
 '<div class="art quiz-art '+(answered?"art-revealed":"art-hidden")+'" aria-hidden="true">'+(answered?q[3][q[2]]:"🔔")+'</div>'+
 '<div class="question" lang="vi">'+safe(q[0])+'</div>'+coachPanel()+
 '<div class="row coach-controls"><button class="btn secondary" data-action="listen">🔊 Nghe lại</button>'+
 '<button class="btn secondary" data-action="explain">💡 Cô giải thích</button>'+
 '<button class="btn secondary coach-auto" data-action="toggle-auto" aria-pressed="'+(autoRead?"true":"false")+'">'+(autoRead?"🎙 Cô tự đọc: Bật":"🔇 Cô tự đọc: Tắt")+'</button>'+
 (window.KidclubEffects?.button()||"")+'</div><p id="voiceStatus" class="small" role="status" aria-live="polite">'+safe(voiceInfo)+'</p>'+
 '<div class="choices">'+q[1].map((value,n)=>'<div class="choice-wrap">'+
 '<button class="choice '+(answered?(n===q[2]?"right":n===userAnswer?"wrong":""):"")+'" data-action="choose" data-id="'+n+'" '+(answered?"disabled":"")+'>'+
 '<span class="letter">'+String.fromCharCode(65+n)+'</span><span class="emoji">'+q[3][n]+'</span><span class="word" lang="vi">'+safe(value)+'</span></button>'+
 '<button class="option-audio" data-action="hear-choice" data-id="'+n+'" aria-label="Nghe phương án '+String.fromCharCode(65+n)+'" type="button">🔊</button></div>').join("")+'</div>'+
 (answered?'<p class="feedback '+(correct?"":"bad")+'" role="status">'+(correct?'👏🎉 Chính xác! Con giỏi lắm!':'💛 Con đã cố gắng! Đáp án đúng: '+safe(q[1][q[2]]))+'</p>'+
 '<div class="row"><button class="btn" data-action="next">'+(i===19?"🏆 XEM KẾT QUẢ":i===9?"🚀 SANG PHẦN 2":"CÂU TIẾP THEO ➜")+'</button></div>':"")+
 '</section><p class="small" style="text-align:center;margin-top:22px">Tối đa 30 điểm · Không loại bé nếu trả lời sai.</p>';
}
function finish(){
 const correct=state.answers.filter((v,i)=>v===QUESTIONS[i][2]).length;
 return head()+'<section class="card"><span class="pill">KIDCLUB · RUNG CHUÔNG VÀNG TIẾNG VIỆT</span>'+
 '<div class="art">🏆🎊🇻🇳</div><h1>CHÚC MỪNG '+safe(name).toUpperCase()+'!</h1>'+
 '<p class="summary">Con đã hoàn thành cả 20 câu hỏi!</p><div class="result">'+state.score+' / 30 ⭐</div>'+
 '<p class="lead">Trả lời đúng '+correct+'/20 câu · Điểm cao nhất: '+Math.max(best(),state.score)+'/30</p>'+
 '<div class="row"><button class="btn" data-action="restart">🔁 Thi lại</button>'+
 '<a href="./" class="btn secondary" style="text-decoration:none">🏡 Về lớp học</a></div>'+
 '<details><summary>📋 Xem lại những câu chưa đúng</summary>'+
 state.answers.map((v,i)=>v===QUESTIONS[i][2]?"":'<p><b>Câu '+(i+1)+':</b> '+safe(QUESTIONS[i][0])+'<br>✅ '+safe(QUESTIONS[i][1][QUESTIONS[i][2]])+'</p>').filter(Boolean).join("")+'</details></section>';
}
function render(){
 child();
 app.innerHTML=state.phase==="intro"?intro():state.phase==="finish"?finish():question();
}
function status(msg){
 voiceInfo=String(msg||"");
 const el=document.getElementById("voiceStatus");if(el)el.textContent=voiceInfo;
}
function coach(msg,mode){
 coachText=String(msg||"");
 coachMode=mode||"ready";
 const bubble=document.getElementById("coachBubble");
 if(bubble){bubble.textContent=coachText;bubble.dataset.mode=coachMode;}
 const avatar=document.getElementById("coachAvatar");
 if(avatar)avatar.dataset.mode=coachMode;
}
function voices(){
 if(!window.speechSynthesis)return [];
 try{return (window.speechSynthesis.getVoices()||[]).filter(v=>/^vi([-_]|$)/i.test(v.lang)).sort((a,b)=>
  Number(/ho[aà]i.?my|female|microsoft an\b|linh/i.test(b.name))-Number(/ho[aà]i.?my|female|microsoft an\b|linh/i.test(a.name))||
  Number(b.lang==="vi-VN")-Number(a.lang==="vi-VN"));}
 catch(e){return [];}
}
function voiceCheck(){
 if(!window.speechSynthesis){status("⚠️ Trình duyệt chưa hỗ trợ giọng đọc.");return;}
 const list=voices();
 status(list.length?'✅ Giọng tiếng Việt: '+list[0].name+'.':
 '⚠️ Chrome chưa có giọng tiếng Việt. Câu hỏi và gợi ý vẫn hiển thị; ba mẹ có thể đọc cùng bé.');
}
function clearVoice(){
 voiceSeq++;
 if(voiceTimer!==null){clearTimeout(voiceTimer);voiceTimer=null;}
 speaker=null;
 try{window.speechSynthesis?.cancel();}catch(e){}
}
function speak(text,onEnd){
 clearVoice();
 const synth=window.speechSynthesis;
 if(!synth||typeof SpeechSynthesisUtterance==="undefined"){voiceCheck();if(onEnd)onEnd();return false;}
 const voice=voices()[0];
 if(!voice){
  status("⚠️ Không có giọng tiếng Việt trên máy. Con có thể đọc cùng ba mẹ nhé!");
  if(onEnd)onEnd();
  return false;
 }
 const token=voiceSeq;
 try{
  const u=new SpeechSynthesisUtterance(String(text||""));
  speaker=u;u.voice=voice;u.lang=voice.lang;u.rate=.89;u.pitch=1;u.volume=1;
  u.onstart=()=>{
   if(token!==voiceSeq||speaker!==u)return;
   if(voiceTimer!==null)clearTimeout(voiceTimer);
   status("🔊 Cô đang đọc bằng "+voice.name+"…");coach(coachText||"👂 Con nghe thật kỹ nhé!","talk");
   voiceTimer=setTimeout(()=>{if(token!==voiceSeq||speaker!==u)return;clearVoice();status("⚠️ Giọng đọc bị đứng. Con bấm Nghe lại nhé!");if(onEnd)onEnd();},Math.max(22000,Math.min(45000,text.length*360)));
  };
  const done=()=>{
   if(token!==voiceSeq||speaker!==u)return;
   if(voiceTimer!==null){clearTimeout(voiceTimer);voiceTimer=null;}
   speaker=null;status("🔁 Con có thể nghe lại nhé!");
   if(onEnd)onEnd();
  };
  u.onend=done;
  u.onerror=e=>{
   if(token!==voiceSeq||speaker!==u)return;
   if(voiceTimer!==null){clearTimeout(voiceTimer);voiceTimer=null;}
   speaker=null;
   if(e.error!=="canceled"&&e.error!=="interrupted")status("⚠️ Chưa đọc được tiếng Việt ("+(e.error||"lỗi thiết bị")+").");
   if(onEnd)onEnd();
  };
  status("⏳ Đang mở giọng tiếng Việt…");
  synth.speak(u);
  voiceTimer=setTimeout(()=>{if(token!==voiceSeq||speaker!==u)return;clearVoice();status("⚠️ Chrome chưa bắt đầu đọc. Con bấm lại nhé!");if(onEnd)onEnd();},9500);
  return true;
 }catch(e){status("⚠️ Không mở được giọng đọc.");if(onEnd)onEnd();return false;}
}
function clearIdle(){idleTimers.forEach(clearTimeout);idleTimers=[];}
function scheduleIdle(){
 clearIdle();
 if(state.phase!=="play"||state.reveal||idleStage!==0||document.visibilityState==="hidden")return;
 const current=state.index;
 idleTimers.push(setTimeout(()=>{
  if(state.phase!=="play"||state.reveal||state.index!==current||document.visibilityState==="hidden")return;
  idleStage=1;
  coach("👋 Cô ở đây nè! Con nhìn từng hình A, B, C nhé!","wave");
  document.querySelector(".choices")?.classList.add("attention");
  if(autoRead)speak("Con cứ bình tĩnh nhé. Cô tin con sẽ làm được.");
 },11000));
 idleTimers.push(setTimeout(()=>{
  if(state.phase!=="play"||state.reveal||state.index!==current||document.visibilityState==="hidden")return;
  idleStage=2;
  coach("🌟 Cô sẽ đọc lại câu hỏi một lần nữa cho con nhé!","help");
  if(autoRead)speak(QUESTIONS[current][0]+". Con hãy suy nghĩ từ từ nhé.");
 },24000));
}
function begin(shouldSpeak){
 clearIdle();clearVoice();idleStage=0;hintOpen=false;voiceInfo="";
 coachText="👩‍🏫 Con lắng nghe câu hỏi rồi tự chọn hình nhé!";coachMode="talk";
 render();
 if(shouldSpeak&&autoRead)readQuestion();else{
  coach("🌈 Con có thể bấm Nghe lại hoặc Cô giải thích bất cứ lúc nào!","ready");
  scheduleIdle();
 }
}
function readQuestion(){
 if(state.phase!=="play"||state.reveal)return;
 clearIdle();idleStage=0;
 document.querySelector(".choices")?.classList.remove("attention");
 coach("👂 Con lắng nghe câu hỏi nhé!","talk");
 speak(QUESTIONS[state.index][0],()=>{
  if(state.phase!=="play"||state.reveal)return;
  coach("💛 Con suy nghĩ và chọn hình nhé!","ready");
  scheduleIdle();
 });
}
function readChoice(n){
 if(state.phase!=="play"||state.index>=QUESTIONS.length||n<0||n>2)return;
 clearIdle();idleStage=0;
 coach("🔊 Cô đọc phương án "+String.fromCharCode(65+n)+" nhé. Nghe không phải là chọn đâu!","talk");
 const optionText=state.index===14?String(QUESTIONS[state.index][1][n]).split("").map(c=>({"0":"không","1":"một","2":"hai","3":"ba","4":"bốn","5":"năm"}[c]||c)).join(", "):QUESTIONS[state.index][1][n];
 speak(optionText,()=>{
  if(state.phase!=="play"||state.reveal)return;
  coach("Con đã nghe xong. Bây giờ con chọn hình nhé!","ready");scheduleIdle();
 });
}
function explain(){
 if(state.phase!=="play"||state.reveal)return;
 clearIdle();idleStage=0;hintOpen=true;
 coach("💡 Cô giải thích một chút nhé. Con tự chọn đáp án nào!","help");
 render();
 speak(QUESTIONS[state.index][5],()=>{
  if(state.phase!=="play"||state.reveal)return;
  coach("Con thử suy nghĩ thêm và chọn nhé!","ready");scheduleIdle();
 });
}
function answer(n){
 if(state.phase!=="play"||state.reveal||!Number.isInteger(n)||n<0||n>2)return;
 clearIdle();clearVoice();
 const correct=n===QUESTIONS[state.index][2],round=Math.floor(state.index/10);
 state.answers[state.index]=n;
 if(correct)state.score+=ROUNDS[round][2];
 state.reveal=true;save();
 coachText=correct?"🎉 Con giỏi lắm! Cô khen con!":"💛 Không sao đâu! Con đã rất cố gắng!";coachMode=correct?"win":"help";
 render();
 window.KidclubEffects?.answer(correct);
 const at=state.index;
 idleTimers.push(setTimeout(()=>{
  if(state.phase!=="play"||!state.reveal||state.index!==at||document.visibilityState==="hidden")return;
  speak(correct?"Chính xác! Cô khen con!":"Con đã rất cố gắng. Mình cùng học tiếp nhé!");
 },1550));
}
function next(){
 if(state.phase!=="play"||!state.reveal)return;
 clearIdle();clearVoice();window.KidclubEffects?.stop();
 state.index++;state.reveal=false;
 if(state.index===QUESTIONS.length){state.phase="finish";save();render();window.scrollTo(0,0);return;}
 save();begin(true);window.scrollTo(0,0);
}
function restart(){
 if(!confirm("Bắt đầu cuộc thi mới? Điểm tốt nhất vẫn được giữ."))return;
 clearIdle();clearVoice();window.KidclubEffects?.stop();
 state={phase:"intro",index:0,score:0,answers:[],reveal:false};save();render();voiceCheck();
}
app.addEventListener("click",e=>{
 const btn=e.target.closest("[data-action]");if(!btn)return;
 const action=btn.dataset.action,index=Number(btn.dataset.id);
 if(action==="start"){
  clearIdle();clearVoice();window.KidclubEffects?.stop();
  state={phase:"play",index:0,score:0,answers:[],reveal:false};save();begin(true);
 }else if(action==="listen")readQuestion();
 else if(action==="hear-choice")readChoice(index);
 else if(action==="explain")explain();
 else if(action==="choose")answer(index);
 else if(action==="next")next();
 else if(action==="restart")restart();
 else if(action==="test-voice")speak("Xin chào! Cô và con cùng thi Rung chuông vàng nhé!");
 else if(action==="toggle-sound"){window.KidclubEffects?.toggle();render();if(state.phase==="intro")voiceCheck();}
 else if(action==="toggle-auto"){
  autoRead=!autoRead;try{localStorage.setItem(AUTO_STORE,autoRead?"on":"off");}catch(e){}
  if(!autoRead)clearVoice();
  render();if(state.phase==="intro")voiceCheck();
 }
});
document.addEventListener("visibilitychange",()=>{
 if(document.visibilityState==="hidden"){clearIdle();clearVoice();window.KidclubEffects?.stop();}
 else if(state.phase==="play"&&!state.reveal){coach("Con có thể nghe lại câu hỏi bất cứ lúc nào nhé!","ready");idleStage=0;scheduleIdle();}
});
window.addEventListener("pagehide",()=>{clearIdle();clearVoice();window.KidclubEffects?.stop();});
if("speechSynthesis" in window)window.speechSynthesis.addEventListener?.("voiceschanged",()=>{
 if(state.phase==="intro"||!speaker)voiceCheck();
});
if(QUESTIONS.length!==20||QUESTIONS.some(q=>q.length!==6||q[1].length!==3||q[3].length!==3))throw Error("Bộ 20 câu Kidclub tiếng Việt chưa hợp lệ");
load();render();voiceCheck();
if(state.phase==="play"){coach("Con có thể nghe lại hoặc nhờ cô giải thích nhé!","ready");scheduleIdle();}
})();
