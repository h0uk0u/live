const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const model=require('../web/model.json'),{Rig}=require('../web/rig.js')
const rig=new Rig(),events={},prefs={},box={},canvas={clientWidth:370,clientHeight:415}
let interval,frame,speech
const env={document:{querySelector:id=>id==='#avatar'?canvas:box},devicePixelRatio:1,addEventListener(){},
localStorage:{getItem:k=>prefs[k],setItem:(k,v)=>prefs[k]=v},
clearTimeout(){},setTimeout(){},clearInterval(){interval=null},setInterval:(fn,ms)=>interval={fn,ms},requestAnimationFrame:f=>frame=f,
Souka:{create:async()=>({set:x=>Object.assign(rig.p,x),look(){},render:dt=>rig.update(dt),setSpeech:v=>speech=v})},
__TAURI__:{event:{listen:(k,fn)=>events[k]=v=>fn({payload:v})}}}
env.window=env
;(async()=>{
await vm.runInNewContext(fs.readFileSync(__dirname+'/../web/desktop.js','utf8'),env)
assert(box.textContent&&!box.textContent.includes('エラー'));assert(!interval)
frame(100)
events.action('pose');assert.equal(rig.p.expression,'joy')
events.action('swords');assert(!rig.p.showL&&!rig.p.showR)
for(const n of [30,50,90,0]){
 events.action('breaks');if(n){assert.equal(interval.ms,n*60000);interval.fn();assert(box.textContent.includes('ひと息'))}else assert(!interval)
}
env.SoukaDesktop.vowel('u');assert.equal(speech,'u')
env.SoukaDesktop.stop();assert.equal(speech,'rest')
env.SoukaDesktop.expression('wink');assert.equal(rig.p.expression,'wink')
events.notice('OK');assert.equal(box.textContent,'OK')
assert.equal(model.parts.length,30)
console.log('OK desktop adapter / greeting / intervals / poses / equipment / speech')
})().catch(e=>{console.error(e);process.exitCode=1})
