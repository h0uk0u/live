const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const {create,validate}=require('../web/chat.js')
const data=new Map(),db={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
const clock=()=>new Date(2026,0,1,13,42)
let calls=[],result
const post=async(url,payload)=>{calls.push({url,payload});return result()}
const init=()=>create(db,post,clock)
async function logic(){
 let b=init()
 for(const [q,face] of [['こんにちは','smile'],['ありがとう','joy'],['眠い','drowsy'],['疲れた','relieved'],['雨かな','calm']])
  assert.equal((await b.send(q)).expression,face)
 for(const [q,reply,face] of [
  ['おはよう','おはよー！今日は何するの？','smile'],
  ['ただいま','おかえりー！お疲れさま。','joy'],
  ['可愛い','えへへ、ほんと？もっと言って！','shy'],
  ['行ってきます','いってらっしゃい！気をつけてね。','wink'],
  ['疲れた','お疲れさま！無理しないで。お茶でも飲も？','relieved'],
  ['おやすみ','おやすみー。いい夢見てね。','drowsy'],
  ['眠い','ふぁ……少し休も？','drowsy']
 ]){
  const r=await b.send(q);assert.equal(r.reply,reply);assert.equal(r.expression,face)
 }
 assert.match((await b.send('今何時？')).reply,/13時42分/)
 assert.equal(await b.send('  '),null)
 assert.match((await b.send('天気は？')).reply,/確認できない/)
 assert.match((await b.send('何を覚えてる？')).reply,/覚えてない/)
 for(const item of ['紅茶','猫','紅茶'])await b.send(item+'を覚えて')
 b=init()
 assert.equal((await b.send('何を覚えてる？')).reply,'覚えてるのは、紅茶、猫だよ！')
 assert.equal(calls.length,0)
 console.log('OK offline / topics / clock / memory restart and deduplication')
 for(const url of ['http://example.org','file:///abc','https://user:pass@example.org','https://example.org/?key=123','bad'])assert.throws(()=>validate(url))
 b.configure('http://127.0.0.1:8080/chat');b=init()
 assert.equal(b.endpoint(),'http://127.0.0.1:8080/chat')
 result=()=>({reply:'返事',expression:'wink'})
 assert.equal((await b.send('質問')).expression,'wink')
 assert.deepEqual(calls[0].payload,{messages:[{role:'user',content:'質問'}],memories:['紅茶','猫']})
 result=()=>({choices:[{message:{content:'別の返事'}}]})
 assert.equal((await b.send('次')).reply,'別の返事')
 assert.deepEqual(calls[1].payload.messages[1],{role:'assistant',content:'返事'})
 b.configure('https://example.org/chat')
 result=()=>({reply:'test',expression:'invalid'})
 assert.equal((await b.send('test')).expression,'calm')
 assert.equal(calls[2].payload.messages.length,1)
 console.log('OK endpoint storage / validation / payload / both formats / context isolation')
 for(const f of [()=>{throw Error()},()=>({}),()=>({reply:' '})]){
  result=f;const r=await b.send('眠い');assert(r.fallback);assert.equal(r.expression,'drowsy')
 }
 let duration
 const fake={setTimeout(fn,ms){duration=ms;queueMicrotask(fn)},clearTimeout(){}}
 const timed=create(db,()=>new Promise(()=>{}),clock,fake)
 assert((await timed.send('テスト')).fallback);assert.equal(duration,10000)
 b.configure('');assert.equal(init().endpoint(),'')
 const bad=create({getItem(){throw Error()},setItem(){throw Error()}},post)
 assert.match((await bad.send('猫を覚えて')).reply,/保存できません/)
 console.log('OK network failure / malformed response / simulated 10000ms timeout / storage error')
}
async function ui(){
 const nodes={},keys={},spoken=[]
 for(const id of ['panel','question','settings','endpoint','mic','close','config','warning','form','send','bubble'])
  nodes[id]={hidden:true,value:'',focus(){},blur(){},prepend(n){this.note=n}}
 const env={document:{getElementById:id=>nodes[id],addEventListener:(k,v)=>keys[k]=v,createElement:()=>({})},window:{},localStorage:db,SoukaChat:require('../web/chat.js')}
 vm.runInNewContext(fs.readFileSync(__dirname+'/../web/panel.js','utf8'),env)
 const canvas={},panel=env.window.installChat(canvas,{thinking(){},stop(){},respond:r=>spoken.push(r.expression,r.reply),message(){}},null)
 canvas.ondblclick();assert(panel.open());assert(nodes.mic.hidden)
 keys.keydown({key:'Escape'});assert(!panel.open())
 panel.action('chat');assert(panel.open())
 nodes.question.value='ありがとう';await nodes.form.onsubmit({preventDefault(){}})
 assert.deepEqual(spoken,['joy','どういたしまして！役に立ててうれしいな。'])
 panel.action('pass');panel.action('chat');assert(!panel.open())
 panel.action('input');panel.action('chat');assert(panel.open())
 nodes.endpoint.value='https://example.org/chat';nodes.settings.onsubmit({preventDefault(){}})
 nodes.question.value='眠い';await nodes.form.onsubmit({preventDefault(){}})
 assert.match(nodes.bubble.note.textContent,/端末内/)
 console.log('OK mocked UI / double click / Esc / tray / pass-through / speech adapter / fallback note')
}
logic().then(ui).catch(e=>{console.error(e);process.exitCode=1})

async function cancellation(){
 const store={getItem:()=>null,setItem(){}}
 let finish
 const calls=[]
 const b=create(store,(_,payload)=>{
  calls.push(payload)
  return calls.length===1?new Promise(resolve=>finish=resolve):{reply:'おめでとう！'}
 })
 b.configure('https://example.org/chat')
 const old=b.send('旧')
 b.cancel()
 assert.equal((await b.send('新')).expression,'joy')
 finish({reply:'古い返答'})
 assert.equal(await old,null)
 await b.send('続き')
 assert.deepEqual(calls[2].messages.map(m=>m.content),['新','おめでとう！','続き'])
 console.log('OK cancelled response excluded from history')
}
cancellation().catch(e=>{console.error(e);process.exitCode=1})
