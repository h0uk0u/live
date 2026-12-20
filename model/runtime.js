/* No dependencies or external resources. See README for the integration API. */
(function(root) {
'use strict'
const {Rig,makeMesh,deform}=root.SoukaRig
const image=url=>new Promise((resolve,reject)=>{const im=new Image;im.onload=()=>resolve(im);im.onerror=()=>reject(Error('画像を読み込めません'));im.src=url})
// The stock legL cutout includes two red hem fragments. Bridge the shadow
// between clean scanlines before meshing, so skirt movement cannot expose them.
function cleanRightLeg(src){
 if(!src || src.width!==190 || src.height!==774)return src
 const out=document.createElement('canvas')
 out.width=src.width;out.height=src.height
 const ctx=out.getContext('2d')
 ctx.drawImage(src,0,0)
 const {data}=ctx.getImageData(96,80,1,1)
 if(data[0]<100 || data[1]>50 || data[2]>80)return src
 ctx.clearRect(0,71,190,19)
 ctx.clearRect(0,90,51,6);ctx.clearRect(159,90,31,6)
 ctx.clearRect(0,96,50,26);ctx.clearRect(161,96,29,26)
 ctx.drawImage(src,51,90,108,1,51,71,108,19)
 const fade=ctx.createLinearGradient(0,71,0,90)
 fade.addColorStop(0,'#edbec0');fade.addColorStop(1,'rgba(237,190,192,0)')
 ctx.fillStyle=fade;ctx.fillRect(51,71,108,19)
 ctx.fillStyle='#995f69'
 ctx.beginPath()
 ctx.moveTo(48.4,71);ctx.lineTo(50,96);ctx.lineTo(52,96);ctx.lineTo(51.5,71)
 ctx.closePath()
 ctx.moveTo(159,71);ctx.lineTo(159,96);ctx.lineTo(161,96);ctx.lineTo(160.8,71)
 ctx.fill()
 return out
}
// Continue each thigh up under the waistband. Keep all original world
// coordinates below the join. The standard-size export crops only padding.
function extendLeg(src,id,top=680){
 const left=id==='legL',y0=left?817:814,w=src.width
 const pad=y0-top,join=left?65:55
 const out=document.createElement('canvas')
 out.width=w;out.height=src.height+pad
 const c=out.getContext('2d')
 c.drawImage(src,0,pad)
 c.clearRect(0,0,w,pad+join)
 const [a,b]=left?[48,160]:[11,136]
 for(let row=0;row<pad+join;row++){
   const t=(pad+join-row)/(y0+join-680)
   const bend=Math.sin(Math.PI*t)
   const l=Math.round(a+(left?30:3)*t-(left?16:5)*bend)
   const r=Math.round(b+(left?23:-27)*t+(left?2:16)*bend)
   c.drawImage(src,a,join,b-a+1,1,l,row,r-l+1,1)
 }
 return out
}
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

const cameras={all:[-306,-243,1680,1881],solo:[63,-36,866,1662],bust:[37,-28,918,877],face:[278,-19,437,411]}
function simple(ctx,t,m){
 const {xy,nx,ny,part}=m;let a=nx*4,b=ny*(nx+1)*4,x=xy[0],y=xy[1]
 ctx.save();ctx.globalAlpha=m.opacity;ctx.transform((xy[a]-x)/t.width,(xy[a+1]-y)/t.width,(xy[b]-x)/t.height,(xy[b+1]-y)/t.height,x,y)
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
   originals.legL=cleanRightLeg(originals.legL)
   // Preserve the original mesh and custom PNG coordinates in existing clients.
   for(const [id,width,height,y] of [['legL',190,774,817],['legR',178,777,814]]){
     const src=originals[id]
     if(src?.width===width && src.height===height)originals[id]=extendLeg(src,id,y)
   }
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
   let [x,y,w,h]=frame||cameras[p.view==='all'&&!p.showL&&!p.showR?'solo':p.view]||cameras.all
   if(!frame&&p.view==='all'&&(p.showL||p.showR)){x-=Math.max(p.red,0)*10;y+=Math.min(p.blue,0)*6;w+=Math.max(p.red,0)*21+Math.max(p.blue,0)*21;h+=Math.max(0,-p.blue)*8}
   let k=Math.min(canvas.width/w,canvas.height/h),X=x+(w-canvas.width/k)/2,Y=y+(h-canvas.height/k)/2
   if(this.gpu)this.gpu(this.meshes,this.textures,[X,Y,k/canvas.width,k/canvas.height],p.mesh)
   else {
     let c=this.ctx;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);c.setTransform(k,0,0,k,-X*k,-Y*k)
     for(let m of this.meshes)if(m.opacity)simple(c,this.textures[m.part.id],m)
     if(p.mesh){c.lineWidth=1/k;c.strokeStyle='#20749b80';c.beginPath()
       for(const m of this.meshes)if(m.opacity)for(let i=0;i<m.i.length;i+=3){let a=m.i[i]*4,b=m.i[i+1]*4,f=m.i[i+2]*4;c.moveTo(m.xy[a],m.xy[a+1]);c.lineTo(m.xy[b],m.xy[b+1]);c.lineTo(m.xy[f],m.xy[f+1]);c.closePath()}c.stroke()}
   }
 }
 png(){
   const c=this.canvas,prev=[c.width,c.height],camera=this.params.view==='all'?(this.params.showL||this.params.showR?[-411,-323,1964,2068]:cameras.solo):cameras[this.params.view]
   const k=this.params.view==='face'?4:this.params.view==='bust'?2:1
   try{
     c.width=Math.round(camera[2]*k);c.height=Math.round(camera[3]*k);this.render(0,camera)
     return new Promise(resolve=>c.toBlob(resolve,'image/png'))
   }finally{[c.width,c.height]=prev;this.render()}
 }
}
root.Souka=Souka
})(globalThis);

