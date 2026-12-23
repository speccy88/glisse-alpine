// Run with Node 24 from the project root: node test-ranking.mjs path/to/ranking.js drizzle/0000_....sql
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {ranking}=await import(pathToFileURL(resolve(process.argv[2])))
const storage=new DatabaseSync(':memory:')
storage.exec("PRAGMA foreign_keys=ON;")
storage.exec(readFileSync(process.argv[3],'utf8'))
const db={
  prepare(query) {
    const statement=storage.prepare(query)
    return {bind(...args){
      return {
        first(){return statement.get(...args)??null},
        run(){return statement.run(...args)},
        all(){return {results:statement.all(...args)}}
      }
    }}
  },
  batch(statements) {
    storage.exec('BEGIN')
    try{
      const results=statements.map(stmt=>stmt.all())
      storage.exec('COMMIT')
      return results
    }catch(e){
      storage.exec('ROLLBACK')
      throw e
    }
  }
}
const users=['signed-in-1','signed-in-2'], profile=crypto.randomUUID(), url='https://example.invalid/api/ranking'
const tracks=[{distance:470,station:25,classic:15},{distance:1900,station:200,classic:76}]
let now=1700000000000
Date.now=()=>now
async function send(request,user=0,expected=200){
 const r=await ranking(request,db,users[user]??null,tracks)
 const data=await r.json()
 assert.equal(r.status,expected,JSON.stringify(data))
 assert.match(r.headers.get('cache-control'),/no-store/)
 return data
}
function post(user,action,extra={},status=200,origin='https://example.invalid'){
 const req=new Request(url,{method:'POST',body:JSON.stringify({action,profile,...extra}),headers:{'Content-Type':'application/json; charset=UTF-8',Origin:origin}})
 return send(req,user,status)
}
function get(user,sort='time',mode='station',track=0,expected=200){
 return send(new Request(url+'?'+new URLSearchParams({profile,sort,track,mode})),user,expected)
}
assert.deepEqual(await get(-1),{signedIn:false,rows:[],alias:null})
assert.equal((await post(-1,'join',{avatar:2},401)).error,'sign_in')
await post(0,'join',{avatar:2},403,'https://another.invalid')
await post(0,'join',{avatar:8},400)
await post(0,'join',{avatar:-1},400)
await post(0,'begin',{mode:'station',track:0},409)
await get(0,'constructor','station',0,400)
await get(0,'time','classic',9,400)
const a=(await post(0,'join',{avatar:2})).alias
const b=(await post(1,'join',{avatar:3})).alias
assert.notEqual(a,b)
assert.equal((await post(0,'join',{avatar:2})).alias,a)
assert.equal((await get(0)).alias,a)
assert.equal((await get(1)).alias,b)
const begin=async(user,mode='station',track=0)=>(await post(user,'begin',{mode,track})).ticket
const old=await begin(0), ticket=await begin(0)
const first={ticket,time:31.5,count:16,style:850}
await post(0,'finish',{...first,ticket:old},409)
await post(0,'finish',first,422) // implausible wall time
now+=33000
await post(1,'finish',first,409)
await post(0,'finish',{...first,count:26},422)
await post(0,'finish',{...first,count:1.5},422)
await post(0,'finish',{...first,style:150},422)
await post(0,'finish',{...first,time:1},422)
const race=await Promise.all([postUnchecked(),postUnchecked()])
async function postUnchecked(){
 const req=new Request(url,{method:'POST',body:JSON.stringify({action:'finish',profile,...first}),headers:{'Content-Type':'application/json',Origin:'https://example.invalid'}})
 return (await ranking(req,db,users[0],tracks)).status
}
assert.deepEqual(race.sort(),[200,409])
await post(0,'finish',first,409)
const ticket2=await begin(0)
now+=34000
assert.deepEqual((await post(0,'finish',{time:34,count:24,style:360,ticket:ticket2})).record,{time:31.5,count:24,style:850})
const ticket3=await begin(1)
now+=35000
await post(1,'finish',{time:24,count:20,style:1560,ticket:ticket3})
const publicRows=(await get(-1)).rows
assert.deepEqual(publicRows,[{alias:b,avatar:3,time:24,count:20,style:1560,mine:false},{alias:a,avatar:2,time:31.5,count:24,style:850,mine:false}])
assert.equal((await get(0,'count')).rows[0].mine,true)
assert.equal((await get(1,'style')).rows[0].mine,true)
assert.equal((await get(1,'time','classic')).rows.length,0)
assert.equal((await get(0,'time','station',1)).rows.length,0)
const classic=await begin(1,'classic')
now+=31000
await post(1,'finish',{time:28,count:15,style:250,ticket:classic},422)
await post(1,'finish',{time:28,count:15,style:600,ticket:classic})
const stale=await begin(1)
now+=3*3600000
await post(1,'finish',{...first,ticket:stale},422)
for(let i=0;i<11;i++)await post(0,'join',{profile:crypto.randomUUID(),avatar:1})
await post(0,'join',{profile:crypto.randomUUID(),avatar:1},409)
assert.equal((await post(0,'join',{avatar:2})).alias,a)
await post(1,'leave')
assert.deepEqual((await get(-1)).rows,[publicRows[1]])
assert.equal((await get(1,'time','classic')).rows.length,0)
assert.equal(storage.prepare('SELECT count(*) AS n FROM rank_records').get().n,1)
assert.equal((await get(1)).alias,null)
await post(0,'leave')
assert.equal(storage.prepare('SELECT count(*) AS n FROM rank_records').get().n,0)
console.log('Classement validé sur SQLite : identité, autorisation, 2 comptes, trois tris, retrait, expiration, limite, scores et concurrence.')
for(let n=0;n<35;n++){
 const user=users.push('athlete-'+n)-1
 await post(user,'join',{avatar:n%8})
 const ticket=await begin(user)
 now+=90000
 await post(user,'finish',{ticket,time:21+n,count:n%25,style:0})
}
const top30=(await get(-1)).rows
assert.equal(top30.length,30)
assert.deepEqual(top30.map(r=>r.time),Array.from({length:30},(_,i)=>21+i))
assert.ok(top30.every(r=>r.mine===false))
assert.equal((await get(-1,'count')).rows[0].count,24)
console.log('Classement validé avec 35 comptes fictifs et limite à 30 lignes.')
