'use strict'
;(function(root){
const faces=['calm','joy','wink','surprise','shy','drowsy']
function validate(raw){
 if(!raw.trim())return ''
 const u=new URL(raw.trim())
 if(u.username||u.password||/[?#]/.test(u.href)||
 !(u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw Error('URL')
 return u.href
}
const answer=(reply,expression='calm',kana='')=>({reply,expression,kana})
function local(text,date){
 if(/ありがと|感謝/.test(text))return answer('どういたしまして。','joy')
 if(/おやすみ|ねむい|眠い/.test(text))return answer('少し目を休めませんか？','drowsy','すこしめをやすめませんか')
 if(/疲れ|つかれ|しんどい/.test(text))return answer('お疲れさまです。ひと息入れましょう。','shy','おつかれさまです。ひといきいれましょう')
 if(/天気|雨|晴れ|気温/.test(text))return answer('端末内では最新の天気を確認できません。')
 if(/何時|時間|時刻|なんじ/.test(text))return answer('今は'+date.getHours()+'時'+date.getMinutes()+'分です。')
 const greeting=text.match(/おはよう|こんにちは|こんばんは|やっほー/)
 if(greeting)return answer(greeting[0]+'！','joy')
 return answer('もう少し詳しく教えてもらえますか？')
}
function create(storage,post,clock=()=>new Date(),timers=globalThis){
 let url='',mem=[],history=[]
 const key='souka.mem.v1',ep='souka.endpoint.v1'
 try{url=validate(storage.getItem(ep)||'')}catch{}
 try{const a=JSON.parse(storage.getItem(key));if(Array.isArray(a))mem=a.filter(x=>typeof x==='string')}catch{}
 function configure(raw){
  const next=validate(raw);storage.setItem(ep,next);url=next;history=[]
 }
 async function send(input){
  const text=input.trim()
  if(!text)return null
  if(/^(何|なに)を(覚|おぼ)えて/.test(text))return answer(mem.length?mem.join('、'):'まだ記憶はありません。')
  const remember=text.match(/^(.+?)を(?:覚|おぼ)えて(?:おいて|ください|ね)?[。！!？?]*$/)
  if(remember){
   const item=remember[1].trim()
   if(!item)return answer('覚える内容を入力してください。')
   const next=[...new Set([...mem,item])]
   try{storage.setItem(key,JSON.stringify(next));mem=next;return answer('覚えました。','wink','おぼえました')}
   catch{return answer('記憶を保存できませんでした。','surprise')}
  }
  if(!url)return local(text,clock())
  const messages=[...history,{role:'user',content:text}]
  let timer
  try{
   const result=await Promise.race([post(url,{messages,memories:[...mem]}),
    new Promise((_,reject)=>{timer=timers.setTimeout(()=>reject(Error('timeout')),10000)})])
   const reply=result?.reply??result?.choices?.[0]?.message?.content
   if(typeof reply!=='string'||!reply.trim())throw Error('reply')
   const content=reply.trim().slice(0,4000)
   history=[...messages,{role:'assistant',content}].slice(-12)
   return answer(content,faces.includes(result.expression)?result.expression:'calm')
  }catch{return {...local(text,clock()),fallback:true}}
  finally{timers.clearTimeout(timer)}
 }
 return {send,configure,endpoint:()=>url}
}
const api={create,validate}
if(typeof module==='object')module.exports=api
else root.SoukaChat=api
})(globalThis)
