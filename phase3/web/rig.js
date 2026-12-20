/* Sōka • 2D puppet. Joint anchors in model units. Fixed 120 Hz damped springs.
 * Pose solver shared by the simulator, validation and the editing export. */
(function(root){
'use strict'
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(x,h)), rad=Math.PI/180, sin=Math.sin
const ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const defaults={expression:'calm',vowel:'rest',talk:false,follow:true,auto:true,breathe:1,hair:1,tilt:0,yaw:0,pitch:0,skirt:1.2,red:0,blue:0,bangs:0,wind:0,showL:true,showR:true,belt:true,view:'all',background:'pearl',mesh:false}
const presets={
 calm:[.34,0,0,0,.82,0,.06,0,0],
 joy:[1,0,0,.64,.96,.27,.45,1,1],
 wink:[.96,0,0,.38,.88,.15,.38,1,0],
 surprise:[.03,0,1,.67,.48,.1,.1,0,0],
 shy:[.58,.42,0,.07,.67,.06,.91,.18,.18],
 drowsy:[.07,.19,0,.12,.53,-.28,.19,.63,.63]
}
const face=typeof module!=='undefined'?require('./face.js'):root.SoukaFace
const keys=['smile','sad','surprise','open','wide','brow','blush','blinkL','blinkR']
const blinkAt=t=>{const a=t%13.1;let w=0;for(let b of [2.1,5.43,5.74,10.36])w=Math.max(w,ramp(b,b+.087,a)*(1-ramp(b+.107,b+.237,a)));return w}
const expr=(P,t)=>{
 let q=Object.fromEntries(keys.map((k,i)=>[k,(presets[P.expression]||presets.calm)[i]]))
 let ph=P.vowel
 if(P.talk)ph=['a','i','u','e','o','rest','a','e','u','i','rest','rest'][Math.floor(t*5.6)%12]
 if(ph!=='rest'&&face.vowels[ph]){const [w,o,m]=face.vowels[ph];q.open=o;q.wide=w;q.smile=clamp(q.smile*.56+m)}
 if(P.talk&&ph==='rest')q.open=0
 return q
}
class Rig{
 constructor(options={}){
  this.p={...defaults,...options};this.t=0;this.frac=0;this.ptr=[0,0,0];this.s={};this.v={};this.winkT=-4
  this.reset()
 }
 reset(){
  this.s={...expr(this.p,0),yaw:this.p.yaw,pitch:this.p.pitch,tilt:this.p.tilt,lookX:0,lookY:0,mid:0,end:0,jewel:0,cloth:0,ribbon:0,breath:0,lean:0,gloss:.8}
  this.v={};this.t=0;this.frac=0;this.winkT=-4;this.ptr=[0,0,0]
 }
 point(x=0,y=0,amount=1){this.ptr=[clamp(x,-1,1),clamp(y,-1,1),clamp(amount)]}
 blink(){this.winkT=this.t}
 update(dt){this.frac+=Math.max(0,dt);while(this.frac>=1/120-1e-10){this.frac-=1/120;this.step()}return this.s}
 step(){
  const P=this.p,t=this.t+=1/120,s=this.s,v=this.v,A=P.auto?1:0
  const spring=(k,target,w,d=.87)=>{
    const a=(target-s[k])*w*w-2*w*d*(v[k]||0)
    v[k]=(v[k]||0)+a/120;s[k]+=v[k]/120
  }
  const [x,y,active]=this.ptr,F=+P.follow*active
  const a=A*(.23*sin(t*1.075)+.12*sin(t*2.24)+.085*sin(.55*t)),b=A*(.16*sin(t*1.56)+.13*sin(.79*t))
  const ax=F*x+(1-F)*a,ay=F*y+(1-F)*b
  spring('lookX',ax,34);spring('lookY',ay,34)
  spring('yaw',clamp(ax*.86+P.yaw,-1,1),11,.8)
  spring('pitch',clamp(ay*.84+P.pitch,-1,1),10)
  spring('tilt',P.tilt+ax*4.3+A*1.55*sin(.9*t)+(P.expression==='wink'?3:P.expression==='shy'?-3:0),9,.76)
  spring('breath',A*P.breathe*(.85*sin(1.63*t)+.15*sin(3.26*t)),8)
  spring('lean',clamp(.55*s.yaw+.19*A*sin(t*.96),-1,1),5)
  let target=P.wind*5+P.hair*(-.42*s.tilt-.074*v.tilt-2.45*v.yaw+.5*A*sin(2.1*t))
  spring('mid',clamp(target,-13,13),13,.65)
  spring('end',1.2*s.mid+.04*v.mid,9,.55)
  spring('jewel',-.9*s.tilt-.13*v.tilt-2*v.yaw,11,.4)
  spring('cloth',A*(1.55*sin(t*1.9)+.9*sin(t*.9))-.9*v.lean+.15*target,6,.69)
  spring('ribbon',1.2*s.cloth-.6*v.lean,8,.58)
  let q=expr(P,t),elapsed=t-this.winkT
  let blink=Math.max(A*blinkAt(t),ramp(0,.08,elapsed)*(1-ramp(.12,.24,elapsed)))
  for(let k of keys){const lid=k.startsWith('blink');spring(k,lid?Math.max(q[k],blink):q[k],lid?59:k==='blush'?9:k==='open'||k==='wide'?34:16,lid?.72:.91);if(lid&&s[k]>.976)s[k]=1}
  s.gloss=.77+.23*sin(3*t)
 }
}
function makeMesh(part){
 let [x,y,w,h]=part.b
 const rigid=part.rig==='sword'
 const nx=rigid?1:Math.max(5,Math.ceil(w/(y<270?14:29))),ny=rigid?1:Math.max(5,Math.ceil(h/(y<270?12:26)))
 const rest=[],inds=[]
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   rest.push(x+w*i/nx,y+h*j/ny,i/nx,j/ny)
   let a=j*(nx+1)+i
   if(i<nx&&j<ny)inds.push(a,a+1,a+nx+1,a+nx+1,a+1,a+nx+2)
 }
 return {part,nx,ny,rest:new Float32Array(rest),xy:new Float32Array(rest),i:new Uint16Array(inds)}
}
function rotation(x,y,ox,oy,deg){const a=deg*rad,c=Math.cos(a),s=sin(a);return [ox+(x-ox)*c-(y-oy)*s,oy+(x-ox)*s+(y-oy)*c]}
function deform(m,s,p,adjust){
 const {rest,xy,part}=m,{id,rig}=part
 let shown=!(part.hidden||id==='swordL'&&!p.showL||id==='swordR'&&!p.showR||id==='thighBelt'&&!p.belt||adjust?.off)
 m.opacity=!shown?0:id==='blush'?clamp(s.blush):1
 if(!shown)return
 let a=s.yaw,b=s.pitch,h=s.lean,r=s.breath
 let hip=h*7,shoulder=h*14, lift=-3.2*r+Math.abs(h)*1.25
 const side=id.endsWith('L')?-1:1
 let head=['back','crown','face','features','blush','fringe','side','bangA','bangB','loop','drop'].includes(rig)
 let mx=part.b[0]+part.b[2]/2,my=part.b[1]+part.b[3]/2
 for(let j=0;j<rest.length;j+=4){
   let x=rest[j],y=rest[j+1]
   if(adjust){x=mx+(x-mx)*adjust.scale+adjust.x;y=my+(y-my)*adjust.scale+adjust.y}
   if(rig==='sword'){
     const [cx,cy,deg]=part.mount,rot=deg+side*(side<0?p.red:p.blue)+.26*s.cloth+.35*h
     ;[x,y]=rotation(x,y,0,0,rot);x+=cx+hip;y+=cy+lift*.35
   }else if(head){
     // Face turns are projected from a curved surface. Foreground features travel further than the silhouette.
     let x0=x-498,y0=y-178,fx=clamp(1-(x0/107)**2),fy=clamp(1-(y0/132)**2)
     let da=0,db=0
     if(rig==='face'||rig==='blush'||rig==='drop'){da=a*(1.8+6.3*fx);db=b*(2.3+2.9*fx)}
     if(rig==='features'){da=a*(7.1+3.4*fx);db=b*(5.3+1.6*fy)}
     if(rig==='back'){da=-2*a+s.end*ramp(120,296,y)*.52;db=-2*b}
     if(rig==='crown'){da=2*a+3.3*fx*a+s.mid*.48*ramp(137,306,y);db=b*(1+1.8*fy)}
     if(rig==='drop'){
       ;[x,y]=rotation(x,y,side<0?439:557,233,s.jewel)
     }
     if(['fringe','side','bangA','bangB','loop'].includes(rig)){
       const u=rig==='loop'?ramp(60,9,y):ramp(rig==='side'?149:66,rig==='side'?341:215,y)
       const k=rig==='side'?1.25:rig==='loop'?-.78:rig==='bangA'?.62:rig==='bangB'?.84:.59
       const lag=s.mid*u+(s.end-s.mid)*u*u
       da=(3.2+4.2*fx)*a+k*lag+(rig.startsWith('bang')?u*p.bangs:0)
       db=b*(1.2+2.4*fy)+.085*k*lag*side
     }
     x+=da-.029*x0*a*a;y+=db
     ;[x,y]=rotation(x,y,497,263,s.tilt)
     x+=shoulder+1.75*a;y+=lift+1.2*b
   }else if(rig==='legL'||rig==='legR'||rig==='thighBelt'){
     x+=hip*(1-ramp(706,1330,y));y+=.3*lift*(1-ramp(740,938,y))
   }else if(rig==='neck'){
     x+=shoulder+(1-ramp(225,296,y))*1.75*a;y+=lift
   }else{
     const isArm=rig.startsWith('sleeve')
     let chest=1-ramp(348,682,y),f=isArm?1:chest
     let dx=hip+(shoulder-hip)*f,dy=lift*f
     if(isArm){
       // Shoulder pivot and elbow, with hand permanently locked to wrist.
       const px=side<0?354:634,py=365, k=ramp(392,751,y)
       ;[x,y]=rotation(x,y,px,py,side*(.35*r-.47*Math.abs(h))+.44*h)
       ;[x,y]=rotation(x,y,side<0?279:713,565,k*(.45*s.cloth-.4*h))
       dx-=k*(shoulder-hip)*.44
     }else{
       dx+=(x-496)*.006*r*chest
       if(rig==='skirt'||rig.startsWith('belt')){
         let u=ramp(665,910,y);dx+=u*s.cloth*1.6
         dy+=u*(.86*s.cloth*sin(x*.029)+.8*r)
         if(rig==='skirt')dy+=210*(p.skirt-1.2)*clamp((y-653)/252)
         else dx+=u*1.2*s.ribbon
       }
       if(rig==='tie'){const u=ramp(475,808,y);dx+=u*s.ribbon;dy+=.5*u*r}
     }
     x+=dx;y+=dy
   }
   xy[j]=x;xy[j+1]=y
 }
}
const api={Rig,makeMesh,deform,defaults,presets,clamp}
if(typeof module!=='undefined')module.exports=api;else root.SoukaRig=api
})(globalThis)

