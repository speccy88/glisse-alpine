import {makeRace,routes} from '../src/race.js'
import {decodePixels} from '../src/catalog.js'
import {PNG} from 'pngjs'
import fs from 'node:fs'
const hints=[]
const data=routes.map(route=>{
 const dir='../public/course/'+route.key+'/'
 const png=f=>PNG.sync.read(fs.readFileSync(dir+f+'.png'))
 const raw=route.key?decodePixels(png('elevation'),png('terrain'),JSON.parse(fs.readFileSync(dir+'items.json')).items):null
 const count=station=>{
   const race=makeRace(route.id,()=>{},raw,station)
   ;(hints[route.id]??=[])[Number(station)]=race.relics.map(q=>q.hint)
   return race.stars.length
 }
 return {distance:route.distance,station:count(true),classic:count(false)}
})
fs.writeFileSync('../app/api/ranking/tracks.json',JSON.stringify(data,null,2)+'\n')

fs.writeFileSync('src/hints.json',JSON.stringify(hints,null,2)+'\n')
