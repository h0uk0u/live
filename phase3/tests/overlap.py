"""Read-only alpha coverage check at skirt length 0.20. Requires Node, numpy and Pillow."""
import json
import subprocess
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
script = """
const {Rig,makeMesh,deform}=require('./web/rig.js'),r=new Rig({skirt:.2})
const meshes=require('./web/model.json').parts.filter(x=>['legL','legR','skirt'].includes(x.id)).map(makeMesh)
for(const clip of Object.keys(require('./web/live.js').clips)){
 r.play(clip)
 for(let i=0;i<45;i++){
  r.update(.1)
  console.log(JSON.stringify(meshes.map(m=>{
   deform(m,r.frame,r.p)
   return {id:m.part.id,nx:m.nx,ny:m.ny,xy:Array.from(m.xy)}
  })))
 }
}
"""
alpha = {k:np.array(Image.open(root/'web'/'Parts'/(k+'.png')).getchannel('A'))
         for k in ['legL','legR','skirt']}
for k in ['legL','legR']:
    assert np.all(alpha[k][:270].max(axis=1)>128), k

def project(mesh,x,y):
    a=alpha[mesh['id']]
    u=x*mesh['nx']/a.shape[1]
    v=y*mesh['ny']/a.shape[0]
    i,j=int(u),int(v)
    u-=i
    v-=j
    grid=np.asarray(mesh['xy']).reshape(mesh['ny']+1,mesh['nx']+1,4)[:,:,:2]
    p,q=grid[j,i:i+2]
    r,s=grid[j+1,i:i+2]
    return p*(1-u-v)+q*u+r*v if u+v<=1 else s*(u+v-1)+q*(1-v)+r*(1-u)

frames=subprocess.check_output(['node','-e',script],cwd=root,text=True).splitlines()
minimum=100
for line in frames:
    left,right,skirt=json.loads(line)
    for leg in [left,right]:
        for x in range(0,alpha[leg['id']].shape[1],3):
            if alpha[leg['id']][0,x]<128: continue
            X,Y=project(leg,x,0)
            u=X-213
            for _ in range(3):
                y=np.where(alpha['skirt'][:,int(u)]>128)[0][-1]
                sx,sy=project(skirt,u,y)
                u+=X-sx
            minimum=min(minimum,sy-Y)
assert minimum>0
print('OK shortest skirt, sampled frames',len(frames),'minimum overlap in artboard units',round(minimum,2))
