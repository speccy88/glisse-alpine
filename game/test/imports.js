import fs from 'node:fs'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {routes,decodePixels} from '../src/catalog.js'
import {makeRace,clamp} from '../src/race.js'
assert.equal(routes.length,23)
let total=0,successful=0
for(const route of routes){
 const dir='../public/course/'+route.key+'/'
 const png=f=>PNG.sync.read(fs.readFileSync(dir+f+'.png'))
 const data=route.key?decodePixels(png('elevation'),png('terrain'),JSON.parse(fs.readFileSync(dir+'items.json')).items):null
 for(const station of [false,true]){
  let crashes=0
  const r=makeRace(route.id,e=>{if(e==='bump')crashes++},data,station)
  if(data&&!station){
   assert.equal(r.fields.length,data.nx*data.ny)
   for(let j=0;j<data.ny;j++)for(let i=0;i<data.nx;i++){
    const k=j*data.nx+i
    assert.ok(Math.abs(r.fields[k].point[1]-((data.heights[k]-127)*route.config.scale/255-j/data.ny*route.config.length*route.grade))<1e-7)
   }
  }
  // Observe the skier in all three parts of each branch, independently of
  // the mid-course reward counter. Do not bypass the physics or move the player.
  // Look farther ahead on the long descents, where the glade can follow a crest.
  const previewSeconds=station&&route.distance>2000 ? .32 : .22
  const traversed=new Map(r.cuts.map(c=>[c,new Set()]))
  let peak=0,low=0,brake=false
  while(!r.ended&&r.time<670){
   const look=r.d+Math.min(7,r.speed*previewSeconds),q=r.cutAt(look)
   const target=q?q.path(look):r.center(look)
   const steer=clamp((target-r.x)*.42,-1,1)
   // Slow down before the fork so a fast approach does not launch the
   // rider over the entrance. Release the brake once below 13 m/s.
   const approaching=r.cuts.some(c=>r.d>c.a-110&&r.d<c.mid)
   brake=approaching&&r.speed>(brake?13:17)
   const cut=r.cutAt(r.d),position=r.d
   r.step(1/90,{steer,brake,held:r.time<5,jump:r.time>1&&r.time<1.02})
   assert.ok(Number.isFinite(r.x+r.d+r.y+r.air+r.speed+r.spin))
   if(cut&&r.activeCut){
    const fraction=(position-cut.a)/(cut.b-cut.a)
    traversed.get(cut).add(Math.min(2,Math.floor(fraction*3)))
   }
   peak=Math.max(peak,r.air)
   if(r.speed<7)low++
  }
  assert.ok(r.ended,route.title)
  if(station)assert.ok(r.cuts.length>0,route.title)
  else assert.equal(r.cuts.length,0,route.title)
  for(const [i,cut] of r.cuts.entries()){
   const label=route.title+' · raccourci '+(i+1)+' à '+Math.round(cut.mid)+' m'
   assert.ok(cut.used,label)
   assert.deepEqual([...traversed.get(cut)],[0,1,2],label)
  }
  assert.equal(r.shortcuts,r.cuts.length,route.title)
  total+=r.cuts.length;successful+=r.shortcuts
  console.log(route.title,station?'Station':'Classique',Math.round(r.time)+'s',r.count+'/'+r.stars.length,'chocs',crashes,'air',peak.toFixed(1),'sous-bois',r.shortcuts+'/'+r.cuts.length,'lent',Math.floor(low/90))
 }
}
assert.equal(total,86)
assert.equal(successful,total)
console.log('Raccourcis parcourus',successful,total)
