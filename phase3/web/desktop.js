'use strict'
;(async()=>{
const el=document.querySelector('#avatar'),box=document.querySelector('#bubble'),native=window.__TAURI__
const poses=Object.keys(StudioLive.names)
let pref={voice:false,minutes:0,swords:true}
try{Object.assign(pref,JSON.parse(localStorage.getItem('desktop-v1')||'{}'))}catch{}
const actor=await Souka.create(el,{params:{showL:pref.swords,showR:pref.swords}})
const rig=actor.rig,seen=new Set()
let timer,reminder,frameTime=0,seq=0,pose=0,lip,release,serial=0
function save(){try{localStorage.setItem('desktop-v1',JSON.stringify(pref))}catch{}}
function message(text,ms=5000){
 clearTimeout(timer);box.textContent=String(text);box.hidden=false;box.scrollTop=0
 if(ms)timer=setTimeout(()=>box.hidden=true,ms)
}
function stop(){
 seq++;clearTimeout(release);clearTimeout(timer);clearInterval(lip)
 rig.cue=null;rig.play(null);actor.setSpeech('rest');box.hidden=true
 if(window.speechSynthesis)window.speechSynthesis.cancel()
}
const rows=['あかがさざただなはばぱまやらわぁゃ','いきぎしじちぢにひびぴみりぃ','うくぐすずつづぬふぶぷむゆるぅゅ','えけげせぜてでねへべぺめれぇ','おこごそぞとどのほぼぽもよろをぉょ']
function speak(text,kana,enabled){
 const rate=adjust.voice.rate
 const vowels=Array.from((kana||text).replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)),(c,i)=>{
  const index=rows.findIndex(row=>row.includes(c))
  return 'aiueo'[index]||(/[一-龯a-z0-9]/i.test(c)?'aeiou'[i%5]:'rest')
 })
 const n=seq
 let i=0
 function tick(){
  if(n!==seq)return
  actor.setSpeech(vowels[i++]||'rest')
  if(i>vowels.length)clearInterval(lip)
 }
 lip=setInterval(tick,145/Math.max(.1,Math.min(10,rate)));tick()
 if(!enabled||!pref.voice||!window.speechSynthesis)return
 try{
  const voice=speechSynthesis.getVoices().find(v=>v.localService&&/^ja(-|$)/i.test(v.lang))
  if(!voice)return
  const u=new SpeechSynthesisUtterance(text)
  Object.assign(u,{voice,lang:'ja-JP',pitch:adjust.voice.pitch,rate})
  u.onboundary=e=>{if(n===seq&&!kana&&Number.isInteger(e.charIndex))i=e.charIndex}
  u.onend=()=>{if(n===seq){clearInterval(lip);actor.setSpeech('rest')}}
  speechSynthesis.speak(u)
 }catch{} // Captions and the vowel timer remain available.
}
function run(raw,kana='',internal=false){
 const c=StudioLive.normalizeCue(raw)
 if(!internal){if(seen.has(c.id))return false;seen.add(c.id)}
 stop()
 if(c.holdSec===null)return true
 rig.cue=c;rig.play(c.motion)
 if(c.text){message(c.text,0);if(c.state!=='thinking')speak(c.text,kana,c.speak!==false)}
 if(c.holdSec>0)release=setTimeout(stop,c.holdSec*1000)
 return true
}
function perform(c,kana){return run({...c,id:++serial},kana,true)}
function respond({reply,expression,motion,kana}){
 reply=String(reply).slice(0,4000)
 const guess=StudioLive.suggest(reply)
 const face=expression||guess.expression
 const action=motion||({joy:'jump',smile:'nod',relieved:'nod',nervous:'tilt',sad:'nod',shy:'tilt',surprise:'tilt',sleep:'breeze',drowsy:'breeze'}[face]||guess.motion)
 perform({expression:face,motion:action,text:reply,holdSec:Math.min(3600,Math.max(4,1+reply.length*.19/Math.max(.1,Math.min(1,adjust.voice.rate))))},kana)
}
function say(reply,kana){respond({reply,kana})}
function thinking(){perform({expression:'nervous',motion:'tilt',text:'考え中…',state:'thinking',speak:false,holdSec:0})}
function expression(value){if(poses.includes(value)){stop();pose=poses.indexOf(value);actor.set({expression:value})}}
if(poses.includes(pref.pose))expression(pref.pose)
const adjust=installAdjust(actor,pref,save,{expression,preview:motion=>perform({motion})})
function tune(){
 clearInterval(reminder)
 if([30,50,90].includes(pref.minutes))reminder=setInterval(()=>{
 if(!document.hidden&&!rig.cue)say('ひと息入れませんか？','ひといきいれませんか')
 },pref.minutes*60000)
}

