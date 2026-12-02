/* Kidclub Golden Bell: small, predictable, child-friendly coaching interactions.
 * No server, tracking or answer hints. Speech availability depends on Chrome/OS.
 */
(function(){
"use strict";
const AUTO_KEY="be-vui-hoc-kidclub-autoread-v1";
const HINTS=[
 "Mặt trời có màu gì? Con nhìn ba màu và chọn nhé.",
 "Con vật nào phát ra tiếng kêu meow meow? Hãy nhớ tiếng kêu con từng nghe.",
 "Một bàn tay có bao nhiêu ngón? Con giơ một bàn tay lên để đếm nhé.",
 "Loại quả nào vừa tròn vừa có màu đỏ? Con quan sát ba hình.",
 "Bộ phận nào trên khuôn mặt giúp con nhìn thấy mọi vật?",
 "Con vật nào có chiếc cổ rất dài? Con thử nhớ hình dáng các con vật.",
 "Con mang thứ gì ở bàn chân? Hãy xem đồ dùng trong ba hình.",
 "Hình nào không có góc? Con quan sát đường viền của từng hình.",
 "Ai là người dạy con học ở Kidclub?",
 "Khi trời đang mưa, thời tiết được gọi là gì?",
 "Một con nhện có bao nhiêu chân? Hãy thử đếm bằng ngón tay.",
 "Khi pha hai màu đỏ và vàng, mình sẽ có màu nào?",
 "Phương tiện giao thông nào có thể bay trên bầu trời?",
 "Khi đánh răng, con cần đồ vật nào trong ba hình?",
 "Con vật nào sống ở trong nước?",
 "Một cộng với hai bằng mấy? Con thử đếm bằng ngón tay.",
 "Trước lúc đi ngủ, con thường nói câu chào nào?",
 "Con thỏ thường thích ăn loại rau củ nào?",
 "Chiếc xe đạp thường có bao nhiêu bánh?",
 "Big nghĩa là to. Hãy tìm từ có ý nghĩa trái ngược.",
 "Con vật có bốn chân, kêu woof woof là con nào?",
 "Gấu trúc có bộ lông gồm hai màu gì?",
 "Ngày nào đến ngay sau thứ Hai?",
 "Khi bị ốm, con đến đâu để được bác sĩ chăm sóc?",
 "Con dùng đồ vật nào để cắt giấy?",
 "Một tuần có bao nhiêu ngày? Con thử đếm từ thứ Hai đến Chủ nhật.",
 "Một loại quả màu vàng mà các chú khỉ thường thích ăn là quả gì?",
 "Tên đất nước chúng ta đang sống là gì?",
 "Đèn giao thông màu nào có nghĩa là phải dừng lại?",
 "Khi được tặng quà, con sẽ nói lời gì với người tặng?"
];
let autoRead=true;
try{autoRead=localStorage.getItem(AUTO_KEY)!=="off";}catch(e){}
let index=-1,question="",answered=false,hintShown=false,stage=0,bubbleText="",mode="ready",idle=[],session=0,viUtterance=null;
const $=id=>document.getElementById(id);
function schedule(fn,delay){
 const id=setTimeout(()=>{idle=idle.filter(x=>x!==id);fn();},delay);
 idle.push(id);return id;
}
function clearTimers(){idle.forEach(clearTimeout);idle=[];}
function updateBubble(text,nextMode){
 bubbleText=text;
 mode=nextMode||"ready";
 const el=$("coachBubble");
 if(el){el.textContent=text;el.dataset.mode=mode;}
 const avatar=$("coachAvatar");
 if(avatar)avatar.dataset.mode=mode;
}
function setHint(text){
 const wrap=$("coachHint");
 if(!wrap)return;
 wrap.hidden=!hintShown;
 wrap.textContent=hintShown?text:"";
}
function button(){
 return '<button class="btn secondary coach-auto" data-action="toggle-autoread" aria-pressed="'+(autoRead?"true":"false")+'">'+(autoRead?"🔊 Cô tự đọc: Bật":"🔇 Cô tự đọc: Tắt")+'</button>';
}

function speedControls(){
 const engine=window.BeEnglishVoice;
 if(!engine||!engine.getSpeedOptions)return '';
 const current=engine.getSpeedMode();
 return '<div class="reading-speed" role="group" aria-label="Tốc độ đọc tiếng Anh">'+
   '<span class="speed-caption">🎧 Tốc độ cô đọc:</span>'+
   engine.getSpeedOptions().map(option=>
    '<button type="button" class="speed-choice'+(option.value===current?' selected':'')+
    '" data-action="reading-speed" data-speed="'+option.value+
    '" aria-pressed="'+(option.value===current?'true':'false')+'">'+
    (option.value==='very-slow'?'🐌 ':option.value==='slow'?'🐢 ':'🌼 ')+option.label+'</button>'
   ).join('')+'</div>';
}
function changeSpeed(value){
 const engine=window.BeEnglishVoice;
 if(!engine?.setSpeedMode?.(value))return false;
 const mode=engine.getSpeedMode();
 document.querySelectorAll('[data-action="reading-speed"]').forEach(button=>{
  const selected=button.dataset.speed===mode;
  button.classList.toggle('selected',selected);
  button.setAttribute('aria-pressed',selected?'true':'false');
 });
 return true;
}
function panel(){
 return '<div class="coach-panel"><div class="coach-avatar" id="coachAvatar" data-mode="ready" aria-hidden="true">👩‍🏫</div><div class="coach-dialogue"><div class="coach-name">Cô giáo Kidclub</div><p class="coach-bubble" id="coachBubble" data-mode="ready" role="status" aria-live="polite">Con nhìn các hình và chọn câu trả lời nhé!</p><p class="coach-hint" id="coachHint" role="status" hidden></p></div></div>';
}
function restore(){
 if(index<0)return;
 updateBubble(bubbleText||"Con nhìn ba hình và chọn nhé!",mode);
 setHint(HINTS[index]||"Con lắng nghe và quan sát ba hình nhé.");
}
function stopSpeech(){
 try{window.BeEnglishVoice?.stop();}catch(e){}
 if(viUtterance){viUtterance=null;try{window.speechSynthesis?.cancel();}catch(e){}}
}
function leave(){
 session++;clearTimers();stopSpeech();stage=0;
}
function isCurrent(token){return token===session&&!answered&&document.visibilityState!=="hidden"&&!!$("coachBubble");}
function armIdle(){
 clearTimers();
 if(answered||document.visibilityState==="hidden"||stage!==0)return;
 const token=session;
 schedule(()=>{
  if(!isCurrent(token))return;
  stage=1;updateBubble("👋 Cô ở đây nè! Con nhìn từng hình A, B, C nhé.","wave");
  document.querySelector(".choices")?.classList.add("attention");
 },11000);
 schedule(()=>{
  if(!isCurrent(token))return;
  stage=2;
  updateBubble("🌟 Cô đọc lại câu hỏi một lần nữa nhé! Con cứ suy nghĩ từ từ.","help");
  if(autoRead)english("Let's listen one more time. "+question+" Take your time. You can ask for help.",false);
 },24000);
}
function english(text,showStatus){
 const engine=window.BeEnglishVoice;
 if(!engine){
  if(showStatus)updateBubble("Cô chưa đọc được tiếng Anh. Nhờ ba mẹ đọc giúp con nhé.","help");
  armIdle();return false;
 }
 return engine.speak(text,{purpose:'question',onState:s=>{
  if(answered||document.visibilityState==="hidden")return;
  if(showStatus){
   if(s.state==="loading")updateBubble("🔊 Cô đang chuẩn bị đọc câu hỏi…","talk");
   if(s.state==="speaking")updateBubble("👂 Con lắng nghe thật kỹ nhé!","talk");
   if(s.state==="ended"){updateBubble("💛 Cô đọc xong rồi. Con chọn một hình nhé!","ready");armIdle();}
   if(s.state==="error"){updateBubble("Cô chưa đọc được. Con có thể bấm nghe lại nhé!","help");armIdle();}
  }
 }});
}
function begin(i,line,opts={}){
 leave();session++;index=i;question=String(line||"");answered=!!opts.answered;hintShown=false;stage=0;
 updateBubble("👩‍🏫 Hello! Con lắng nghe câu hỏi nhé!","talk");
 setHint("");
 if(answered){updateBubble("Con đã trả lời câu này rồi. Cô chờ con bấm Tiếp tục nhé!","ready");return;}
 const auto=opts.autoSpeak!==false;
 if(auto&&autoRead)readQuestion();
 else{updateBubble("🌈 Con có thể nghe câu hỏi bao nhiêu lần cũng được!","ready");armIdle();}
}
function readQuestion(){
 if(answered||index<0)return;
 stage=0;clearTimers();
 document.querySelector(".choices")?.classList.remove("attention");
 const line=question.replace(/\s*\(Point to your eyes\.\)/i,"");
 english(line,true);
}
function readOption(i,word){
 if(answered||index<0)return;
 stage=0;clearTimers();
 updateBubble("🔊 Cô đang đọc phương án "+String.fromCharCode(65+i)+". Chỉ nghe thôi, chưa chọn đâu nhé!","talk");
 const engine=window.BeEnglishVoice;
 if(!engine){updateBubble("Chrome chưa có giọng tiếng Anh để nghe phương án này.","help");armIdle();return}
 engine.speak(String(word),{purpose:'option',onState:s=>{
  if(answered)return;
  if(s.state==="ended"){updateBubble("Con muốn chọn hình nào? Cô chờ nhé!","ready");armIdle();}
  if(s.state==="error"){updateBubble("Không phát được từ này. Con vẫn chọn bằng hình được nhé!","help");armIdle();}
 }});
}
function viVoice(){
 const synth=window.speechSynthesis;
 if(!synth)return null;
 try{return (synth.getVoices()||[]).find(v=>/^vi([-_]|$)/i.test(v.lang))||null;}catch(e){return null}
}
function explain(){
 if(answered||index<0)return;
 hintShown=true;stage=0;clearTimers();
 const hint=HINTS[index]||"Con nghe lại câu hỏi rồi nhìn ba hình nhé.";
 setHint(hint);updateBubble("💡 Cô giải thích câu hỏi bằng tiếng Việt nhé. Con cứ suy nghĩ từ từ!","help");
 stopSpeech();
 const voice=viVoice();
 if(voice){
  try{
   const u=new SpeechSynthesisUtterance(hint);
   viUtterance=u;u.lang=voice.lang;u.voice=voice;u.rate=.88;
   u.onend=()=>{if(viUtterance!==u)return;viUtterance=null;armIdle();};
   u.onerror=()=>{if(viUtterance!==u)return;viUtterance=null;updateBubble("Cô đã viết gợi ý. Con có thể nhờ ba mẹ đọc cùng nhé.","help");armIdle();};
   window.speechSynthesis.speak(u);
   return;
  }catch(e){viUtterance=null;}
 }
 updateBubble("💛 Cô đã hiện lời giải thích. Nhờ ba mẹ đọc cùng con nếu cần nhé.","help");
 armIdle();
}
const PRAISE=["Great job!","Well done!","Fantastic!","You did it!","Wonderful!"];
function answeredNow(correct){
 clearTimers();session++;answered=true;stage=2;
 stopSpeech();
 updateBubble(correct?"🎉 Giỏi quá! Cô khen con!":"💛 Con đã rất cố gắng! Chúng mình thử câu kế tiếp nhé.",correct?"win":"help");
 if(autoRead){
  const token=session;
  schedule(()=>{
   if(token!==session||document.visibilityState==="hidden")return;
   const phrase=correct?PRAISE[index%PRAISE.length]:"Good try! Let's keep learning!";
   window.BeEnglishVoice?.speak(phrase,{purpose:'praise'});
  },1450);
 }
}
function toggleAuto(){
 autoRead=!autoRead;
 if(!autoRead)stopSpeech();
 try{localStorage.setItem(AUTO_KEY,autoRead?"on":"off");}catch(e){}
 return autoRead;
}
document.addEventListener("visibilitychange",()=>{
 if(document.visibilityState==="hidden"){clearTimers();stopSpeech();}
 else if(!answered&&index>=0){updateBubble("Con có thể bấm Nghe lại hoặc Cô giải thích nhé!","ready");armIdle();}
});
function mount(){
 const card=document.querySelector(".quiz-card");
 if(!card){
  const test=document.querySelector('[data-action="test-voice"]');
  if(test){
   test.insertAdjacentHTML("afterend",button());
   test.closest(".row")?.insertAdjacentHTML("afterend",speedControls());
  }
  return;
 }
 const title=card.querySelector(".question");
 if(title)title.insertAdjacentHTML("afterend",panel());
 const listen=card.querySelector('[data-action="speak"]');
 if(listen){
  listen.textContent="🔊 Nghe lại";
  listen.insertAdjacentHTML("afterend",'<button class="btn secondary" data-action="explain">💡 Cô giải thích</button>'+button());
  const controls=listen.closest(".row");
  controls?.classList.add("coach-controls");
  controls?.insertAdjacentHTML("afterend",speedControls());
 }
 card.querySelectorAll(".choices .choice").forEach((choice,i)=>{
  const wrap=document.createElement("div");
  wrap.className="choice-wrap";
  choice.replaceWith(wrap);
  wrap.appendChild(choice);
  const play=document.createElement("button");
  play.type="button";play.className="option-audio";
  play.dataset.action="hear-choice";play.dataset.id=String(i);
  play.setAttribute("aria-label","Nghe phương án "+String.fromCharCode(65+i));
  play.textContent="🔊";
  wrap.appendChild(play);
 });
 restore();
}
window.KidclubCoach={mount,panel,button,speedControls,changeSpeed,begin,restore,leave,readQuestion,readOption,explain,answeredNow,toggleAuto,isAutoRead:()=>autoRead,hints:HINTS};
})();
