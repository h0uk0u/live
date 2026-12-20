const {Rig,makeMesh,deform,presets}=require('../web/rig.js'),m=require('../web/model.json')
const list=m.parts.filter(a=>!a.hidden).map(makeMesh),r=new Rig()
let summary={},total=0,failures=0
const area=(a,b,c,d,e,f)=>(c-a)*(f-b)-(e-a)*(d-b)
for(let f=0;f<960;f++){
 const k=f%160<80?1:-1
 r.point((Math.floor(f/40)%2?1:-1),k)
 Object.assign(r.p,{expression:Object.keys(presets)[Math.floor(f/160)],talk:f%50<30,hair:1.8,tilt:k*8,wind:k,bangs:k*5,skirt:k===1?1.38:1.08,breathe:1.4})
 r.update(1/60)
 for(let a of list){
   deform(a,r.s,r.p)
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
console.log('Parts',m.parts.length,'triangles per frame',total/960,'total',total,'inversions',failures,'minimum relative signed area',Math.min(...Object.values(summary)))
if(failures)process.exitCode=1
for(const x of m.parts)require('fs').accessSync(require('path').resolve(__dirname,'../web/Parts',x.id+'.png'))

