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
let speaker=null,voiceSeq=0,voiceTimer=null,voiceWaitTimer=null,idleTimers=[],idleStage=0,coachText="",coachMode="ready",hintOpen=false,voiceInfo="",selectedVoiceURI="";
const VOICE_STORE="be-vui-hoc-kidclub-vi-voice-v1";
try{selectedVoiceURI=localStorage.getItem(VOICE_STORE)||"";}catch(e){}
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
 '<div class="row"><button class="btn" data-action="start">🔔 BẮT ĐẦU THI</button></div>'+voicePicker()+'</section>';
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
 voicePicker()+'<div class="choices">'+q[1].map((value,n)=>'<div class="choice-wrap">'+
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
 try{
  return (window.speechSynthesis.getVoices()||[]).filter(v=>/^vi([-_]|$)/i.test(v.lang))
   .sort((a,b)=>Number(/ho[aà]i.?my|female|microsoft an\b|linh/i.test(b.name))-Number(/ho[aà]i.?my|female|microsoft an\b|linh/i.test(a.name))||String(a.name).localeCompare(String(b.name)));
 }catch(e){return [];}
}
function selectedVoice(){
 const available=voices();
 return available.find(v=>v.voiceURI===selectedVoiceURI)||available[0]||null;
}
function allBrowserVoices(){
 if(!window.speechSynthesis)return [];
 try{return window.speechSynthesis.getVoices()||[];}catch(e){return [];}
}
function voiceReport(){
 const list=allBrowserVoices(),vietnamese=voices();
 return 'Bé Vui Học - Kiểm tra giọng đọc Chrome\\n'+
 'Tổng số giọng: '+list.length+'; giọng tiếng Việt: '+vietnamese.length+'\\n'+
 (list.length?list.map(v=>v.name+' | '+v.lang+' | '+(v.localService?'cục bộ':'dịch vụ trình duyệt')).join('\\n'):'Chrome chưa cung cấp danh sách giọng nào.');
}
function voicePicker(){
 const list=voices(),all=allBrowserVoices();
 return '<details class="voice-settings"><summary>🎤 Kiểm tra / chọn giọng tiếng Việt</summary>'+
 '<p class="small">Chrome tìm thấy <strong>'+all.length+'</strong> giọng, trong đó có <strong>'+list.length+'</strong> giọng tiếng Việt.</p>'+
 (list.length?'<label for="voiceSelection">Chọn giọng đọc tiếng Việt thực sự</label><select id="voiceSelection" aria-label="Chọn giọng đọc tiếng Việt">'+
 list.map(v=>'<option value="'+safe(v.voiceURI)+'" '+(selectedVoice()?.voiceURI===v.voiceURI?'selected':'')+'>'+safe(v.name)+' ('+safe(v.lang)+')</option>').join('')+'</select>':
 '<p class="small">⚠️ Không tìm thấy giọng vi-VN. Máy Windows X-Lite có thể đã bỏ thành phần Speech. Nhấn Windows + Ctrl + N → Thêm giọng nói cũ → Quản lý giọng nói → Thêm giọng nói → Vietnamese, rồi đóng và mở lại Chrome. Nếu Windows X-Lite không có các mục này, cần phục hồi thành phần giọng nói của hệ điều hành.</p>'+
 '<p class="small">Không dùng giọng Anh mặc định để đọc tiếng Việt vì sẽ sai dấu và phát âm.</p>')+
 '<div class="row"><button type="button" class="btn secondary" data-action="refresh-voices">🔄 Kiểm tra lại</button>'+
 '<button type="button" class="btn secondary" data-action="copy-voice-report">📋 Sao chép danh sách giọng</button>'+
 (list.length?'<button type="button" class="btn secondary" data-action="test-voice">🔊 Thử giọng đã chọn</button>':'')+
 '<button type="button" class="btn secondary" data-action="stop-voice">⏹ Dừng đọc</button></div></details>';
}
function refreshVoicePicker(){
 const old=document.querySelector(".voice-settings");
 if(!old)return;
 const isOpen=old.open;
 old.outerHTML=voicePicker();
 const current=document.querySelector(".voice-settings");
 if(current)current.open=isOpen;
}
function voiceCheck(){
 if(!window.speechSynthesis){status("⚠️ Chrome không hỗ trợ đọc văn bản trên thiết bị này.");return;}
 const available=voices();
 status(available.length?'✅ Có '+available.length+' giọng tiếng Việt; đang chọn '+selectedVoice().name+'.':
 '⚠️ Chưa tìm thấy giọng tiếng Việt trên Chrome. Bấm “Kiểm tra / chọn giọng” để thử hoặc xem hướng dẫn.');
 refreshVoicePicker();
}
function clearVoice(){
 voiceSeq++;
 if(voiceTimer!==null){clearTimeout(voiceTimer);voiceTimer=null;}
 if(voiceWaitTimer!==null){clearTimeout(voiceWaitTimer);voiceWaitTimer=null;}
 speaker=null;
 try{window.speechSynthesis?.cancel();}catch(e){}
}
function speak(text,onEnd){
 clearVoice();
 const synth=window.speechSynthesis;
 if(!synth||typeof SpeechSynthesisUtterance==="undefined"){
  status("⚠️ Thiết bị không có công cụ đọc văn bản.");if(onEnd)onEnd();return false;
 }
 const token=voiceSeq;
 const normalizedText=String(text||"").trim();
 if(!normalizedText){status("⚠️ Chưa có nội dung để đọc.");if(onEnd)onEnd();return false;}
 function reportFailure(message){
  if(token!==voiceSeq)return;
  status(message);
  if(onEnd)onEnd();
 }
 function beginSpeech(afterWait){
  if(token!==voiceSeq)return false;
  const chosen=selectedVoice();
  if(!chosen){
   // Chrome may enumerate voices asynchronously. Give it one bounded opportunity.
   let all=[];
   try{all=synth.getVoices()||[];}catch(e){}
   if(!afterWait&&all.length===0){
    status("⏳ Đang chờ Chrome tải giọng tiếng Việt…");
    voiceWaitTimer=setTimeout(()=>{voiceWaitTimer=null;beginSpeech(true);},1300);
    return true;
   }
   reportFailure("⚠️ Máy này chưa có giọng tiếng Việt trong Chrome. Mở “Kiểm tra / chọn giọng” để xem hướng dẫn Windows X-Lite.");
   return false;
  }
  try{
   const utterance=new SpeechSynthesisUtterance(normalizedText);
   speaker=utterance;
   utterance.lang=chosen.lang;
   utterance.voice=chosen;
   utterance.rate=.88;utterance.pitch=1;utterance.volume=1;
   const name=chosen.name;
   utterance.onstart=()=>{
    if(token!==voiceSeq||speaker!==utterance)return;
    if(voiceTimer!==null)clearTimeout(voiceTimer);
    status("🔊 Đang đọc bằng "+name+"…");
    coach(coachText||"👂 Con nghe thật kỹ nhé!","talk");
    voiceTimer=setTimeout(()=>{
     if(token!==voiceSeq||speaker!==utterance)return;
     clearVoice();status("⚠️ Giọng đọc bị ngắt giữa câu. Hãy bấm Nghe lại hoặc chọn giọng khác.");
     if(onEnd)onEnd();
    },Math.max(22000,Math.min(50000,normalizedText.length*380)));
   };
   utterance.onend=()=>{
    if(token!==voiceSeq||speaker!==utterance)return;
    if(voiceTimer!==null){clearTimeout(voiceTimer);voiceTimer=null;}
    speaker=null;status("✅ Đã đọc xong; con có thể nghe lại.");
    if(onEnd)onEnd();
   };
   utterance.onerror=e=>{
    if(token!==voiceSeq||speaker!==utterance)return;
    if(voiceTimer!==null){clearTimeout(voiceTimer);voiceTimer=null;}
    speaker=null;
    if(e.error==="canceled"||e.error==="interrupted")return;
    reportFailure("⚠️ Giọng "+name+" gặp lỗi "+(e.error||"phát âm thanh")+". Hãy chọn giọng khác hoặc kiểm tra âm lượng.");
   };
   status("⏳ Đang chuẩn bị giọng "+name+"…");
   synth.speak(utterance);
   voiceTimer=setTimeout(()=>{
    if(token!==voiceSeq||speaker!==utterance)return;
    clearVoice();status("⚠️ Chrome không bắt đầu đọc. Hãy bấm lại hoặc đổi giọng trong phần cài đặt.");
    if(onEnd)onEnd();
   },10000);
   return true;
  }catch(e){
   speaker=null;reportFailure("⚠️ Không khởi động được giọng đọc trên Chrome.");return false;
  }
 }
 return beginSpeech(false);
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
 else if(action==="refresh-voices"){voiceCheck();status(voices().length?"✅ Chrome đã nhận giọng tiếng Việt.":"⚠️ Vẫn chưa có giọng tiếng Việt trong Chrome trên máy này.");}
 else if(action==="copy-voice-report"){
  const report=voiceReport();
  try{
   if(navigator.clipboard?.writeText){
    navigator.clipboard.writeText(report).then(()=>status("✅ Đã sao chép danh sách giọng.")).catch(()=>window.prompt?.("Sao chép kết quả giọng đọc:",report));
   }else window.prompt?.("Sao chép kết quả giọng đọc:",report);
  }catch(e){window.prompt?.("Sao chép kết quả giọng đọc:",report);}
 }
 else if(action==="stop-voice"){clearVoice();status("Đã dừng đọc.");}
 else if(action==="toggle-sound"){window.KidclubEffects?.toggle();render();if(state.phase==="intro")voiceCheck();}
 else if(action==="toggle-auto"){
  autoRead=!autoRead;try{localStorage.setItem(AUTO_STORE,autoRead?"on":"off");}catch(e){}
  if(!autoRead)clearVoice();
  render();if(state.phase==="intro")voiceCheck();
 }
});
app.addEventListener("change",e=>{
 if(e.target?.id==="voiceSelection"){
  selectedVoiceURI=String(e.target.value||"");
  try{localStorage.setItem(VOICE_STORE,selectedVoiceURI);}catch(e){}
  clearVoice();voiceCheck();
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
