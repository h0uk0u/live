// Dynamic detail plane, model units. Right and left refer to image coordinates.
(function(root) {
const vowels={rest:[.71,0,0],a:[.92,1,.08],i:[1.04,.27,.23],u:[.43,.41,-.03],e:[1.02,.59,.18],o:[.62,.81,0]}
function drawFace(c,tex,s={}){
 const {yaw=0,pitch=0,lookX=0,lookY=0,blinkL=0,blinkR=0,smile=.24,sad=0,surprise=0,open=0,wide=.8,brow=0,gloss=1}=s
 const begin=()=>c.beginPath(),move=(x,y)=>c.moveTo(x,y),L=(x,y)=>c.lineTo(x,y),Q=(...pts)=>c.quadraticCurveTo(...pts),C=(...pts)=>c.bezierCurveTo(...pts)
 const stroke=(ink,w)=>{c.lineWidth=w;c.strokeStyle=ink;c.stroke()},fill=ink=>{c.fillStyle=ink;c.fill()}
 const dot=(x,y,w,h,color)=>{begin();c.ellipse(x,y,w,h,0,0,Math.PI*2);fill(color)}
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,c.canvas.width,c.canvas.height)
 c.scale(c.canvas.width/187,c.canvas.height/126);c.translate(-404,-140);c.lineCap=c.lineJoin='round'
 c.save();c.translate(498+1.6*yaw,226+pitch*1.3)
 begin();move(-.85,-1.35);Q(.8,-.3,1.15,2.8);Q(-.08,2,-1.5,-.1);fill('#efadb5')
 dot(0,-1.8,1.15,.65,'#fff')
 c.restore()
 for(const left of [true,false]){
   const side=left?1:-1, cl=left?blinkL:blinkR, corner=left?'L':'R'
   const eye=s["eyeSmile"+corner]??smile, browY=s["brow"+corner]??brow
   const a=Math.min(1.22,Math.max(0,1-cl)*(.87-.13*eye+.21*surprise-.15*sad))
   c.save()
   c.translate(left?459:536,left?200:198.65)
   c.scale(side*(1-.105*Math.max(0,yaw*side)),1)
   const curve=7-7.5*eye, u1=curve-(20.5+5*eye)*a-4*eye, u2=curve-(21+4*eye)*a-5*eye
   const outer=5.5-10.2*a, inner=5.5-2.6*a, lower=5.5+9.6*a
   const lid=()=>{move(-21.3,outer);C(-14,u1,10,u2,19.8,inner)}
   const sclera=()=>{begin();lid();C(15,lower+.2, -10,lower+2,-16,lower-2.8);Q(-19,lower-5,-21.3,outer);c.closePath()}
   // Brow narrows towards its outer edge.
   c.save();c.translate(0,3.8*sad-3*surprise-6*browY-2.4*eye);c.translate(0,-28);c.rotate(.36*(s["angle"+corner]||0));c.translate(0,28)
   begin();move(-19,-26+3*sad);Q(-4,-33-3*sad,15,-28-7*sad+5*brow);Q(17,-26-6*sad+5*brow,13,-26-6*sad+5*brow);Q(-3,-31-4*sad,-19,-26+3*sad);fill('#57455c');c.restore()
   if(a>.06){
     c.save();c.globalAlpha=Math.min(1,1.5*a)
     begin();move(-19,outer-4);C(-11,u1-8,9,u2-7,17,inner-4);stroke('#b0758a',.47)
     begin();move(-21,outer-3);C(-20,u1-5,-6,u1-4,11,u2+1);Q(-12,u1-1,-21,outer+3);fill('#f4b7be')
     c.restore()
     c.save();sclera();c.clip();fill('#fffdfa')
     let dx=side*lookX*5.7,dy=lookY*3.6
     const tune=s.adjust?.['iris'+corner],size=(tune?.scale||1)*32; dx+=side*(tune?.x||0);dy+=tune?.y||0
     c.drawImage(tex['iris'+corner],dx+.6-size/2,dy-.35-size/2,size,size)
     let dark=c.createLinearGradient(0,u1,0,(inner+u1)/2+3);dark.addColorStop(0,'#4c395e99');dark.addColorStop(1,'#74628400');fill(dark)
     c.globalAlpha=.83*gloss;dot(dx-4.8,dy-6,1.3,1.2,'#fff');dot(dx+9.3,dy+2,1,1.15,'#fff')
     c.restore()
     c.save();c.globalAlpha=Math.min(1,a*1.16)
     begin();move(-21,outer);Q(-19,lower-5,-16,lower-3);C(-10,lower+2,12,lower+.2,18,inner+3);stroke('#aa7485',.73)
     begin();move(-18,lower-3);Q(-14,lower,-6,lower+.1);stroke('#594158',1)
     begin();move(-17,lower-2.8);L(-19,lower-1.8);move(-13,lower-1);L(-14.4,lower+.55);stroke('#643f50',.82)
     begin();move(-5,lower+2.3);Q(3,lower+3,10,lower+1);stroke('#f1b1b3',.56)
     c.restore()
   }
   begin();lid();C(15,u2-2,2,u1-4.6,-11,u1-2.2);Q(-12,u1-4,-14.5,u1-3.4)
   Q(-16,u1-3,-16.8,u1-.6);Q(-21,u1+1,-29,outer-3);Q(-25,outer+1,-22,outer+1)
   Q(-21,outer+3,-19.6,outer+5);Q(-21,outer+1,-21.3,outer);fill(left?'#4f344c':'#41334b')
   begin();move(-22,outer-1);L(-27,outer-6);Q(-25,outer-.5,-23,outer+.2);L(-28,outer+1.4);L(-20,outer+1);fill('#4b3247')
   begin();move(-17,u1+.4);Q(-8,u1-3.3,7,u2-1.5);stroke('#885674',.84)
   begin();move(-19,u1+.4);Q(-17,u1-.9,-16,u1-.55);stroke('#ddb2c6',.83)
   c.restore()
 }
 c.save();c.translate(498+yaw*1.35,246.1+pitch*.4)
 const w=16.1*wide*(1-.25*surprise), h=16*open, lift=3.85*(s.form??smile)-.5*sad+.32
 const upper=()=>{move(-w,-lift);C(-.62*w,.5-.24*h,.58*w,.5-.24*h,w,-lift)}
 if(h>.85){
   begin();upper();C(.8*w,h*1.1,-.8*w,h*1.1,-w,-lift);fill('#873d5d')
   c.save();c.clip()
   dot(0,h*.92,w*.92,h*.61,'#ff9ba9')
   dot(.1,h*.88,w*.65,h*.41,'#ffbac0')
   if(w>12){begin();move(-w,-h);L(w,-h);L(w,-lift);Q(0,2.8-.15*h,-w,-lift);fill('#fffaf8')}
   c.restore();begin();upper();C(.8*w,h*1.1,-.8*w,h*1.1,-w,-lift);c.closePath();stroke('#62314a',.91)
 }else{
   begin();upper();stroke('#93485a',1.02)
   begin();move(-w,-lift-.16);L(-w+1.45,-lift+.5);move(w,-lift-.16);L(w-1.4,-lift+.6);stroke('#6b374f',.84)
 }
 dot(-.6,.71*h+3.4,2.8,.77,'#fffdfb')
 c.restore()
}
const api={drawFace,vowels}
if(typeof module!=='undefined')module.exports=api;else root.SoukaFace=api
})(globalThis);

