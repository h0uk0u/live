'use strict'
;(function(root){
const live=typeof module==='object'?require('./live.js'):root.StudioLive
const faces=Object.keys(live.names)
function validate(raw){
 if(!raw.trim())return ''
 const u=new URL(raw.trim())
 if(u.username||u.password||/[?#]/.test(u.href)||
 !(u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw Error('URL')
 return u.href
}
const answer=(reply,expression='calm',kana='')=>({reply,expression,kana})
function local(text,date){
 if(/合格した|できたよ|達成した|終わった|やった！/.test(text))return answer('やったね！ 頑張った分、ひと息つこう！','joy')
 if(/ありがと|感謝/.test(text))return answer('どういたしまして！役に立ててうれしいな。','joy')
 if(/かわいい|可愛い|すごい|えらい/.test(text))return answer('えへへ、ほんと？もっと言って！','shy')
 if(/おやすみ/.test(text))return answer('おやすみー。いい夢見てね。','drowsy')
 if(/ねむい|眠い/.test(text))return answer('ふぁ……少し休も？','drowsy')
 if(/疲れ|つかれ|しんどい/.test(text))return answer('お疲れさま！無理しないで。お茶でも飲も？','relieved')
 if(/ただいま/.test(text))return answer('おかえりー！お疲れさま。','joy')
 if(/いってきます|行ってきます/.test(text))return answer('いってらっしゃい！気をつけてね。','wink')
 if(/天気|雨|晴れ|気温/.test(text))return answer('端末内では最新の天気を確認できないんだ。窓の外、どう見える？')
 if(/何時|時間|時刻|なんじ/.test(text))return answer('今は'+date.getHours()+'時'+date.getMinutes()+'分だよ！')
 const greeting=text.match(/おはよう|こんにちは|こんばんは|やっほー/)
 if(greeting)return answer(greeting[0]==='おはよう'?'おはよー！今日は何するの？':greeting[0]+'！待ってたよ。','smile')
 return answer('うんうん、聞いてるよ！もう少し教えて？')
}
function create(storage,post,clock=()=>new Date(),timers=globalThis){
 let generation=0,url='',mem=[],history=[]
 const contexts=new Map()
 const key='souka.mem.v1',ep='souka.endpoint.v1'
 try{url=validate(storage.getItem(ep)||'')}catch{}
 try{const a=JSON.parse(storage.getItem(key));if(Array.isArray(a))mem=a.filter(x=>typeof x==='string')}catch{}
 function configure(raw){
  const next=validate(raw);storage.setItem(ep,next)
  if(next!==url){generation++;contexts.set(url,history);url=next;history=contexts.get(url)||[]}
 }
 async function send(input){
  const token=++generation
  const text=input.trim()
  if(!text)return null
  if(/^(何|なに)を(覚|おぼ)えて/.test(text))return answer(mem.length?'覚えてるのは、'+mem.join('、')+'だよ！':'まだ何も覚えてないよ。「〜を覚えて」って言ってね。')
  const remember=text.match(/^(.+?)を(?:覚|おぼ)えて(?:おいて|ください|ね)?[。！!？?]*$/)
  if(remember){
   const item=remember[1].trim()
   if(!item)return answer('覚える内容を入力してください。')
   const next=[...new Set([...mem,item])]
   try{storage.setItem(key,JSON.stringify(next));mem=next;return answer('覚えたよ！忘れないからね。','wink','おぼえたよ！わすれないからね。')}
   catch{return answer('記憶を保存できませんでした。','surprise')}
  }
  if(!url)return local(text,clock())
  const messages=[...history,{role:'user',content:text}]
  let timer
  try{
   const result=await Promise.race([post(url,{messages,memories:[...mem]}),
    new Promise((_,reject)=>{timer=timers.setTimeout(()=>reject(Error('timeout')),10000)})])
   if(token!==generation)return null
   const reply=result?.reply??result?.choices?.[0]?.message?.content
   if(typeof reply!=='string'||!reply.trim())throw Error('reply')
   const content=reply.trim().slice(0,4000)
   history=[...messages,{role:'assistant',content}].slice(-12)
   const face=faces.includes(result.expression)?result.expression:live.suggest(content).expression
   return {...answer(content,face),motion:typeof result.motion==='string'&&Object.hasOwn(live.labels,result.motion)?result.motion:undefined}
  }catch{if(token!==generation)return null;return {...local(text,clock()),fallback:true}}
  finally{timers.clearTimeout(timer)}
 }
 return {send,cancel(){generation++},configure,endpoint:()=>url}
}
const api={create,validate}
if(typeof module==='object')module.exports=api
else root.SoukaChat=api
})(globalThis)
