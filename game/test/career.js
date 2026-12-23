// Run with esbuild test/career.js --bundle --platform=node --outfile=node_modules/.cache/career.cjs
import assert from 'node:assert/strict'
import {
  createProfiles, order, journey, available, completed, currentStage, stageNumber,
  sectionOpen, target, missions, keyFor, getRecord, finishStage, summary, localRows
} from '../src/career.js'
import {goals} from '../src/targets.js'

function storage(initial={}) {
  const data=new Map(Object.entries(initial).map(([k,v])=>[k,JSON.stringify(v)]))
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v))}
}
const [first,second,third]=order
const run=(index,station,changes={})=>({
  index,station,ended:true,time:260,count:target(index,station),found:0,style:0,
  flips:0,spins:0,maxCombo:0,...changes
})
assert.equal(order.length,23)
assert.equal(new Set(order).size,23)
assert.equal(journey[0].title,'Bunny Hill')
assert.deepEqual(journey.map(r=>r.id),order)

// Import existing records once. A missing stage interrupts automatic qualification.
{
  const previous={station:false,sound:false,left:true,sensitivity:125,index:third,records:{
    [keyFor(first,false)]:{count:target(first,false),time:32,style:500},
    [keyFor(third,true)]:{count:target(third,true)+1,time:60,style:600}
  }}
  const disk=storage({'glisse-2':previous})
  const store=createProfiles(disk),p=store.current
  assert.equal(completed(p),1)
  assert.equal(p.index,second)
  assert.equal(available(p,third),false)
  assert.equal(getRecord(p,third,true).style,600)
  assert.equal(getRecord(p,first,false).passed,true)
  assert.deepEqual([p.station,p.sound,p.music,p.left,p.sensitivity],[false,false,false,true,125])
  assert.deepEqual(JSON.parse(disk.getItem('glisse-2')),previous)
  p.name='Pat';store.save()
  const again=createProfiles(disk)
  assert.equal(again.players.length,1)
  assert.equal(again.current.id,p.id)
  assert.equal(again.current.name,'Pat')
}

// Each mode must independently allow a full career, one race at a time.
for(const station of [false,true]){
  const disk=storage(),store=createProfiles(disk),p=store.current
  assert.equal(currentStage(p),first)
  assert.equal(sectionOpen(p,journey),false)
  assert.throws(()=>finishStage(p,run(first,station,{ended:false})),/non terminée/)
  assert.throws(()=>finishStage(p,run(first,station,{index:-1})),/verrouillée/)
  for(const [i,id] of order.entries()){
    const next=order[i+1],limit=goals[id][+station]
    assert.equal(target(id,station),limit)
    assert.equal(stageNumber(id),i+1)
    assert.equal(currentStage(p),id)
    assert.equal(completed(p),i)
    assert.ok(available(p,id))
    if(next!==undefined){
      assert.equal(available(p,next),false)
      assert.throws(()=>finishStage(p,run(next,station)),/verrouillée/)
      assert.equal(getRecord(p,next,station),undefined)
    }
    const short=finishStage(p,run(id,station,{count:limit-1}))
    assert.equal(short.gained,false)
    assert.equal(short.passed,false)
    assert.equal(completed(p),i)
    const exact=finishStage(p,run(id,station))
    assert.equal(exact.gained,true)
    assert.equal(exact.after,i+1)
    assert.equal(exact.passed,true)
    assert.equal(currentStage(p),next??id)
    const retry=finishStage(p,run(id,station,{count:0}))
    assert.equal(retry.gained,false)
    assert.equal(retry.passed,true)
    assert.equal(getRecord(p,id,station).count,limit)
    assert.equal(completed(p),i+1)
    const [collect,timed,trick]=missions(id,station)
    const stars=goals[id][2+Number(station)],seconds=goals[id][4+Number(station)]
    assert.ok(stars>limit)
    assert.equal(collect.test({count:stars-1}),false)
    assert.equal(collect.test({count:stars}),true)
    assert.equal(timed.test({time:seconds+.01}),false)
    assert.equal(timed.test({time:seconds}),true)
    assert.equal(trick.test(run(id,station)),false)
    assert.ok(trick.test(run(id,station,{spins:1,flips:1,maxCombo:2})))
  }
  assert.equal(sectionOpen(p,journey),true)
  store.save()
  assert.equal(completed(createProfiles(disk).current),23)
}

// A personal best can combine different runs. Discoveries and badges are unique
// per course, also when the other terrain mode is played.
{
  const disk=storage(),store=createProfiles(disk),p=store.current,a=p.id
  p.name='Skieur A';p.left=true;p.sensitivity=140
  const one=finishStage(p,run(first,true,{found:3,count:28,style:360,spins:1,time:26}))
  assert.deepEqual([one.earned,one.discoveries],[5,3])
  const two=finishStage(p,run(first,true,{found:1,count:14,time:21}))
  assert.deepEqual([two.earned,two.discoveries],[2,0])
  const three=finishStage(p,run(first,false,{found:6,count:21,time:19,spins:1}))
  assert.deepEqual([three.earned,three.discoveries],[0,4])
  assert.deepEqual(summary(p),{stars:28,objects:3,challenges:3,completed:1})
  assert.deepEqual(getRecord(p,first,true),{time:21,count:28,style:360,found:3,badges:7,passed:true})
  p.index=second;store.save()
  store.add('Skieur B',2)
  const b=store.current.id
  assert.notEqual(a,b)
  assert.equal(store.players.length,2)
  assert.equal(store.current.left,false)
  assert.equal(store.current.index,first)
  assert.deepEqual(summary(store.current),{stars:0,objects:0,challenges:0,completed:0})
  assert.equal(localRows(store.players,first,true,'time').length,1)
  finishStage(store.current,run(first,true,{time:18,style:600,count:16,found:4}))
  store.save()
  const again=createProfiles(disk)
  assert.equal(again.current.id,b)
  assert.equal(again.current.avatar,2)
  assert.equal(summary(again.current).objects,1)
  again.select(a)
  assert.equal(again.current.index,second)
  assert.equal(again.current.sensitivity,140)
  assert.equal(summary(again.current).objects,3)
  again.select('nonexistent')
  assert.equal(again.current.id,a)
  assert.equal(createProfiles(disk).current.id,a)
  const ranking=(sort,station=true)=>localRows(again.players,first,station,sort).map(r=>r.id)
  assert.deepEqual(ranking('time'),[b,a])
  assert.deepEqual(ranking('count'),[a,b])
  assert.deepEqual(ranking('style'),[b,a])
  assert.deepEqual(ranking('time',false),[a])
  assert.deepEqual(localRows(again.players,second,true,'count'),[])
  again.select(b)
  finishStage(again.current,run(first,true,{time:31,count:28}))
  again.save()
  assert.deepEqual(ranking('count'),[b,a]) // Equal star records, fastest time first.
}

// Two tabs can each contribute a record to the same profile.
{
  const disk=storage(),tab1=createProfiles(disk),tab2=createProfiles(disk)
  finishStage(tab1.current,run(first,true,{time:17,count:16,found:1}));tab1.save()
  finishStage(tab2.current,run(first,true,{time:32,count:27,found:4}));tab2.save()
  const r=getRecord(createProfiles(disk).current,first,true)
  assert.deepEqual([r.time,r.count,r.found],[17,27,5])
}
console.log('Carrière validée sur 23 pistes et 2 modes, avec migration, profils, objectifs, collections et classements locaux.')
