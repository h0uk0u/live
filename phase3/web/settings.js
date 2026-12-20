'use strict'
;(function(root){
const L=root.StudioLive
const ranges={yaw:['顔の向き',-1,1],pitch:['上下',-1,1],tilt:['傾き',-8,8],bangs:['前髪',-5,5],blue:['青の剣',-6,6],red:['赤の剣',-6,6],skirt:['スカート丈',.2,2],hair:['髪の揺れ',0,2],breathe:['呼吸',0,2],wind:['風',-1,1]}
const flags={auto:'自動',belt:'ベルト',follow:'視線追従',showL:'赤の剣',showR:'青の剣'}
function select(data,keys,type){
 return Object.fromEntries(Object.keys(keys).map(k=>{
  const n=data?.[k]
  if(type==='boolean'?typeof n!=='boolean':!Number.isFinite(n))throw Error(k)
  return [k,n]
 }))
}
function read(d){
 if(!['all','bust','face'].includes(d?.view))throw Error('view')
 const sliders=select(d.sliders,ranges)
 for(const k of Object.keys(L.spec))if(Object.hasOwn(d.sliders,k))Object.assign(sliders,select(d.sliders,{[k]:1}))
 return {sliders,toggles:select(d.toggles,flags,'boolean'),view:d.view,voice:select(d.voice,{pitch:1,rate:1})}
}
root.installAdjust=(actor,pref,save,api)=>{
 const rig=actor.rig,p=rig.p
 let revision=0,voice={pitch:1,rate:1}
 const dump=()=>({sliders:{...select(p,ranges),...rig.fixed},toggles:select(p,flags,'boolean'),view:p.view,voice:{...voice}})
 function apply(raw,remote=false){
  const d=read(raw)
  rig.fixed=remote?{...rig.fixed}:{}
  for(const [k,v] of Object.entries(d.sliders))(Object.hasOwn(ranges,k)?p:rig.fixed)[k]=v
  Object.assign(p,d.toggles,{view:d.view})
  voice=d.voice
 }
 try{if(pref.live)apply(pref.live)}catch{}
 const pane=document.getElementById('adjust')
 function persist(){
  revision++;pref.live=dump();pref.swords=p.showL||p.showR;save()
 }
 function room(){
  const h=new Date().getHours()
  document.body.className=pref.room?(h<6?'night':h<10?'morning':h<17?'day':h<20?'evening':'night'):''
 }
 room();setInterval(room,60000)
 const toggleRoom=()=>{pref.room=!pref.room;room();save()}
 function build(){
  pane.replaceChildren()
  function node(tag,text,parent=pane){
   const n=document.createElement(tag);n.textContent=text;parent.append(n);return n
  }
  function button(label,fn,parent){
   const b=node('button',label,parent);b.onclick=fn;return b
  }
  const bar=node('header','キャラ調整　')
  button('部屋 / 透過',toggleRoom,bar)
  button('閉じる',()=>pane.hidden=true,bar)
  const faces=node('div','');faces.className='faces'
  for(const [id,name] of Object.entries(L.names)){
   const b=button(name,()=>{api.expression(id);pref.pose=id;save();pane.hidden=true},faces)
   const img=document.createElement('img');img.src='thumb/'+id+'.png';img.alt='';b.prepend(img)
  }
  for(const [id,label] of Object.entries(L.labels))button(label,()=>{api.preview(id);pane.hidden=true})
  node('h4','表示と装備')
  for(const [view,label] of Object.entries({all:'全身',bust:'上半身',face:'顔'}))button(label,()=>{p.view=view;persist()})
  node('br','')
  for(const [k,label] of Object.entries(flags)){
   const n=node('input','',node('label',label));n.type='checkbox';n.checked=p[k]
   n.onchange=()=>{p[k]=n.checked;persist()}
  }
  function slider(parent,obj,k,label,min,max,base){
   const row=node('label',label,parent);row.className='row';row.title=k
   const n=node('input','',row);n.type='range';n.min=min;n.max=max;n.step=k==='skirt'?.01:(max-min)/200
   const out=node('output','',row)
   function sync(){n.value=obj[k]??base;out.value=String(obj[k]??'自動')}
   n.oninput=()=>{obj[k]=Number(n.value);sync();persist()}
   if(base!==undefined)button('↺',()=>{delete obj[k];sync();persist()},row)
   sync()
  }
  for(const [k,args] of Object.entries(ranges))slider(pane,p,k,...args)
  slider(pane,voice,'pitch','声の高さ',0,2)
  slider(pane,voice,'rate','話す速さ',.1,2.1)
  const details=node('details','');node('summary','詳細調整 28項目　↺ で自動に戻す',details)
  let group
  for(const [k,d] of Object.entries(L.spec)){
   if(group!==d.group)node('h4',group=d.group,details)
   slider(details,rig.fixed,k,d.name,d.min,d.max,d.base)
  }
  node('h4','調整値 JSON')
  const area=node('textarea','');area.placeholder='ここに貼り付け';area.spellcheck=false
  button('書き出す',()=>{area.value=JSON.stringify(dump(),null,2);area.select()})
  button('読み込む',()=>{try{apply(JSON.parse(area.value));persist();build()}catch{note.textContent='形式を確認してください'}})
  const note=node('small','')
 }
 function toggle(){if(pane.hidden)build();pane.hidden=!pane.hidden}
 function importSettings(raw,remote=false){apply(raw,remote);persist();if(!pane.hidden)build()}
 async function refresh(fetchSettings){
  const start=revision
  try{const raw=await fetchSettings();if(start!==revision)return false;importSettings(raw,true);return true}catch{return false}
 }
 return {toggle,hide:()=>pane.hidden=true,toggleRoom,persist,dump,importSettings,refresh,get voice(){return voice}}
}
})(globalThis)
