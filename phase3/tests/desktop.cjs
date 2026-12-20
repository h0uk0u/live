const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const model=require('../web/model.json'),{Rig}=require('../web/rig.js')
const rig=new Rig(),events={},prefs={},box={},canvas={clientWidth:370,clientHeight:415}
let interval,frame,speech
const timers=new Set(),spoken=[],pane={hidden:true}
const env={Date:class{getHours(){return 9}},StudioLive:require('../web/live.js'),SpeechSynthesisUtterance:class{constructor(text){this.text=text}},
speechSynthesis:{cancel(){},speak:u=>spoken.push(u),getVoices:()=>[{lang:'ja-JP',localService:false},{lang:'ja-JP',localService:true}]},
document:{body:{},getElementById:()=>pane,querySelector:id=>id==='#avatar'?canvas:box},devicePixelRatio:1,addEventListener(){},
localStorage:{getItem:k=>prefs[k],setItem:(k,v)=>prefs[k]=v},
clearTimeout(t){timers.delete(t)},setTimeout(fn,ms){const t={fn,ms};timers.add(t);return t},clearInterval(t){if(t===interval)interval=null},setInterval:(fn,ms)=>ms>=1800000?(interval={fn,ms}):{fn,ms},requestAnimationFrame:f=>frame=f,
Souka:{create:async()=>({rig,set:x=>Object.assign(rig.p,x),look(){},render:dt=>rig.update(dt),setSpeech:v=>speech=v})},
__TAURI__:{event:{listen:(k,fn)=>events[k]=v=>fn({payload:v})}}}
env.window=env
;(async()=>{
vm.runInNewContext(fs.readFileSync(__dirname+'/../web/settings.js','utf8'),env)
await vm.runInNewContext(fs.readFileSync(__dirname+'/../web/desktop.js','utf8'),env)
assert(box.textContent&&!box.textContent.includes('エラー'));assert(!interval)
frame(100);assert.equal(spoken.length,0);assert.equal(rig.mood,'smile');assert.equal(box.textContent,'おはよー！今日は何するの？');assert.equal(rig.motion.name,'nod')
events.action('pose');assert.equal(rig.p.expression,'smile')
events.action('swords');assert(!rig.p.showL&&!rig.p.showR)
for(const n of [30,50,90,0]){
 events.action('breaks');if(n){assert.equal(interval.ms,n*60000);interval.fn();assert(box.textContent.includes('ひと息'));env.SoukaDesktop.stop()}else assert(!interval)
}
env.SoukaDesktop.vowel('u');assert.equal(speech,'u')
env.SoukaDesktop.stop();assert.equal(speech,'rest')
env.SoukaDesktop.expression('wink');assert.equal(rig.p.expression,'wink')
events.notice('OK');assert.equal(box.textContent,'OK')
assert.equal(model.parts.length,30)
const d=env.SoukaDesktop
rig.fixed.ParamAngleX=3
const cue={id:'a',expression:'sad',motion:'tilt',text:'あいう',params:{ParamAngleX:12},holdSec:4}
assert(d.cue(cue));assert.equal(speech,'a');assert.equal(rig.mood,'sad')
assert.equal(rig.update(.1).yaw,12/30)
assert(!d.cue(cue));assert.equal(timers.size,1)
const t=[...timers][0];assert.equal(t.ms,4000);t.fn()
assert.equal(rig.mood,'wink');assert.equal(rig.update(.1).yaw,3/30)
assert(d.cue({id:'b',motion:'nod',holdSec:0}));assert.equal(timers.size,0)
rig.update(5);assert(!rig.motion);assert(rig.cue)
d.cue({id:'c',motion:'jump'});assert.equal(rig.motion.name,'jump')
d.cue({id:'d',holdSec:null});assert(!rig.motion&&!rig.cue);assert(!d.cue(cue))
events.action('voice');d.thinking();assert.equal(spoken.length,0)
assert.equal(rig.mood,'nervous');assert.equal(rig.motion.name,'tilt')
d.respond({reply:'おめでとう！'});assert.equal(rig.mood,'joy');assert.equal(rig.motion.name,'jump')
assert.equal(spoken.length,1);assert(spoken[0].voice.localService)
d.cue({...cue,id:77});d.cue({...cue,id:77});assert.equal(spoken.length,2)
spoken[0].onend();assert.equal(speech,'a')
d.stop()
const cfg=d.exportSettings();cfg.sliders.skirt=.2;cfg.voice.rate=3.7;cfg.sliders.ParamAngleX=49
d.importSettings(cfg);assert.deepEqual(d.exportSettings(),cfg)
const pref=JSON.parse(prefs['desktop-v1']),agent={rig:new Rig()}
const a=env.installAdjust(agent,pref,()=>{},{})
assert.equal(await a.refresh(async()=>{throw Error()}),false)
assert.equal(await a.refresh(async()=>({view:'face'})),false)
assert.deepEqual(a.dump(),cfg)
cfg.view='face';cfg.voice.pitch=1.7;cfg.toggles.showR=false
assert(await a.refresh(async()=>cfg));assert.deepEqual(a.dump(),cfg)
assert.equal(await a.refresh(async()=>{a.persist();return {...cfg,view:'all'}}),false)
assert.equal(a.dump().view,'face')
console.log('OK cues / hold / interruption / TTS / settings fallback and race')
console.log('OK desktop adapter / greeting / intervals / poses / equipment / speech')
})().catch(e=>{console.error(e);process.exitCode=1})
