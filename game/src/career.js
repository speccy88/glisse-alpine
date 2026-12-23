import {routes} from './catalog.js'
import {order,goals} from './targets.js'

export {order}
export const animals=['Panda roux','Renard','Ours','Loup','Lièvre','Castor','Harfang','Chat']
export const keyFor=(id,station)=>station?'station-'+id:String(id)
export const stageNumber=id=>order.indexOf(id)+1
export const journey=order.map(id=>routes[id])
export const target=(id,station)=>goals[id][station?1:0]
export const getRecord=(p,id,station=p.station)=>p.records[keyFor(id,station)]
export const passes=(p,id)=>[true,false].some(s=>getRecord(p,id,s)?.passed)
export function completed(p){
 let n=0
 while(n<order.length&&passes(p,order[n]))n++
 return n
}
export const available=(p,id)=>stageNumber(id)>0&&stageNumber(id)<=completed(p)+1
export const currentStage=p=>order[Math.min(completed(p),order.length-1)]
export const sectionOpen=(p,group)=>group.every(r=>available(p,r.id))
export const masks=(p,id,prop)=>(getRecord(p,id,true)?.[prop]||0)|(getRecord(p,id,false)?.[prop]||0)
export const bits=n=>(n&1)+((n>>1)&1)+((n>>2)&1)
export const unlocked=(p,id)=>passes(p,id)
export function summary(p){
 let stars=0,objects=0,challenges=0
 for(const id of order){
  stars+=Math.max(getRecord(p,id,true)?.count||0,getRecord(p,id,false)?.count||0)
  objects+=bits(masks(p,id,'found'))
  challenges+=bits(masks(p,id,'badges'))
 }
 return {stars,objects,challenges,completed:completed(p)}
}
export function missions(id,station){
 const starGoal=goals[id][station?3:2],timeGoal=goals[id][station?5:4]
 const tricks=[
  ['Réussir un 360°',r=>r.spins>0],
  ['Réussir un salto',r=>r.flips>0],
  ['Réussir deux figures',r=>r.spins+r.flips>=2],
  ['Enchaîner deux figures en 4 s',r=>r.maxCombo>=2],
  ['Réussir un 360° et un salto',r=>r.spins>0&&r.flips>0],
 ]
 const [title,check]=tricks[(stageNumber(id)-1)%tricks.length]
 return [
  {icon:'Star',title:'Ramasser '+starGoal+' étoiles',test:r=>r.count>=starGoal},
  {icon:'Timer',title:'Finir en '+timeGoal+' s ou moins',test:r=>r.time<=timeGoal},
  {icon:'RotateCcw',title,test:check}
 ]
}
export function best(a={},b={}){
 return {time:Math.min(a.time??Infinity,b.time??Infinity),count:Math.max(a.count||0,b.count||0),style:Math.max(a.style||0,b.style||0),
 found:(a.found||0)|(b.found||0),badges:(a.badges||0)|(b.badges||0),passed:!!(a.passed||b.passed)}
}
export function finishStage(p,r){
 const id=r.index,station=r.station
 if(!r.ended||!available(p,id))throw new Error('Piste non terminée ou verrouillée')
 const goal=target(id,station),before=completed(p),oldBadges=masks(p,id,'badges'),oldFound=masks(p,id,'found')
 const badges=missions(id,station).reduce((n,m,i)=>n|(m.test(r)?1<<i:0),0)
 const old=getRecord(p,id,station),record=best(old,{time:r.time,style:r.style,count:r.count,badges,found:r.found,passed:r.count>=goal})
 p.records[keyFor(id,station)]=record
 const after=completed(p)
 return {goal,old,record,earned:badges&~oldBadges,discoveries:r.found&~oldFound,after,gained:after>before,passed:passes(p,id),badges}
}
export function localRows(players,id,station,sort){
 return players.map(p=>({id:p.id,avatar:p.avatar,alias:p.name,record:getRecord(p,id,station)})).filter(e=>e.record)
 .map(({record,...p})=>({...p,...record})).sort((a,b)=>sort==='time'?a.time-b.time:b[sort]-a[sort]||a.time-b.time)
}
export function createProfiles(storage){
 let durable=true
 const key='glisse-alpine-3'
 function read(k=key){
  try{return JSON.parse(storage.getItem(k))||{}}catch{durable=false;return {}}
 }
 function fresh(name,avatar){
  return {id:crypto.randomUUID(),name,avatar,index:order[0],station:true,sound:true,music:true,volume:40,raceSong:'auto',lobbySong:'menu',suit:0,beforeMute:null,left:false,sensitivity:100,records:{},alias:''}
 }
 let saved=read(),players=saved.players||[]
 if(!players.length){
  const old=read('glisse-2'),first=fresh('Joueur 1',0)
  for(const k of ['sound','station','left','sensitivity','records'])if(old[k]!==undefined)first[k]=old[k]
  if(first.sound===false)first.music=false
  // Grandfather a consecutive run of qualifying results, but never skip a missing stage.
  for(const id of order){
    for(const s of [true,false]){
      const b=getRecord(first,id,s)
      if(b&&b.count>=target(id,s))b.passed=true
    }
    if(!passes(first,id))break
  }
  first.index=currentStage(first)
  players.push(first)
 }
 const current={...(players.find(p=>p.id===saved.active)||players[0])}
 if(!available(current,current.index))current.index=currentStage(current)
 function sync(){
   const disk=read().players||[]
   for(const q of disk){
     if(q.id===current.id)for(const [k,v] of Object.entries(q.records))current.records[k]=best(current.records[k],v)
     else if(!players.some(p=>p.id===q.id))players.push(q)
     else players[players.findIndex(p=>p.id===q.id)]=q
   }
   players[players.findIndex(p=>p.id===current.id)]={...current}
 }
 function save(){
   sync()
   try{storage.setItem(key,JSON.stringify({players,active:current.id}));durable=true}catch{durable=false}
 }
 function select(id){
   const p=players.find(p=>p.id===id)
   if(!p)return
   Object.assign(current,p)
   if(!available(current,current.index))current.index=currentStage(current)
   save()
 }
 function add(name,avatar){
   const p=fresh(name,avatar)
   players.push(p);select(p.id)
 }
 save()
 return {current,players,select,add,save,sync,key,get durable(){return durable}}
}
