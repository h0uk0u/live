// A 120 Hz solver in the character's original artboard coordinates.
(function(root){
'use strict'
const Live=typeof module!=='undefined'?require('./live.js'):root.StudioLive
const face=typeof module!=='undefined'?require('./face.js'):root.SoukaFace
const {clamp,spec}=Live,rad=Math.PI/180,sin=Math.sin
const ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const defaults={expression:'calm',vowel:'rest',talk:false,follow:true,auto:true,breathe:1,hair:1,tilt:0,yaw:0,pitch:0,skirt:1.2,legShadow:.22,red:0,blue:0,bangs:0,wind:0,showL:true,showR:true,belt:true,view:'all',background:'room',mesh:false,physics:true,power:1,breathing:true,gust:false,lipGain:1,beatGain:1,listenGain:1}
// Smile, sadness, surprise, mouth opening, width, brow height, cheek, blink L/R, brow angle L/R, mouth form.
const presets={
 calm:[.34,0,0,0,.82,0,.06,0,0,0,0,.34],
 smile:[.79,0,0,.11,.92,.17,.35,.06,.06,0,0,.84],
 joy:[1,0,0,.64,.96,.27,.45,1,1,0,0,1],
 wink:[.96,0,0,.38,.88,.15,.38,1,0,.16,-.1,.96],
 surprise:[.03,0,1,.67,.48,.1,.1,0,0,0,0,.03],
 shy:[.58,.42,0,.07,.67,.06,.91,.18,.18,-.3,-.3,.45],
 drowsy:[.07,.19,0,.12,.53,-.28,.19,.63,.63,-.21,-.21,.01],
 angry:[.03,0,0,.15,.69,-.41,.22,.17,.17,1,1,-.9],
 sad:[.02,.93,0,.03,.7,-.12,.17,.23,.23,-.62,-.62,-.88],
 nervous:[.13,.38,.46,.26,.52,.17,.33,.05,.14,-.62,.12,-.42],
 relieved:[.65,.35,0,.19,.89,.1,.24,.81,.81,-.32,-.32,.78],
 tsun:[.13,0,0,0,.63,-.18,.72,.28,.18,.85,.75,-.75],
 sleep:[0,.08,0,0,.58,-.28,.11,1,1,-.18,-.18,.04]
}
const keys=['smile','sad','surprise','open','wide','brow','blush','blinkL','blinkR','angleL','angleR','form']
const blinkShape=t=>ramp(0,.1,t)*(1-ramp(.15,.3,t))
function expression(p,name,t){
 const row=presets[name]||presets.calm,q={}
 for(let i=0;i<keys.length;i++)q[keys[i]]=row[i]
 let ph=p.speechVowel??p.vowel
 if(p.talk&&!p.speechVowel)ph=['a','i','u','e','o','rest','a','e','u','i','rest','rest'][Math.floor(t*5.6)%12]
 if(ph!=='rest'&&face.vowels[ph]){
  const [w,o,m]=face.vowels[ph];q.open=o;q.wide=w;q.form=clamp(q.form*.63+m,-1,1)
 }
 if((p.talk||p.speechVowel)&&ph==='rest')q.open=0
 return q
}
const air=()=>({lip:0,beat:0,listen:0,active:false,voice:false})
class Rig{
 constructor(options={}){this.p={...defaults,...options};this.reset()}
 reset(){
  this.s={...expression(this.p,this.p.expression,0),yaw:this.p.yaw,pitch:this.p.pitch,tilt:this.p.tilt,lookX:0,lookY:0,
   mid:0,end:0,back:0,jewel:0,cloth:0,ribbon:0,breath:0,lean:0,gloss:.8,bodyY:0,bodyZ:0,bustX:0,bustY:0,
   lagX:0,lagY:0,gust:0,ambient:0,jump:0}
  this.v={};this.t=0;this.frac=0;this.winkT=-4;this.ptr=[0,0,0]
  this.fixed={};this.cue=null;this.audio=air();this.motion=null;this.state='idle';this.live={}
  this.nextBlink=2.4;this.blinkT=-10;this.nextLook=1.4;this.idlePoint=[0,0];this.seed=1103
  this.frame=this.compose()
 }
 random(){this.seed=(this.seed*16807)%2147483647;return this.seed/2147483647}
 point(x=0,y=0,amount=1){this.ptr=[clamp(x,-1,1),clamp(y,-1,1),clamp(amount)]}
 blink(){this.winkT=this.t}
 play(name){this.motion=Live.clips[name]?{name,start:this.t}:null}
 get mood(){return this.cue?.expression??(this.state==='drowsy'?'drowsy':this.p.expression)}
 update(dt){
  this.frac+=Math.max(0,dt)
  while(this.frac>=1/120-1e-10){this.frac-=1/120;this.step()}
  return this.frame=this.compose()
 }
 step(){
  const p=this.p,t=this.t+=1/120,s=this.s,v=this.v,A=p.auto?1:0,name=this.mood,au=this.audio
  const spring=(k,target,w,d=.87)=>{
    const a=(target-s[k])*w*w-2*w*d*(v[k]||0)
    v[k]=(v[k]||0)+a/120;s[k]+=v[k]/120
  }
  if(this.motion&&t-this.motion.start>=Live.clips[this.motion.name].duration)this.motion=null
  const talk=this.state==='speaking'||p.speechVowel!==undefined
  const c=this.motion?Live.sample(this.motion.name,t-this.motion.start):talk?Live.sample('talk',t%2.8):{}
  if(t>=this.nextBlink){this.blinkT=t;this.nextBlink=t+1.5+4.5*this.random()}
  if(t>=this.nextLook){
    this.nextLook=t+.8+this.random()*2.5
    this.idlePoint=this.random()<.5?[0,0]:[this.random()*.9-.45,this.random()*.6-.3]
  }
  const [x,y,active]=this.ptr,F=+p.follow*active,think=this.state==='thinking',listen=this.state==='listening'
  const ax=F*x+(1-F)*(think?.52:name==='tsun'?-.75:A*this.idlePoint[0])
  const ay=F*y+(1-F)*(think?-.5:name==='shy'?.68:name==='sad'?.45:A*this.idlePoint[1])
  const gust=p.gust?clamp(.42+.30*sin(.131*t+1.3)+.22*sin(.047*t)+.14*sin(.53*t)):0
  spring('gust',gust,1.4,.95)
  const flutter=(.55*sin(2*Math.PI*2.7*t)+.22*sin(2*Math.PI*4.1*t))*gust
  spring('lookX',ax,16,.9);spring('lookY',ay+(c.lookY||0),16,.9)
  spring('ambient',A*(sin(t*.96)*.64+.28*sin(1.96*t)),5)
  spring('yaw',clamp(p.yaw+ax*(F?.86:.43)+A*(.15*sin(t*1.075)+.07*sin(2.24*t))+(c.yaw||0),-1,1),11,.78)
  spring('pitch',clamp(p.pitch+ay*(F?.84:.38)+A*.13*sin(t*1.56)+(c.pitch||0)+(name==='sleep'?.35:0)+au.beat*.035,-1,1),11,.78)
  spring('tilt',p.tilt+ax*3.6+A*1.25*sin(.9*t)+(name==='wink'?3:name==='shy'?-3:name==='sleep'?5:think?4:0)+(c.tilt||0),11,.78)
  spring('breath',A*p.breathe*+p.breathing*(.85*sin(1.63*t)+.15*sin(3.26*t)),8)
  spring('lean',clamp(.52*s.yaw+.14*s.ambient+A*.2*sin(2*Math.PI*t/15.5345)+au.beat*.1,-1,1),6,.85)
  spring('bodyY',(c.bodyY||0)+1.5*s.pitch+(listen?.67*sin(2*t):0),10,.79)
  spring('bodyZ',(c.bodyZ||0)+.4*gust*sin(.11*t)+au.beat*2+.58*s.lean,8,.8)
  const jump=c.jump||0,velocity=(jump-s.jump)*120/460;s.jump=jump
  spring('bustX',clamp(-s.lean*.9,-1,1),8.5,.5)
  spring('bustY',clamp(-velocity*1.5-s.bodyY*.02,-1,1),10.5,.45)
  // Only velocity differences contribute lag. Root attachment and parallax are applied in deform().
  spring('lagX',clamp(-.24*v.yaw,-1,1),Math.sqrt(34),3.6/(2*Math.sqrt(34)))
  spring('lagY',clamp(-.22*v.pitch,-1,1),Math.sqrt(30),3.4/(2*Math.sqrt(30)))
  const wind=clamp(p.wind,-1,1)*5
  const target=clamp(-.25*s.tilt-.072*v.tilt-2.45*v.yaw-1.35*v.lean-.6*v.pitch+.91*s.ambient,-12,12)
  spring('mid',target,Math.sqrt(46),4.6/(2*Math.sqrt(46)))
  spring('end',-.28*s.tilt-.13*v.tilt-.74*v.lean+.16*s.mid,Math.sqrt(52),5/(2*Math.sqrt(52)))
  spring('back',-1.5*v.yaw-.07*v.tilt-.7*v.ambient-.36*v.pitch-.11*v.bodyY,Math.sqrt(24),3.4/(2*Math.sqrt(24)))
  spring('jewel',-.9*s.tilt-.13*v.tilt-2*v.yaw,11,.4)
  spring('cloth',A*(1.55*sin(t*1.9)+.9*sin(t*.9))-.9*v.lean+.15*(target+wind+gust*5+(c.hair||0)),6,.69)
  spring('ribbon',1.2*s.cloth-.6*v.lean,8,.58)
  s.windX=wind+7*gust+flutter+(c.hair||0);s.windZ=1.4*sin(.23*t)*gust;s.windBack=wind*.64+5.5*s.gust+(c.back||0)
  const q=expression(p,name,t)
  const attention=Math.max(au.listen,listen?.65:0)
  q.blush=clamp(q.blush+attention*.35)
  q.brow+=(c.brow||0)+(think?.19:0);q.form+=attention*.18+(c.form||0)
  if(!p.speechVowel&&au.active){q.open=au.lip;q.wide=.76+.16*au.lip}
  else if(!p.speechVowel&&!p.talk&&p.vowel==='rest'&&!this.cue?.text&&c.mouth!==undefined)q.open=c.mouth
  const blink=Math.max(A*blinkShape(t-this.blinkT),blinkShape(t-this.winkT))
  for(const k of keys){
   const lid=k.startsWith('blink')
   spring(k,lid?Math.max(q[k],blink):q[k],lid?59:k==='blush'?9:k==='open'||k==='wide'?34:16,lid?.72:.91)
   if(lid&&s[k]>.989)s[k]=1
  }
  s.gloss=.77+.23*sin(3*t)
 }
 compose(){
  const s=this.s,p=this.p,phys=p.physics?clamp(p.power,0,2):0,hair=phys*clamp(p.hair,0,2)
  const v=this.live,manual=this.fixed,temp=this.cue?.params
  const use=(k,val)=>{const key='Param'+k,d=spec[key];return v[key]=clamp(temp?.[key]??manual[key]??val,d.min,d.max)}
  const o={...s}
  o.yaw=use('AngleX',s.yaw*30)/30;o.pitch=-use('AngleY',-s.pitch*30)/30;o.tilt=use('AngleZ',s.tilt)
  o.lookX=use('EyeBallX',s.lookX);o.lookY=-use('EyeBallY',-s.lookY)
  // Protocol L/R = character left/right. Legacy bitmap L/R = viewer left/right.
  for(const side of ['L','R']){
    const screen=side==='L'?'R':'L'
    o['blink'+screen]=1-use('Eye'+side+'Open',1-s['blink'+screen])
    o['eyeSmile'+screen]=use('Eye'+side+'Smile',s.smile)
    o['brow'+screen]=use('Brow'+side+'Y',s.brow)
    o['angle'+screen]=use('Brow'+side+'Angle',s['angle'+screen])
  }
  o.blush=use('Cheek',s.blush);o.form=use('MouthForm',s.form);o.open=use('MouthOpenY',s.open)
  o.lean=use('BodyAngleX',s.lean*10)/10;o.bodyY=-use('BodyAngleY',-s.bodyY);o.bodyZ=use('BodyAngleZ',s.bodyZ)
  o.breath=(use('Breath',.5+.35*s.breath)-.5)/.35;o.ambient=use('AmbientSway',s.ambient)
  o.bustX=use('BustX',s.bustX*phys);o.bustY=use('BustY',s.bustY*phys)
  o.lagX=use('BangsLagX',s.lagX*hair);o.lagY=use('BangsLagY',s.lagY*hair)
  o.mid=use('HairSwayX',(s.mid+(s.windX||0))*hair)
  o.end=use('HairSwayZ',(s.end+(s.windZ||0))*hair)
  o.back=use('HairBackSway',(s.back+(s.windBack||0))*hair)
  o.cloth=clamp(s.cloth*phys,-6,6);o.jewel=clamp(s.jewel*phys,-18,18);o.ribbon=clamp(s.ribbon*phys,-9,9)
  return o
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
 let hip=h*7,shoulder=h*14+2.5*s.ambient, lift=-3.2*r+Math.abs(h)*1.25+s.bodyY*1.8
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
     if(rig==='back'){da=-3.4*a+s.back*ramp(120,296,y)*.83;db=-2*b}
     if(rig==='crown'){da=(2+3.3*fx)*a*(.53+.47*ramp(90,222,y))+s.mid*.31*ramp(137,306,y);db=b*(1+1.8*fy)}
     if(rig==='drop'){
       ;[x,y]=rotation(x,y,side<0?439:557,233,s.jewel)
     }
     if(['fringe','side','bangA','bangB','loop'].includes(rig)){
       const u=rig==='loop'?ramp(60,9,y):ramp(rig==='side'?149:66,rig==='side'?341:215,y)
       const k=rig==='side'?1.25:rig==='loop'?-.78:rig==='bangA'?.62:rig==='bangB'?.84:.59
       const front=rig!=='side'&&rig!=='loop',lag=(s.mid*.56*u+s.end*.38*u*u)*(front?.56:1)
       const attach=front?.30+.70*ramp(55,184,y):1
       da=(3.2+4.2*fx)*a*attach+k*lag+(rig.startsWith('bang')?u*p.bangs:0)+(front?4.1*s.lagX*u:0)
       db=b*(1.2+2.4*fy)*attach+.085*k*lag*side+(front?3.1*s.lagY*u:0)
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
       if(rig==='jacket'||rig==='tie'||rig==='harness'){
         // Local cloth follow-through. The collar and belt are immobile in this channel.
         let g=ramp(346,389,y)*(1-ramp(499,610,y))*Math.exp(-.5*(((x-496)/109)**2+((y-447)/76)**2))
         dx+=3.6*g*s.bustX;dy+=4.2*g*s.bustY
       }
       if(rig==='skirt'||rig.startsWith('belt')){
         let u=ramp(665,910,y);dx+=u*s.cloth*1.6
         dy+=u*(.86*s.cloth*sin(x*.029)+.8*r)
         if(rig==='skirt')dy+=210*(p.skirt-1.2)*Math.max(0,(y-653)/252)
         else dx+=u*1.2*s.ribbon
       }
       if(rig==='tie'){const u=ramp(475,808,y);dx+=u*s.ribbon;dy+=.5*u*r}
     }
     x+=dx;y+=dy
   }
   if(rig!=='sword'){
     const wt=head?1:1-ramp(410,688,y)
     if(wt)[x,y]=rotation(x,y,498,675,s.bodyZ*.56*wt)
   }
   // Compress above the waist on takeoff/landing. The shoes stay planted.
   y+=s.jump<0?s.jump:s.jump*(rig==='sword'?1:1-ramp(620,1500,y))
   xy[j]=x;xy[j+1]=y
 }
}
const api={Rig,makeMesh,deform,defaults,presets,clamp}
if(typeof module!=='undefined')module.exports=api;else root.SoukaRig=api
})(globalThis)

