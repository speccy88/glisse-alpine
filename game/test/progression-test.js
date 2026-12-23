// From game/: node_modules/.bin/esbuild test/progression-test.js --bundle --platform=node --outfile=node_modules/.cache/progression.cjs && node node_modules/.cache/progression.cjs
// Optional --all runs every calibrated driving style rather than checking the stars threshold only.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {routes,decodePixels} from '../src/catalog.js'
import {makeRace,clamp} from '../src/race.js'
import {goals,order} from '../src/targets.js'

const intervals={neutral:30,keyboard:12,thumb:13,slow:14,center:9,expert:4,glade:4,casual:17,gladekeys:10,gladethumb:11,keybrake:10,thumbbrake:13,speed16:13,speed19:13}
function simulate(driver,id,data,station){
 const r=makeRace(id,()=>{},data,station)
 let tick=0,brake=false,steer=0
 while(!r.ended&&r.time<670){
  if(tick++%intervals[driver]===0){
   // Each pilot holds its decision between updates. Most make 6 to 9 choices per second.
   const depth=clamp(r.speed*.32,3,10),preview=r.d+depth
   const center=r.center(preview),cut=r.cutAt(preview)
   let target=center
   if(driver.startsWith('glade')){
    if(cut)target=cut.path(preview)
    brake=r.cuts.some(c=>r.d>c.a-110&&r.d<c.mid)&&r.speed>(brake?13:17)
   }else if(driver!=='center'){
    let choice=Infinity
    for(const star of r.stars){
     const [sx,,sz]=star.position,ahead=-sz-r.start-r.d
     if(ahead<depth*.35||star.isCollected)continue
     if(ahead>depth+16)break
     const cost=Math.abs(ahead-depth)+1.4*Math.abs(sx-r.x)+.38*Math.abs(sx-center)
     if(cost<choice){choice=cost;target=sx}
    }
   }
   const error=target-r.x,noise=Math.sin(1.7*r.time+id)*.45+Math.sin(.79*r.time+id*.4)*.55
   if(driver==='neutral'||driver.startsWith('speed'))steer=0
   else if(['keyboard','keybrake','gladekeys'].includes(driver))steer=Math.abs(error)<1?0:Math.sign(error)
   else if(driver==='casual')steer=clamp((error+noise*2)*.26,-1,1)
   else steer=clamp((error+(['thumb','slow','gladethumb','thumbbrake'].includes(driver)?noise*.9:0))*(driver==='center'?.32:.39),-1,1)
   if(['keybrake','thumbbrake'].includes(driver))brake=r.speed>(brake?15:19)
   if(driver==='slow')brake=r.speed>(brake?16:22)
   if(driver.startsWith('speed'))brake=r.speed>Number(driver.slice(5))
  }
  r.step(1/90,{steer,brake})
 }
 assert.ok(r.ended,r.route.title)
 return {driver,stars:r.count,seconds:r.time}
}

const all=process.argv.includes('--all')
const totals={races:0,pass:0,stars:0,time:0}
assert.equal(order.length,routes.length)
assert.equal(new Set(order).size,routes.length)
for(const [step,id] of order.entries()){
 const route=routes[id],dir='../public/course/'+route.key+'/'
 const png=f=>PNG.sync.read(fs.readFileSync(dir+f+'.png'))
 const data=route.key?decodePixels(png('elevation'),png('terrain'),JSON.parse(fs.readFileSync(dir+'items.json')).items):null
 for(const station of [false,true]){
  const i=Number(station),label=route.title+' '+(station?'Station':'Classique')
  const pass=goals[id][i],stars=goals[id][i+2],seconds=goals[id][i+4]
  const drivers=all?Object.keys(intervals):['neutral',id===7?'speed16':'keybrake',id===7?'speed16':id===22&&station?'gladethumb':'thumbbrake']
  const sims=[...new Set(drivers)].map(d=>simulate(d,id,data,station))
  assert.ok(pass>0&&pass<stars,label)
  if(step>=3)assert.ok(sims[0].stars<pass,label+' en roue libre')
  for(const type of [['thumb','thumbbrake','gladethumb'],['keyboard','keybrake','gladekeys']]){
   const runs=sims.filter(s=>type.includes(s.driver)||s.driver.startsWith('speed'))
   assert.ok(runs.some(s=>s.stars>=(all?stars:pass)),label+' '+type[0])
  }
  if(all)assert.ok(sims.some(s=>s.seconds<=seconds),label+' chrono')
  totals.races+=sims.length
  totals.pass+=sims.filter(s=>s.stars>=pass).length
  totals.stars+=sims.filter(s=>s.stars>=stars).length
  totals.time+=sims.filter(s=>s.seconds<=seconds).length
 }
}
console.log(totals)
