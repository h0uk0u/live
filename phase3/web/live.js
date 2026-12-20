// Live performance definitions. Shared by the browser, local bridge and tests.
(function(root){
'use strict'
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const names={calm:'通常',smile:'微笑み',joy:'笑顔',wink:'ウインク',surprise:'驚き',shy:'照れ',angry:'怒り',sad:'悲しみ',nervous:'緊張',relieved:'安心',tsun:'ツン',drowsy:'眠い',sleep:'すやすや'}
const expr={...Object.fromEntries(Object.keys(names).map(k=>[k,k])),normal:'calm',laugh:'joy',surprised:'surprise'}
const labels={nod:'うなずく',tilt:'首をかしげる',talk:'話す',breeze:'そよ風',jump:'ジャンプ'}
const states={idle:'待機中',listening:'聞いています',thinking:'考え中',speaking:'発話中',drowsy:'うとうと'}
const spec={}
function add(group,entries){
 for(const [k,name,min=-1,max=1,base=0] of entries)
  spec['Param'+k]={group,name,min,max,base,step:(max-min)/200}
}
add('顔と視線',[
 ['AngleX','顔の左右',-30,30],['AngleY','顔の上下',-30,30],['AngleZ','顔の傾き',-15,15],
 ['EyeBallX','視線の左右'],['EyeBallY','視線の上下']
])
add('目と眉',[
 ['EyeLOpen','左目の開き',0,1,1],['EyeROpen','右目の開き',0,1,1],
 ['EyeLSmile','左目の笑み',0,1],['EyeRSmile','右目の笑み',0,1],
 ['BrowLY','左眉の高さ'],['BrowRY','右眉の高さ'],['BrowLAngle','左眉の角度'],['BrowRAngle','右眉の角度']
])
add('口と頬',[['Cheek','頬の赤み',0,1],['MouthForm','口角'],['MouthOpenY','口の開き',0,1]])
add('姿勢と呼吸',[
 ['BodyAngleX','体の左右',-10,10],['BodyAngleY','体の上下',-10,10],['BodyAngleZ','体の傾き',-10,10],
 ['Breath','呼吸',0,1,.5],['AmbientSway','待機の揺れ'],['BustX','上着の左右'],['BustY','上着の上下']
])
add('髪',[
 ['BangsLagX','前髪の遅れ・横'],['BangsLagY','前髪の遅れ・縦'],
 ['HairBackSway','後ろ髪',-12,12],['HairSwayX','横髪',-18,18],['HairSwayZ','毛先の傾き',-12,12]
])
const has=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key)
function validParams(v,strict=true){
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('params には項目と数値を指定します')
 const out={}
 for(const [k,n] of Object.entries(v)){
   if(!has(spec,k)||!Number.isFinite(n)){if(strict)throw Error('不明な項目または数値です　'+k.slice(0,45)); continue}
   out[k]=clamp(n,spec[k].min,spec[k].max)
 }
 return out
}
function normalizeCue(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('合図は JSON オブジェクトで指定します')
 const allowed=['id','expression','motion','params','holdSec','text','speak','state','selfSpeech']
 for(const k of Object.keys(input))if(!allowed.includes(k))throw Error('未対応のキーです　'+k.slice(0,45))
 const {id,expression,motion,params={},holdSec=4,text,state,speak,selfSpeech}=input
 if(!(typeof id==='string'&&id.trim()&&id.length<=128||Number.isSafeInteger(id)))throw Error('新しい id が必要です')
 if(expression!==undefined&&(typeof expression!=='string'||!has(expr,expression)))throw Error('表情名を確認してください')
 if(motion!==undefined&&(typeof motion!=='string'||!has(labels,motion)))throw Error('モーション名を確認してください')
 if(state!==undefined&&(typeof state!=='string'||!has(states,state)))throw Error('会話の状態を確認してください')
 if(holdSec!==null&&(!Number.isFinite(holdSec)||holdSec<0||holdSec>3600))throw Error('holdSec は 0〜3600 または null です')
 if(text!==undefined&&(typeof text!=='string'||text.length>4000))throw Error('台詞は4000文字以内です')
 if([speak,selfSpeech].some(x=>x!==undefined&&typeof x!=='boolean'))throw Error('音声の指定は true / false です')
 if(holdSec!==null&&[expression,motion,text,state,selfSpeech].every(x=>x===undefined)&&!Object.keys(params||{}).length)throw Error('合図の内容がありません')
 return {id:String(id),expression:expr[expression],motion,params:validParams(params),state,holdSec,text,speak,selfSpeech}
}
// Monotone Hermite interpolation. Interior tangents are Steffen-limited.
function track(pairs){
 const nodes=pairs.map(([x,y])=>({x,y,m:0}))
 for(let i=1;i<nodes.length-1;i++){
  const a=nodes[i-1],b=nodes[i],c=nodes[i+1],h=b.x-a.x,k=c.x-b.x
  const l=(b.y-a.y)/h,r=(c.y-b.y)/k
  b.m=(Math.sign(l)+Math.sign(r))*Math.min(Math.abs(l),Math.abs(r),Math.abs((l*k+r*h)/(h+k))/2)
 }
 return t=>{
  if(t<=nodes[0].x)return nodes[0].y
  for(let i=1;i<nodes.length;i++){
   const a=nodes[i-1],b=nodes[i]
   if(t>b.x)continue
   const h=b.x-a.x,u=(t-a.x)/h,v=1-u
   return a.y*v*v*(1+2*u)+b.y*u*u*(1+2*v)+h*u*v*(a.m*v-b.m*u)
  }
  return nodes[nodes.length-1].y
 }
}
const clips={}
function define(name,duration,fadeIn,fadeOut,channels){
 clips[name]={duration,fadeIn,fadeOut,tracks:Object.fromEntries(Object.entries(channels).map(([k,v])=>[k,track(v)]))}
}
define('nod',1.5,.06,.45,{
 pitch:[[0,0],[.14,-.16],[.35,.83],[.44,.81],[.69,-.12],[.89,.59],[.98,.55],[1.23,-.08],[1.5,0]],
 bodyY:[[0,0],[.16,-.7],[.46,5.3],[.77,-.55],[1,3.4],[1.35,0]],lookY:[[0,0],[.24,.4],[.59,0],[.8,.26],[1.22,0]]
})
define('tilt',2.1,.14,.3,{
 tilt:[[0,0],[.17,-1],[.64,9.5],[1.25,8],[1.74,-1.25],[2.1,0]],
 yaw:[[0,0],[.59,-.34],[1.32,-.27],[2,0]],bodyZ:[[0,0],[.73,1.4],[1.4,1],[2,0]],brow:[[0,0],[.4,.38],[1.25,.29],[1.8,0]]
})
define('talk',2.8,.1,.35,{
 pitch:[[0,0],[.27,.19],[.52,-.14],[.73,.16],[1,-.07],[1.29,.2],[1.88,-.13],[2.15,.22],[2.5,.01],[2.8,0]],
 yaw:[[0,0],[.88,.17],[1.93,-.22],[2.78,0]],tilt:[[0,0],[.76,2.3],[1.79,-2.2],[2.75,0]],
 bodyY:[[0,0],[.39,1.7],[.75,0],[1.43,1.55],[1.85,0],[2.29,1.2],[2.8,0]]
})
define('breeze',4.4,.2,.4,{
 bodyZ:[[0,0],[.89,1.4],[1.8,-.48],[2.5,1.1],[3.35,.51],[4.4,0]],
 hair:[[0,0],[.65,9],[1.4,5],[2.1,11.3],[2.7,7.2],[3.4,2.6],[3.9,.5],[4.4,0]],
 back:[[0,0],[1,5.9],[1.68,4],[2.52,7.5],[3.65,3.1],[4.4,0]],
 tilt:[[0,0],[.65,-3],[1.72,-.7],[2.23,-2.1],[4.28,0]]
})
define('jump',1.15,.18,.35,{
 jump:[[0,0],[.15,12],[.22,0],[.485,-83],[.75,0],[.82,15],[.98,-3],[1.15,0]],
 pitch:[[0,0],[.15,.23],[.4,-.47],[.63,-.15],[.81,.32],[1.13,0]],
 back:[[0,0],[.21,-3],[.5,1.4],[.7,-2.4],[.81,3.6],[.97,-1],[1.15,0]],
 hair:[[0,0],[.2,-3],[.49,4],[.75,-2.5],[.84,4.5],[1.12,0]],
 brow:[[0,0],[.46,.18],[.78,0]],form:[[0,0],[.49,.3],[.84,0]]
})
const smooth=x=>(x=clamp(x),x*x*(3-2*x))
function sample(name,t){
 const c=clips[name],out={}
 if(!c||t<0||t>=c.duration)return out
 const fade=smooth(t/c.fadeIn)*smooth((c.duration-t)/c.fadeOut)
 for(const [k,fn] of Object.entries(c.tracks))out[k]=fade*fn(t)
 if(name==='breeze')out.hair+=Math.sin(Math.PI*5.8*t)*out.hair*.15
 if(name==='talk')out.mouth=fade*(.075+.54*Math.pow(Math.sin(12.2*t+.15*Math.sin(17*t)),2))
 return out
}
// This fallback never generates a reply. Explicit cue fields always take precedence.
function suggest(text){
 const rules=[
  [/おやすみ|ねむい|眠い|眠く/,'drowsy','nod'],
  [/ごめん|悲し|つらい|寂し|残念|すみません/,'sad','nod'],
  [/びっくり|まさか|えっ|なんと|驚い/,'surprise','tilt'],
  [/無理し|大丈夫だ|応援|よかった|安心|休憩|一休み|ひとやすみ|おつかれ|お疲れ/,'relieved','nod'],
  [/合格|達成|やった|すごい|おめでとう|最高|できたよ/,'joy','jump'],
  [/照れ|はずかし|恥ずかし/,'shy','tilt'],
  [/大丈夫かな|心配|緊張|ドキドキ/,'nervous','tilt'],
  [/おはよー|やっほー|おはよう|こんにちは|こんばんは|ありがとう|よろしく/,'smile','nod'],
  [/[?？]/,'calm','tilt']
 ]
 const m=rules.find(([r])=>r.test(text))
 return m?{expression:m[1],motion:m[2]}:{expression:'calm',motion:'talk'}
}
const api={spec,labels,states,names,expr,clips,sample,track,validParams,normalizeCue,clamp,suggest}
if(typeof module!=='undefined')module.exports=api;else root.StudioLive=api
})(globalThis)
