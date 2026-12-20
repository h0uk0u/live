const {Rig,makeMesh,deform,presets}=require('../web/rig.js'),m=require('../web/model.json')
const list=m.parts.filter(a=>!a.hidden).map(makeMesh),r=new Rig()
let summary={},total=0,failures=0
const area=(a,b,c,d,e,f)=>(c-a)*(f-b)-(e-a)*(d-b)
for(let f=0;f<2080;f++){
 const k=f%160<80?1:-1
 r.point((Math.floor(f/40)%2?1:-1),k)
 Object.assign(r.p,{expression:Object.keys(presets)[Math.floor(f/160)],talk:f%50<30,hair:1.8,tilt:k*8,wind:k,bangs:k*5,skirt:k===1?0.20:2.00,breathe:1.4})
 r.update(1/60)
 for(let a of list){
   deform(a,r.frame,r.p)
   const xy=a.xy,id=a.part.id
   if(!a.opacity)continue
   for(let j=0;j<a.i.length;j+=3){
    let x=a.i[j]*4,y=a.i[j+1]*4,z=a.i[j+2]*4
    let d=area(xy[x],xy[x+1],xy[y],xy[y+1],xy[z],xy[z+1])/(a.part.b[2]*a.part.b[3]/a.nx/a.ny)
    if(!isFinite(d)||d<=0){if(failures++<4)console.log('Inverted',id,f,d)}
    if(!summary[id]||summary[id]>d)summary[id]=d
    total++
   }
 }
}
console.log('Parts',m.parts.length,'triangles per frame',total/2080,'total',total,'inversions',failures,'minimum relative signed area',Math.min(...Object.values(summary)))
if(failures)process.exitCode=1
for(const x of m.parts)require('fs').accessSync(require('path').resolve(__dirname,'../web/Parts',x.id+'.png'))

const assert=require('node:assert/strict'),live=require('../web/live.js')
assert.equal(Object.keys(live.spec).length,28)
const faces='calm smile joy wink surprise shy angry sad nervous relieved tsun drowsy sleep'.split(' ')
assert.deepEqual(Object.keys(live.names),faces)
for(const face of faces){
 assert(presets[face]);require('fs').accessSync(__dirname+'/../web/thumb/'+face+'.png')
}
for(const name of ['nod','tilt','talk','breeze','jump']){
 r.play(name);r.update(.2);assert.equal(r.motion.name,name);r.update(live.clips[name].duration);assert(!r.motion)
}
for(const [id,b] of [['legL',[295,680,190,911]],['legR',[503,680,178,911]]]){
 const i=m.parts.findIndex(x=>x.id===id)
 assert.deepEqual(m.parts[i].b,b);assert.equal(b[1]+b[3],1591)
 for(const front of ['skirt','thighBelt'])assert(i<m.parts.findIndex(x=>x.id===front))
}
console.log('OK 13 faces / 5 clips / 28 parameters / leg bounds and draw order')
