/* No dependencies or external resources. See README for the integration API. */
(function(root) {
'use strict'
const {Rig,makeMesh,deform}=root.SoukaRig
const image=url=>new Promise((resolve,reject)=>{const im=new Image;im.onload=()=>resolve(im);im.onerror=()=>reject(Error('画像を読み込めません'));im.src=url})
// Stock waist-length legs only. Keep the straps, outlines and footwear.
function legCanvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
function flatPart(src,id){
 const w=src.width,h=src.height,left=id==='legL',cloth=id==='skirt'
 const base=legCanvas(w,h),ctx=base.getContext('2d')
 ctx.drawImage(src,0,0)
 const pixels=ctx.getImageData(0,0,w,h),d=pixels.data
 const mask=legCanvas(w,h),mc=mask.getContext('2d'),m=mc.createImageData(w,h)
 for(let y=cloth?265:0;y<(cloth?h:left?684:655);y++){
   for(let x=0;x<w;x++){
     const k=(y*w+x)*4,r=d[k],g=d[k+1],b=d[k+2]
     if(!d[k+3])continue
     if(cloth){
       // Remove skin-colored cutout remnants below the pleats.
       if(y>=284 && r>170 && g>118 && r-g>14 && b>=g-20 && r>b+8)d[k+3]=0
       continue
     }
     if(r>=172 && g>=113 && b>=112 && r>=g+4 && r>=b+2 && b<=g+37){
       d[k]=255;d[k+1]=227;d[k+2]=222
       m.data[k+3]=d[k+3]
     }
   }
 }
 ctx.putImageData(pixels,0,0);mc.putImageData(m,0,0)
 return {base,mask}
}
function legLighting(actor){
 const layers={}
 for(const id of ['legL','legR','skirt']){
   const src=actor.originals[id]
   if(!src||src.height!==(id==='skirt'?339:911)||src.width!==({legL:190,legR:178,skirt:534})[id])return
 }
 for(const id of ['legL','legR','skirt']){
   layers[id]=flatPart(actor.originals[id],id)
   actor.originals[id]=actor.textures[id]=layers[id].base
 }
 const cast=legCanvas(534,500),ctx=cast.getContext('2d')
 let last='',lastSkirt
 return p=>{
   const a=actor.adjust,sk=a.skirt||{},k=1+210*((p.skirt??1.2)-1.2)/252
   const strength=Math.max(0,Math.min(1,p.legShadow??0.22))
   const key=JSON.stringify([k,strength,sk,a.legL,a.legR,!!actor.custom.skirt,!!actor.custom.legL,!!actor.custom.legR])
   if(last===key&&lastSkirt===actor.textures.skirt)return
   lastSkirt=actor.textures.skirt
   last=key
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,534,500)
   if(!sk.off && strength){
     ctx.save();ctx.translate(0,53);ctx.scale(1,k);ctx.translate(267+(sk.x||0),116.5+(sk.y||0))
     ctx.scale(sk.scale||1,sk.scale||1)
     ctx.globalAlpha=.28
     for(let j=4;j<=29;j+=3)ctx.drawImage(actor.textures.skirt,-267,-169.5+j/k,534,339)
     ctx.restore()
   }
   for(const id of ['legL','legR']){
     if(actor.custom[id])continue
     const {base,mask}=layers[id],w=base.width,h=base.height
     const out=legCanvas(w,h),c=out.getContext('2d'),adj=a[id]||{}
     c.save();c.translate(w/2,h/2);c.scale(1/(adj.scale||1),1/(adj.scale||1))
     c.translate(-w/2-(adj.x||0),-h/2-(adj.y||0))
     c.drawImage(cast,id==='legL'?-82:-290,-80);c.restore()
     c.globalCompositeOperation='source-in';c.fillStyle='rgba(149,60,83,'+strength+')';c.fillRect(0,0,w,h)
     c.globalCompositeOperation='destination-in';c.drawImage(mask,0,0)
     layers[id].shadow=out
     const result=legCanvas(w,h),r=result.getContext('2d')
     r.drawImage(base,0,0);r.drawImage(out,0,0)
     actor.textures[id]=result
   }
   actor.legLayers=layers
 }
}

// Camera envelopes use this model's opaque sword tips, not the source article's artboard.
function camera(p,s){
 const follow=Math.min(0,s.jump)
 if(p.view==='face')return [264,-61+.92*follow,467,451]
 if(p.view==='bust')return [14,-62+.82*follow,967,882]
 if(!p.showL&&!p.showR)return [44,-141,904,1797]
 const reach=p.showL?Math.max(0,p.red)*21:0
 const w=p.showL?1776+reach*2:1510
 const top=p.showR?-328-Math.max(0,-p.blue)*4:-139
 const bottom=1650+Math.max(0,p.showL?-p.red*14:0,p.showR?-p.blue*9:0)
 return [498-w/2,top,w,bottom-top]
}
function simple(ctx,t,m,p){
 const {xy,nx,ny,part}=m;let a=nx*4,b=ny*(nx+1)*4,x=xy[0],y=xy[1]
 if(part.id==='skirt'){
   // Use the same waist anchor as the mesh and the skirt shadow.
   const k=1+210*(p.skirt-1.2)/252,u=53/339*t.height
   ctx.save();ctx.globalAlpha=m.opacity
   ctx.translate(x,y);ctx.scale((xy[a]-x)/t.width,(xy[a]-x)*part.b[3]/part.b[2]/t.height)
   ctx.drawImage(t,0,0,t.width,u,0,0,t.width,u+.45)
   ctx.drawImage(t,0,u,t.width,t.height-u,0,u,t.width,(t.height-u)*k)
   ctx.restore();return
 }
 // Fit the transform across the centre so local bends also read in the CPU fallback.
 const middle=Math.floor(ny/2)*(nx+1)*4,midX=Math.floor(nx/2)*4
 const xx=(xy[middle+a]-xy[middle])/t.width,yx=(xy[middle+a+1]-xy[middle+1])/t.width
 const xy2=(xy[midX+b]-xy[midX])/t.height,yy=(xy[midX+b+1]-xy[midX+1])/t.height
 const shiftX=xy[middle+midX]-xx*t.width*Math.floor(nx/2)/nx-xy2*t.height*Math.floor(ny/2)/ny
 const shiftY=xy[middle+midX+1]-yx*t.width*Math.floor(nx/2)/nx-yy*t.height*Math.floor(ny/2)/ny
 ctx.save();ctx.globalAlpha=m.opacity;ctx.transform(xx,yx,xy2,yy,shiftX,shiftY)
 ctx.drawImage(t,0,0);ctx.restore()
}
function webgl(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,preserveDrawingBuffer:false,powerPreference:'low-power'})
 if(!gl)return null
 const vs='#version 300 es\nin vec4 pkt;out vec2 uv;uniform vec4 view;void main(){uv=pkt.zw;vec2 q=(pkt.xy-view.xy)*view.zw;gl_Position=vec4(q*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}'
 const fs='#version 300 es\nprecision mediump float;in vec2 uv;uniform float opacity;uniform bool wire;uniform sampler2D art;out vec4 color;void main(){vec4 a=texture(art,uv);if(a.a<0.004)discard;color=wire?vec4(.04,.37,.65,.54):a*opacity;}'
 let pg=gl.createProgram()
 for(const [tp,str] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   let sh=gl.createShader(tp);gl.shaderSource(sh,str);gl.compileShader(sh)
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
   gl.attachShader(pg,sh)
 }
 gl.linkProgram(pg);if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pg));gl.useProgram(pg)
 const pkt=gl.getAttribLocation(pg,'pkt'),view=gl.getUniformLocation(pg,'view'),opacity=gl.getUniformLocation(pg,'opacity'),wire=gl.getUniformLocation(pg,'wire')
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
 const cache=new Map
 function prepare(m){
   let a={v:gl.createBuffer(),i:gl.createBuffer(),l:gl.createBuffer(),t:gl.createTexture()}
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,a.i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.i,gl.STATIC_DRAW)
   let lines=[]
   for(let j=0;j<m.i.length;j+=3)lines.push(m.i[j],m.i[j+1],m.i[j+1],m.i[j+2],m.i[j+2],m.i[j])
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,a.l);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(lines),gl.STATIC_DRAW)
   gl.bindTexture(gl.TEXTURE_2D,a.t)
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   cache.set(m,a);return a
 }
 return function render(list,tex,cam,mesh){
   gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
   gl.uniform4f(view,...cam);gl.enableVertexAttribArray(pkt)
   for(let m of list){
    if(!m.opacity)continue
    const a=cache.get(m)||prepare(m),t=tex[m.part.id]
    gl.bindTexture(gl.TEXTURE_2D,a.t)
    if(t!==a.last||m.part.rig==='features'){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,t);gl.generateMipmap(gl.TEXTURE_2D);a.last=t
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,a.v);gl.bufferData(gl.ARRAY_BUFFER,m.xy,gl.DYNAMIC_DRAW)
    gl.vertexAttribPointer(pkt,4,gl.FLOAT,false,16,0)
    gl.uniform1f(opacity,m.opacity);gl.uniform1i(wire,0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,a.i)
    gl.drawElements(gl.TRIANGLES,m.i.length,gl.UNSIGNED_SHORT,0)
    if(mesh){gl.uniform1i(wire,1);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,a.l);gl.drawElements(gl.LINES,m.i.length*2,gl.UNSIGNED_SHORT,0)}
   }
 }
}
class Souka {
 static async create(canvas,{base='./',bundle,params}={}){
   const data=bundle?.model||await (await fetch(base+'model.json')).json()
   const originals={}
   await Promise.all(data.parts.map(async t=>{originals[t.id]=await image(bundle?bundle.textures[t.id]:base+'Parts/'+t.id+'.png')}))
   return new Souka(canvas,data,originals,params)
 }
 constructor(canvas,model,originals,params={}){
   this.canvas=canvas;this.model=model;this.originals=originals;this.textures={...originals};this.adjust={};this.custom={};this.lightLegs=legLighting(this);this.meshes=model.parts.filter(x=>!x.hidden).map(makeMesh)
   this.rig=new Rig(params);this.params=this.rig.p;this.face=document.createElement('canvas');this.face.width=748;this.face.height=504
   this.ff=this.face.getContext('2d');this.textures.features=this.face
   this.gpu=webgl(canvas)
   if(!this.gpu)this.ctx=canvas.getContext('2d')
   canvas.addEventListener('webglcontextlost',e=>e.preventDefault())
   canvas.addEventListener('webglcontextrestored',()=>{this.gpu=webgl(canvas);this.render()})
 }
 set(values){Object.assign(this.params,values)}
 look(x,y,on=1){this.rig.point(x,y,on)}
 setSpeech(vowel='rest'){this.set({talk:false,vowel})}
 async replace(id,src){
   if(!this.originals[id]||id==='features')throw Error('対象外のパーツです')
   if(!src){this.textures[id]=this.originals[id];delete this.custom[id];return}
   if(typeof src!=='string'||!/^data:image\/(png|webp);base64,/i.test(src)||src.length>13333334)throw Error('PNGまたはWebPを指定してください（10MB以内）')
   const im=await image(src);if(im.width>4096||im.height>4096)throw Error('4096px以内にしてください')
   this.custom[id]=src;this.textures[id]=im
 }
 render(dt=0,frame){
   const s=this.rig.update(Math.min(dt,.1)),p=this.params,canvas=this.canvas
   if(this.lightLegs)this.lightLegs(p)
   root.SoukaFace.drawFace(this.ff,this.textures,{...s,adjust:this.adjust})
   for(let m of this.meshes)deform(m,s,p,this.adjust[m.part.id])
   let target=frame||camera(p,s)
   if(!frame){
     const blend=!this.lastFrame||!this.smoothView?1:1-Math.exp(-dt*9)
     if(blend===1)this.transition=0
     if(this.lastFrame&&blend<1){
       if(this.lastView!==p.view)this.transition=1
       if(this.transition){
        target=target.map((v,i)=>this.lastFrame[i]+(v-this.lastFrame[i])*blend)
        this.transition*=1-blend;if(this.transition<.002)this.transition=0
       }
     }
     this.lastFrame=target;this.lastView=p.view
   }
   let [x,y,w,h]=target
   const pad=frame?0:Math.min(12*canvas.width/(canvas.clientWidth||canvas.width),canvas.height*.052)
   let k=Math.min(canvas.width/w,(canvas.height-2*pad)/h),X=x+(w-canvas.width/k)/2,Y=y+(h-canvas.height/k)/2
   this.viewport={X,Y,k,w:canvas.width/k,h:canvas.height/k}
   if(this.gpu)this.gpu(this.meshes,this.textures,[X,Y,k/canvas.width,k/canvas.height],p.mesh)
   else {
     let c=this.ctx;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);c.setTransform(k,0,0,k,-X*k,-Y*k)
     for(let m of this.meshes)if(m.opacity)simple(c,this.textures[m.part.id],m,p)
     if(p.mesh){c.lineWidth=1/k;c.strokeStyle='#20749b80';c.beginPath()
       for(const m of this.meshes)if(m.opacity)for(let i=0;i<m.i.length;i+=3){let a=m.i[i]*4,b=m.i[i+1]*4,f=m.i[i+2]*4;c.moveTo(m.xy[a],m.xy[a+1]);c.lineTo(m.xy[b],m.xy[b+1]);c.lineTo(m.xy[f],m.xy[f+1]);c.closePath()}c.stroke()}
   }
 }
 png(){
   const c=this.canvas,prev=[c.width,c.height],frame=camera(this.params,this.rig.frame)
   const k=this.params.view==='face'?4:this.params.view==='bust'?2:1
   try{
     c.width=Math.round(frame[2]*k);c.height=Math.round(frame[3]*k);this.render(0,frame)
     return new Promise(resolve=>c.toBlob(resolve,'image/png'))
   }finally{[c.width,c.height]=prev;this.render()}
 }
}
Souka.camera=camera
root.Souka=Souka
})(globalThis);


