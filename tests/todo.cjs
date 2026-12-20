const {period,merge,shift}=require('../todo.js')
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const d=new Date(2027,0,3,23,59)
assert.equal(period(d,false),'d2027-01-03')
assert.equal(period(d,true),'w2026-12-28')
assert.equal(period(shift(d,1),true),'w2027-01-04')
const k='d2027-01-03/'+crypto.randomUUID()+'/'
const a={[k+'title']:{s:'2',v:'数学'},[k+'done']:{s:'1',v:'0'}}
const b={[k+'done']:{s:'3',v:'1'},['w2026-12-28/note']:{s:'4',v:'復習'}}
const c=merge(a,b)
assert.equal(c[k+'done'].v,'1')
assert.deepEqual(merge(b,a),c)
assert.deepEqual(merge(c,a),c)
assert.equal(merge(c,{[k+'deleted']:{s:'5',v:'1'}})[k+'deleted'].v,'1')
console.log('OK dates, week boundaries, independent field edits, deduplication, deletion')
const {DatabaseSync}=require('node:sqlite')
const db=new DatabaseSync(':memory:')
const ctx={storage:{sql:{exec:(s,...p)=>db.prepare(s).all(...p)},transactionSync:fn=>fn()}}
const worker=fs.readFileSync(__dirname+'/../sync/worker.mjs','utf8')
const env={Response,DurableObject:class{constructor(){this.ctx=ctx}}}
vm.runInNewContext(worker.replace(/^import .*/,'').replace('export class','class').replace('export default','this.object=new Planner();this.api='),env)
const config={TODO_KEY:'a'.repeat(30),PLANNER:{idFromName:x=>x,get:()=>({fetch:(url,init)=>env.object.fetch(new Request(url,init))})}}
const post=(records,key=config.TODO_KEY)=>env.api.fetch(new Request('https://test.invalid',{method:'POST',body:JSON.stringify({key,records})}),config)
;(async()=>{
 assert.equal((await post(a,'wrong')).status,403)
 assert.deepEqual((await (await post(a)).json()).records,a)
 assert.deepEqual((await (await post(b)).json()).records,c)
 assert.deepEqual((await (await post(a)).json()).records,c)
 assert.deepEqual((await (await post({})).json()).records,c)
 console.log('OK HTTP handler + SQLite, auth failure, two offline edits, retry, third device')
})().catch(e=>{console.error(e);process.exitCode=1})