function action(id){
 chat?.action(id)
 if(id==='adjust')adjust.toggle()
 if(id==='chat'||id==='pass')adjust.hide()
 if(id==='room')adjust.toggleRoom()
 if(id==='pose')expression(pref.pose=poses[(pose+1)%poses.length])
 if(id==='voice'){pref.voice=!pref.voice;stop();message(pref.voice?'読み上げ ON':'読み上げ OFF')}
 if(id==='swords'){pref.swords=!pref.swords;actor.set({showL:pref.swords,showR:pref.swords});adjust.persist()}
 if(id==='breaks'){const list=[0,30,50,90];pref.minutes=list[(list.indexOf(pref.minutes)+1)%4];tune();message(pref.minutes?'休憩のお知らせ　'+pref.minutes+'分ごと':'休憩のお知らせ OFF')}
 save()
}
function resize(){el.width=Math.round(el.clientWidth*devicePixelRatio);el.height=Math.round(el.clientHeight*devicePixelRatio)}
resize();window.addEventListener('resize',resize)
let down=null
el.onpointerup=el.onpointercancel=()=>down=null
el.onpointermove=e=>{
 if(down&&(e.buttons&1)&&!chat?.open()&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>5){
  down=null
  native.window.getCurrentWindow().startDragging().catch(()=>message('ドラッグできません'))
 }
 const r=el.getBoundingClientRect();actor.look(2*(e.clientX-r.left)/r.width-1,2*(e.clientY-r.top)/r.height-1)}
el.onpointerleave=()=>actor.look(0,0,0)
el.onpointerdown=e=>{down=e.button===0&&native&&!chat?.open()?{x:e.clientX,y:e.clientY}:null}
window.SoukaDesktop=Object.freeze({cue:c=>run(c),thinking,respond,exportSettings:adjust.dump,importSettings:d=>adjust.importSettings(d),expression,say,stop,message,vowel:v=>{if(['a','i','u','e','o','rest'].includes(v))actor.setSpeech(v)},look:(x,y)=>actor.look(x,y)})
const chat=window.installChat?.(el,window.SoukaDesktop,native)
el.addEventListener?.('dblclick',adjust.hide)
if(native){
 adjust.refresh(()=>native.core.invoke('public_settings'))
 await native.event.listen('action',e=>action(e.payload))
 await native.event.listen('notice',e=>message(e.payload))
}
tune()
const h=new Date().getHours()
respond({expression:h<5?'relieved':'smile',motion:'nod',reply:h<5?'ふぁ……夜ふかしだね。無理しないでね。':h<11?'おはよー！今日は何するの？':h<18?'やっほー！待ってたよ。':'こんばんは！今日はどうだった？',kana:h<5?'ふぁ、よふかしだね。むりしないでね':h<11?'おはよー！きょうはなにするの':h<18?'やっほー！まってたよ':'こんばんは！きょうはどうだった'})
function draw(t){if(t-frameTime>=32){actor.render((t-frameTime)/1000);frameTime=t}requestAnimationFrame(draw)}
requestAnimationFrame(draw)
})().catch(e=>{const b=document.querySelector('#bubble');b.hidden=false;b.textContent='起動エラー '+e.message})
