'use strict'
;(async()=>{
const el=document.querySelector('#avatar'),box=document.querySelector('#bubble'),native=window.__TAURI__
const poses=['calm','joy','wink','surprise','shy','drowsy']
let pref={voice:false,minutes:0,swords:true}
try{Object.assign(pref,JSON.parse(localStorage.getItem('desktop-v1')||'{}'))}catch{}
const actor=await Souka.create(el,{params:{showL:pref.swords,showR:pref.swords}})
let timer,reminder,frameTime=0,seq=0,pose=0,lip
function message(text,ms=5000){
 clearTimeout(timer);box.textContent=String(text);box.hidden=false;box.scrollTop=0
 timer=setTimeout(()=>box.hidden=true,ms)
}
function stop(){
 seq++;clearInterval(lip);actor.setSpeech('rest')
 if(window.speechSynthesis)window.speechSynthesis.cancel()
}
function say(text,kana=''){
 stop();text=String(text);message(text,Math.max(5500,text.length*190))
 if(!pref.voice)return
 if(!window.speechSynthesis)return message(text+'\n（読み上げ非対応）',8000)
 const u=new SpeechSynthesisUtterance(text),n=seq
 u.lang='ja-JP'
 const voice=speechSynthesis.getVoices().find(v=>v.localService&&/^ja/i.test(v.lang))
 if(!voice)return message(text+'\n（端末の日本語音声なし）',8000)
 u.voice=voice
 const rows=['あかがさざただなはばぱまやらわぁゃ','いきぎしじちぢにひびぴみりぃ','うくぐすずつづぬふぶぷむゆるぅゅ','えけげせぜてでねへべぺめれぇ','おこごそぞとどのほぼぽもよろをぉょ']
 const vowels=Array.from(kana||text,c=>['a','i','u','e','o'][rows.findIndex(row=>row.includes(c))]||'rest')
 let i=0
 u.onstart=()=>{if(n===seq)lip=setInterval(()=>actor.setSpeech(vowels[i++]||'rest'),145)}
 u.onend=u.onerror=()=>{if(n===seq){clearInterval(lip);actor.setSpeech('rest')}}
 try{speechSynthesis.speak(u)}catch{stop()}
}
function tune(){
 clearInterval(reminder)
 if([30,50,90].includes(pref.minutes))reminder=setInterval(()=>{
 if(!document.hidden)say('ひと息入れませんか？','ひといきいれませんか')
 },pref.minutes*60000)
}
function expression(value){if(poses.includes(value))actor.set({expression:value})}
function action(id){
 if(id==='todo'){window.openPlanner?.();return}
 chat?.action(id)
 if(id==='pose')expression(poses[++pose%poses.length])
 if(id==='voice'){pref.voice=!pref.voice;stop();message(pref.voice?'読み上げ ON':'読み上げ OFF')}
 if(id==='swords'){pref.swords=!pref.swords;actor.set({showL:pref.swords,showR:pref.swords})}
 if(id==='breaks'){const list=[0,30,50,90];pref.minutes=list[(list.indexOf(pref.minutes)+1)%4];tune();message(pref.minutes?'休憩のお知らせ　'+pref.minutes+'分ごと':'休憩のお知らせ OFF')}
 try{localStorage.setItem('desktop-v1',JSON.stringify(pref))}catch{}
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
window.SoukaDesktop=Object.freeze({expression,say,stop,message,vowel:v=>{if(['a','i','u','e','o','rest'].includes(v))actor.setSpeech(v)},look:(x,y)=>actor.look(x,y)})
const chat=window.installChat?.(el,window.SoukaDesktop,native)
if(native){
 await native.event.listen('action',e=>action(e.payload))
 await native.event.listen('notice',e=>message(e.payload))
}
tune()
const h=new Date().getHours()
say(h<5?'ふぁ……夜ふかしだね。無理しないでね。':h<11?'おはよー！今日は何するの？':h<18?'やっほー！待ってたよ。':'こんばんは！今日はどうだった？',h<5?'ふぁ、よふかしだね。むりしないでね':h<11?'おはよー！きょうはなにするの':h<18?'やっほー！まってたよ':'こんばんは！きょうはどうだった')
function draw(t){if(t-frameTime>=32){actor.render((t-frameTime)/1000);frameTime=t}requestAnimationFrame(draw)}
requestAnimationFrame(draw)
})().catch(e=>{const b=document.querySelector('#bubble');b.hidden=false;b.textContent='起動エラー '+e.message})
