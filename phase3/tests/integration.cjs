// Load scripts in HTML order with DOM, Canvas and Tauri test doubles.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(__dirname+'/../web/'+name,'utf8')
const model=JSON.parse(read('model.json'))
const events={},nodes={},storage=new Map()
let frame,draws=0,resolvePost
function node(){
 const element={hidden:true,clientWidth:370,clientHeight:415,value:'',children:[],
  append(n){this.children.push(n)},prepend(){},replaceChildren(){this.children=[]},
  addEventListener(){},focus(){},blur(){},getContext(kind){return kind==='2d'?context:null}}
 const context=new Proxy({canvas:element,drawImage(){draws++},createLinearGradient:()=>({addColorStop(){}}),
  getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>{})})
 return element
}
const get=id=>nodes[id]??=node()
const env={URL,devicePixelRatio:1,navigator:{},document:{body:node(),querySelector:id=>get(id.slice(1)),
 getElementById:get,createElement:node,addEventListener(){}},addEventListener(){},
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
 Image:class{set src(path){
  const file=fs.readFileSync(__dirname+'/../web/'+path)
  this.width=file.readUInt32BE(16);this.height=file.readUInt32BE(20);this.onload()
 }},
 fetch:async()=>({json:async()=>model}),requestAnimationFrame:fn=>frame=fn,
 setInterval(){},clearInterval(){},setTimeout(){},clearTimeout(){},
 __TAURI__:{event:{listen:(k,f)=>events[k]=payload=>f({payload})},core:{invoke:async cmd=>{
  if(cmd==='public_settings')throw Error('offline')
  return new Promise(r=>resolvePost=r)
 }}}}
env.window=env
;(async()=>{
 for(const [,name] of read('index.html').matchAll(/<script src="([^"]+)"/g))
  await vm.runInNewContext(read(name),env,{filename:name})
 assert(frame,get('bubble').textContent)
 frame(80);assert(draws>20)
 events.action('adjust');assert(!get('adjust').hidden)
 events.action('room');assert(env.document.body.className)
 events.action('chat');assert(get('adjust').hidden)
 const event={preventDefault(){}}
 get('endpoint').value='http://localhost:3030/chat'
 get('settings').onsubmit(event)
 get('question').value='最初'
 const old=get('form').onsubmit(event)
 assert.equal(get('bubble').textContent,'考え中…')
 const oldResolve=resolvePost
 get('close').onclick();assert(get('bubble').hidden)
 events.action('chat');get('question').value='次'
 const current=get('form').onsubmit(event)
 resolvePost({reply:'新しい返事'});await current
 oldResolve({reply:'遅れた返事'});await old
 assert.equal(get('bubble').textContent,'新しい返事')
 console.log('OK HTML script order / mock Canvas 2D / room / adjustment UI / cancelled panel turn')
})().catch(e=>{console.error(e);process.exitCode=1})
