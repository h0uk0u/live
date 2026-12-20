'use strict'
window.installChat=(avatar,desktop,native)=>{
 const get=id=>document.getElementById(id)
 const panel=get('panel'),input=get('question'),settings=get('settings'),url=get('endpoint'),mic=get('mic')
 const brain=SoukaChat.create({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},
 (endpoint,payload)=>native.core.invoke('chat_post',{endpoint,payload}))
 let pass=false,busy=false,rec=null
 const hint=()=>input.placeholder=brain.endpoint()?'外部へ送信':'端末内で会話'
 hint()
 let turn=0
 function unlock(){
  busy=input.disabled=get('send').disabled=get('config').disabled=mic.disabled=false
 }
 function close(){
  turn++;brain.cancel();desktop.stop();unlock()

  panel.hidden=true;settings.hidden=true;input.blur();rec?.abort()
 }
 function toggle(){
  if(pass)return desktop.message('トレイからクリック透過を解除してください')
  if(!panel.hidden)return close()
  panel.hidden=false;input.focus()
 }
 avatar.ondblclick=toggle
 get('close').onclick=close
 document.addEventListener('keydown',e=>{if(!e.isComposing&&e.key==='Escape')close()})
 get('config').onclick=()=>{
  if(busy)return
  settings.hidden=!settings.hidden
  url.value=brain.endpoint();get('warning').textContent=''
  if(!settings.hidden)url.focus();else input.focus()
 }
 settings.onsubmit=e=>{
  e.preventDefault()
  if(pass||busy)return
  try{brain.configure(url.value);settings.hidden=true;hint();input.focus();desktop.message(brain.endpoint()?'外部接続を設定しました':'端末内に戻しました')}
  catch{get('warning').textContent='URLまたは保存権限を確認してください'}
 }
 get('form').onsubmit=async e=>{
  e.preventDefault()
  if(busy||pass||!settings.hidden||!input.value.trim())return
  rec?.abort();busy=true;input.disabled=true;get('send').disabled=true
  get('config').disabled=true;mic.disabled=true
  const token=++turn,text=input.value;input.value=''
  try{
   desktop.thinking()
   const r=await brain.send(text)
   if(token!==turn||!r)return
   desktop.respond(r)
   if(r.fallback){
    const note=document.createElement('small')
    note.textContent='接続できないため端末内で応答'
    get('bubble').prepend(note)
   }
  }catch{if(token===turn){desktop.stop();desktop.message('応答できませんでした')}}finally{
   if(token!==turn)return
   unlock()
   if(!panel.hidden)input.focus()
  }
 }
 input.onkeydown=e=>{if(e.key==='Enter'&&(e.isComposing||e.keyCode===229))e.preventDefault()}
 // Only offer recognition if Japanese on-device recognition is available.
 ;(async()=>{
  try{
   const R=window.SpeechRecognition||window.webkitSpeechRecognition
   if(!R?.available||!('processLocally' in R.prototype)||!navigator.mediaDevices?.getUserMedia)return
   if(await R.available({langs:['ja-JP'],processLocally:true})!=='available')return
   if(navigator.permissions&&(await navigator.permissions.query({name:'microphone'})).state==='denied')return
   rec=new R();rec.lang='ja-JP';rec.processLocally=true
   rec.onresult=e=>{if(!pass&&!panel.hidden&&!busy){input.value=e.results[0][0].transcript.slice(0,500);input.focus()}}
   rec.onend=()=>mic.textContent='音声'
   rec.onerror=e=>{if(e.error!=='aborted'&&e.error!=='no-speech')mic.hidden=true}
   mic.onclick=()=>{try{if(mic.textContent==='停止')rec.stop();else{rec.start();mic.textContent='停止'}}catch{mic.hidden=true}}
   mic.hidden=false
  }catch{mic.hidden=true}
 })()
 return {open:()=>!panel.hidden,action(id){
  if(id==='chat')toggle()
  if(id==='adjust')close()
  if(id==='pass'){pass=true;close()}
  if(id==='input')pass=false
 }}
}
