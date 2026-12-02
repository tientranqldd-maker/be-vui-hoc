/* Kidclub Golden Bell – playful local sounds and celebrations, no network/audio files. */
(function(){
"use strict";
const KEY="be-vui-hoc-kidclub-effects-v1";
let enabled=true,context=null,bus=null;
try{enabled=localStorage.getItem(KEY)!=="off";}catch(e){}
function isEnabled(){return enabled;}
function toggle(){
 enabled=!enabled;
 try{localStorage.setItem(KEY,enabled?"on":"off");}catch(e){}
 if(!enabled)stop();
 return enabled;
}
function button(){
 return '<button class="btn secondary sound-toggle" type="button" data-action="toggle-sound" aria-pressed="'+(enabled?"true":"false")+'">'+(enabled?"🔔 Hiệu ứng: Bật":"🔕 Hiệu ứng: Tắt")+'</button>';
}
function stop(){
 if(!context||!bus)return;
 try{bus.gain.setTargetAtTime(0,context.currentTime,.012);}catch(e){}
 bus=null;
}
function sound(correct){
 if(!enabled)return;
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return;
 try{
  if(!context||context.state==="closed")context=new Audio();
  if(context.state==="suspended")context.resume().catch(()=>{});
  stop();
  const ctx=context,output=ctx.createGain(),start=ctx.currentTime+.025;
  bus=output;output.gain.value=.72;output.connect(ctx.destination);
  const note=(pitch,at,length,vol,wave)=>{
   const osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type=wave||"sine";osc.frequency.setValueAtTime(pitch,at);
   gain.gain.setValueAtTime(.0001,at);
   gain.gain.exponentialRampToValueAtTime(vol,at+.015);
   gain.gain.exponentialRampToValueAtTime(.0001,at+length);
   osc.connect(gain);gain.connect(output);osc.start(at);osc.stop(at+length+.02);
  };
  if(!correct){
   // Gentle descending notes, not a frightening buzzer.
   note(392,start,.16,.105,"sine");
   note(330,start+.16,.24,.095,"sine");
   return;
  }
  // Thirteen short filtered noise bursts form a hand-clap applause effect.
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.13),ctx.sampleRate);
  const sample=buffer.getChannelData(0);
  for(let i=0;i<sample.length;i++)sample[i]=Math.random()*2-1;
  for(let i=0;i<13;i++){
   const at=start+.045+i*.085+(i%3)*.009;
   const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();
   src.buffer=buffer;
   filter.type="bandpass";filter.frequency.value=1400+(i%4)*240;filter.Q.value=.65;
   amp.gain.setValueAtTime(.0001,at);
   amp.gain.exponentialRampToValueAtTime(.24+(i%3)*.025,at+.004);
   amp.gain.exponentialRampToValueAtTime(.0001,at+.082);
   src.connect(filter);filter.connect(amp);amp.connect(output);
   src.start(at);src.stop(at+.09);
  }
  note(659,start+.08,.17,.07,"triangle");
  note(784,start+.28,.18,.07,"triangle");
  note(988,start+.49,.31,.09,"triangle");
 }catch(e){/* Sound is decorative, never block answers or points. */}
}
function animate(correct){
 const card=document.querySelector(".quiz-card");
 if(!card)return;
 card.classList.add(correct?"is-correct":"is-wrong");
 if(!correct||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return;
 const burst=document.createElement("div");
 burst.className="confetti";burst.setAttribute("aria-hidden","true");
 const marks=["⭐","🎉","✨","🌟"];
 for(let i=0;i<20;i++){
  const piece=document.createElement("span"),angle=i*Math.PI*2/20,distance=125+(i%5)*27;
  piece.textContent=marks[i%marks.length];
  piece.style.setProperty("--x",Math.round(Math.cos(angle)*distance)+"px");
  piece.style.setProperty("--y",Math.round(Math.sin(angle)*distance+75)+"px");
  piece.style.setProperty("--rot",((i%2?-1:1)*(120+i*17))+"deg");
  piece.style.setProperty("--delay",(i%4*32)+"ms");
  burst.appendChild(piece);
 }
 card.appendChild(burst);
 setTimeout(()=>burst.remove(),1700);
}
function answer(correct){sound(correct);animate(correct);}
window.KidclubEffects={button,toggle,isEnabled,stop,answer};
})();
