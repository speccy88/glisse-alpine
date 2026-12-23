import {makeRace,clamp} from '../src/race.js'
import assert from 'node:assert/strict'
for(let i=0;i<3;i++){
 for(const mode of ['neutral','steer','follow','jump','braking']){
  let events={},r=makeRace(i,ev=>events[ev]=(events[ev]||0)+1)
  let maxV=0,air=0,peak=0, firstTurn
  for(let j=0;j<15000&&!r.ended;j++){
    const star=r.stars.find(st=>-st.position[2]-r.start>r.d+5)
    let steer=mode==='steer'?(j<80?1:Math.sin(j/90)):mode==='follow'&&star?clamp((star.position[0]-r.x)*.42,-1,1):0
    r.step(1/90,{steer,jump:mode==='jump'&&j%220===0,brake:mode==='braking'&&j%600<105})
    if(j===79)firstTurn=r.x-r.center(r.d)
    maxV=Math.max(maxV,r.speed);air=Math.max(air,r.air);peak=Math.max(peak,Math.abs(r.x-r.center(r.d)))
    assert.ok(r.air<9&&Number.isFinite(r.x)&&Number.isFinite(r.d)&&Number.isFinite(r.speed))
  }
  console.log(i,mode,Math.round(r.time)+'s',r.count+'/'+r.stars.length,'max',maxV.toFixed(1),'air',air.toFixed(1),'offset',peak.toFixed(1),events)
  assert.ok(r.ended)
  if(mode==='jump')assert.ok(air>1)
  if(mode==='steer')assert.ok(firstTurn>2)
  if(mode==='follow')assert.ok(r.count>r.stars.length*.55)
 }
}
