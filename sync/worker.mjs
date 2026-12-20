import {DurableObject} from 'cloudflare:workers'
export class Planner extends DurableObject {
 async fetch(request){
  const {records}=await request.json()
  if(!records||typeof records!=='object')return new Response(null,{status:400})
  const sql=this.ctx.storage.sql
  sql.exec('CREATE TABLE IF NOT EXISTS todo (k TEXT PRIMARY KEY,s TEXT,v TEXT)')
  this.ctx.storage.transactionSync(()=>{
   for(const [k,x] of Object.entries(records)){
    if(typeof x?.s!=='string'||typeof x.v!=='string'||k.length>100||x.v.length>1200)continue
    sql.exec('INSERT INTO todo VALUES (?,?,?) ON CONFLICT(k) DO UPDATE SET s=excluded.s,v=excluded.v WHERE excluded.s>todo.s',k,x.s,x.v)
   }
  })
  return Response.json({records:Object.fromEntries([...sql.exec('SELECT * FROM todo')].map(({k,s,v})=>[k,{s,v}]))})
 }
}
export default {
 async fetch(req,env){
  const headers={'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','Content-Type':'application/json'}
  if(req.method!=='POST')return new Response(null,{status:405,headers})
  try{
   const data=await req.json()
   if(!env.TODO_KEY||env.TODO_KEY.length<24||data.key!==env.TODO_KEY)return new Response(null,{status:403,headers})
   const obj=env.PLANNER.get(env.PLANNER.idFromName('personal'))
   const r=await obj.fetch('https://internal/',{method:'POST',body:JSON.stringify({records:data.records})})
   return new Response(r.body,{status:r.status,headers})
  }catch{return new Response(null,{status:400,headers})}
 }
}
