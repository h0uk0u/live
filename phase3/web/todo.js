;(function(){
'use strict'
function dateKey(d){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function shift(d,n){const a=new Date(d);a.setHours(12,0,0,0);a.setDate(a.getDate()+n);return a}
function period(d,week){return (week?'w':'d')+dateKey(week?shift(d,-((d.getDay()+6)%7)):d)}
function merge(a,b){
 const out={...a}
 for(const [key,x] of Object.entries(b)){
  if(!/^[dw]\d{4}-\d\d-\d\d\/(note|[a-f0-9-]{36}\/(title|done|deleted))$/.test(key)||typeof x?.v!=='string'||typeof x.s!=='string')continue
  if(!out[key]||out[key].s<x.s)out[key]=x
 }
 return out
}
if(typeof module!=='undefined'){module.exports={period,merge,shift};return}
const dialog=document.createElement('dialog')
dialog.id='planner'
dialog.innerHTML=`
<div class="bar"><b>Todo</b><button id="linkState">端末内</button><button id="dismiss" aria-label="閉じる">×</button></div>
<section id="connect" hidden>
<label>同期サーバー<input type="url" id="host" placeholder="https://…workers.dev"></label>
<label>共有キー<input type="password" id="secret" autocomplete="off"></label>
<p>自分のサーバーだけを指定してください。予定と結果を送信します。空欄で解除できます。</p>
<button id="saveLink">保存・同期</button> <button id="retry">再試行</button>
</section>
<div class="tabs"><button id="daily">今日</button><button id="weekly">今週</button></div>
<div class="bar"><button id="back" aria-label="前へ">‹</button><button id="when"></button><button id="forward" aria-label="次へ">›</button></div>
<div id="progress"></div><progress id="meter" value="0" max="1"></progress>
<form id="newTask"><input id="taskName" aria-label="やること" maxlength="180" required placeholder="やることを入力"><button>追加</button></form>
<div id="tasks"></div>
<label id="resultLabel" for="result">振り返り</label>
<textarea id="result" rows="3" maxlength="1200" placeholder="できたこと、明日に回すこと"></textarea>
<div id="tip" role="status"></div>
<details><summary>朝と夜の通知</summary>
<p>この画面を開いている間は時間に合わせてお知らせします。閉じている間はカレンダーに予定を一度取り込んでください。</p>
<label>朝の計画 <input id="am" type="time" value="07:00"></label>
<label>夜の記録 <input id="pm" type="time" value="21:00"></label>
<button id="ics">毎日の予定を保存</button></details>`
document.body.append(dialog)
const $=id=>dialog.querySelector('#'+id)
const db='live.todo.1',config=db+'.link'
let records={},link={},week=false,day=new Date(),pending=false,busy=false,again=false,debounce,editing=''
let today=dateKey(new Date())
const notify=s=>$('tip').textContent=s
function read(k){return JSON.parse(localStorage.getItem(k)||'{}')}
try{records=read(db);link=read(config)}catch{notify('保存データを読み込めません')}
function write(data){
 try{records=merge(merge(data,records),read(db));localStorage.setItem(db,JSON.stringify(records));return true}
 catch{notify('保存できません。端末の空き容量を確認してください');return false}
}
function change(key,v){
 const prev=parseInt(records[key]?.s||0)
 const s=String(Math.max(Date.now(),prev+1))+'-'+crypto.randomUUID()
 if(!write({[key]:{s,v}}))return false
 pending=true;status();clearTimeout(debounce);debounce=setTimeout(sync,650);return true
}
function status(label){
 $('linkState').textContent=!link.url?'端末内':label||(!navigator.onLine?'オフライン':pending?'同期待ち':'同期済み')
}
async function sync(){
 if(!link.url||!navigator.onLine)return status()
 if(busy){again=true;return}
 busy=true;status('同期中…')
 const snapshot=records, target=link
 try{
  const payload={key:target.key,records:snapshot}
  let response
  if(window.__TAURI__)response=await window.__TAURI__.core.invoke('chat_post',{endpoint:target.url,payload})
  else{
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000)
   try{
    const r=await fetch(target.url,{method:'POST',body:JSON.stringify(payload),signal:ctrl.signal,credentials:'omit',redirect:'error',cache:'no-store'})
    if(!r.ok)throw Error()
    response=await r.json()
   }finally{clearTimeout(timer)}
  }
  if(link!==target)return
  if(!response?.records||typeof response.records!=='object')throw Error()
  const before=records
  if(!write(response.records))throw Error()
  pending=before!==snapshot||Object.keys(records).some(k=>records[k].s!==response.records[k]?.s)
  if(dialog.open&&!editing)render()
  status()
 }catch{if(target===link)status('同期失敗・再試行待ち')}
 finally{busy=false;if(again){again=false;sync()}}
}
const current=()=>period(day,week)
function startEdit(id=''){
 editing=id;$('taskName').value=records[id+'/title']?.v||''
 $('newTask').querySelector('button').textContent=id?'更新':'追加'
 if(id)$('taskName').focus()
}
function render(){
 const key=current(),start=new Date(key.slice(1)+'T12:00:00')
 $('when').textContent=key.slice(1)+(week?' 〜 '+dateKey(shift(start,6)).slice(5):'（'+'日月火水木金土'[day.getDay()]+'）')
 $('weekly').classList.toggle('on',week);$('daily').classList.toggle('on',!week)
 const ids=Object.keys(records).filter(k=>k.startsWith(key+'/')&&k.endsWith('/title')).sort((a,b)=>records[a].s.localeCompare(records[b].s)).map(k=>k.slice(0,-6)).filter(k=>records[k+'/deleted']?.v!=='1')
 $('tasks').replaceChildren()
 let count=0
 for(const id of ids){
  const row=document.createElement('div'),done=records[id+'/done']?.v==='1',title=records[id+'/title'].v
  if(done)count++
  row.className=done?'finished':''
  for(const [text,fn] of [[done?'戻す':'終了',()=>{change(id+'/done',done?'0':'1');render()}],[title,()=>startEdit(id)],['×',()=>{if(confirm('「'+title+'」を削除しますか？')){change(id+'/deleted','1');if(editing===id)startEdit();render()}}]]){
   const b=document.createElement('button');b.textContent=text;b.onclick=fn;row.append(b)
  }
  row.lastChild.setAttribute('aria-label','削除');row.children[1].title='タップして編集'
  $('tasks').append(row)
 }
 if(!ids.length)$('tasks').textContent='まだ予定はありません'
 $('meter').max=ids.length||1;$('meter').value=count
 $('progress').textContent=count+' / '+ids.length+' 件終了'
 $('resultLabel').textContent=week?'週間の振り返り':'その日の振り返り'
 if(document.activeElement!==$('result'))$('result').value=records[key+'/note']?.v||''
}
function open(){
 if(!dialog.open){day=new Date();dialog.showModal();render();remind();sync()}
}
document.getElementById('todoBtn')?.addEventListener('click',open)
window.openPlanner=open
$('dismiss').onclick=()=>dialog.close()
dialog.onclose=()=>{startEdit();$('connect').hidden=true;sync()}
function select(w,n){week=w;day=n?shift(day,n):new Date();startEdit();render()}
$('daily').onclick=()=>select(false);$('weekly').onclick=()=>select(true)
$('back').onclick=()=>select(week,week?-7:-1);$('forward').onclick=()=>select(week,week?7:1)
$('when').onclick=()=>select(week)
$('newTask').onsubmit=e=>{
 e.preventDefault();const task=$('taskName').value.trim()
 if(task&&change((editing||current()+'/'+crypto.randomUUID())+'/title',task)){startEdit();render()}
}
$('result').oninput=()=>change(current()+'/note',$('result').value)
$('linkState').onclick=()=>{
 $('connect').hidden=!$('connect').hidden
 $('host').value=link.url||'';$('secret').value=link.key||''
}
$('host').oninput=()=>{if($('host').value.trim()!==link.url)$('secret').value=''}
$('retry').onclick=sync
$('saveLink').onclick=()=>{
 const url=$('host').value.trim(),key=$('secret').value.trim()
 if(url&&(!/^https:\/\/[a-z0-9.-]+\/?$/i.test(url)||key.length<24))return notify('HTTPSのURLと24文字以上の共有キーが必要です')
 try{const next=url?{url,key}:{};localStorage.setItem(config,JSON.stringify(next));link=next;pending=true;$('connect').hidden=true;notify('設定を保存しました');sync()}
 catch{notify('設定を保存できません')}
}
window.addEventListener('storage',e=>{if(e.key===db){records=merge(records,read(db));if(dialog.open&&!editing)render()}if(e.key===config){link=read(config);sync()}})
window.addEventListener('online',sync);window.addEventListener('offline',()=>status())
document.addEventListener('visibilitychange',()=>{if(!document.hidden){sync();remind()}})
setInterval(()=>{if(!document.hidden)sync()},60000)
const prompts={am:'今日のTodoを決めましょう',pm:'終了したTodoを確認して、結果を記録しましょう'}
for(const k in prompts){
 try{$(k).value=localStorage.getItem(db+k)||$(k).value}catch{}
 $(k).onchange=()=>{if($(k).value)localStorage.setItem(db+k,$(k).value)}
}
function remind(){
 const now=new Date(),time=now.toTimeString().slice(0,5)
 if(today!==dateKey(now)){
  if(dateKey(day)===today&&!editing&&!$('taskName').value&&document.activeElement!==$('result')){day=now;render()}
  today=dateKey(now)
 }
 for(const k in prompts)if(time===$(k).value){
  const stamp=dateKey(now)+time
  if(localStorage.getItem(db+'seen'+k)===stamp)continue
  localStorage.setItem(db+'seen'+k,stamp)
  if(dialog.open)notify(prompts[k])
  else{
   const b=document.createElement('button');b.className='todoReminder';b.textContent=prompts[k]
   b.onclick=()=>{b.remove();open();select(false);if(k==='pm')$('result').focus()}
   document.body.append(b);setTimeout(()=>b.remove(),60000)
  }
 }
}
$('ics').onclick=()=>{
 const now=new Date(),stamp=now.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Live//Planner//JA']
 for(const k in prompts){
  const t=$(k).value.replace(':','')
  if(!t)return notify('朝と夜の時刻を指定してください')
  const start=dateKey(shift(now,now.toTimeString().slice(0,5)>=$(k).value?1:0)).replace(/-/g,'')+'T'+t+'00'
  lines.push('BEGIN:VEVENT','UID:live-todo-'+k+'@h0uk0u.github.io','DTSTAMP:'+stamp,'DTSTART:'+start,'DURATION:PT5M','RRULE:FREQ=DAILY','TRANSP:TRANSPARENT','SUMMARY:'+prompts[k],'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:Todo','END:VALARM','END:VEVENT')
 }
 lines.push('END:VCALENDAR','')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}))
 a.download='Live-Todo.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
if(window.__TAURI__){$('ics').hidden=true;dialog.querySelector('details p').textContent='常駐中の表示時刻です。カレンダー登録はWeb版から行えます。'}
setInterval(remind,20000);remind();sync()
if(location.hash==='#todo')open()
window.addEventListener('hashchange',()=>{if(location.hash==='#todo')open()})
})()
