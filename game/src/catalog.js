import {CourseConfigs} from './tux/game/course/course-configs.ts'
export const regions=['Whistler Blackcomb','Alpes suisses','Alpes françaises','Himalaya','Hokkaidō']
export const levels=['Facile','Intermédiaire','Difficile']
const tracks=[
 ['Bunny Hill',0,0],['Bumpy Ride',1,1],['Downhill Fear',3,2],['Quiet River',4,0],['Twisty Slope',2,1],
 ['This Means Something',3,2],['Frozen River',0,1],['In Search of Vodka',1,2],['Frozen Lakes',4,1],['Hippo Run',2,2],
 ["Penguins Can't Fly",3,1],['Secret Valleys',0,1],['Milos Castle',1,0],['Holy Grail',2,2],['Explore Mountains',3,1],
 ['Tux at Home',4,0],['Wild Mountains',1,2],['Chinese Wall',3,2],['Challenge One',0,2],['Path of Daggers',4,2]]
export const routes=[
 {title:'Vallée des pins', region:0,rank:0,distance:800, width:10.8, grade:.455, bend:6.8, freq:52},
 {title:'Col du glacier', region:1,rank:1,distance:1150, width:9.7, grade:.507, bend:9.6, freq:46},
 {title:'Crête du nord', region:2,rank:2,distance:1500, width:8.6, grade:.548, bend:11.5, freq:43},
 ...CourseConfigs.ALL.map((config,i)=>{
  const [title,region,rank]=tracks[i]
  return {title,region,rank,config,key:config.key,distance:config.playLength+config.startY,grade:Math.tan(config.angle*Math.PI/180)}
 })
].map((r,id)=>({...r,id,level:levels[r.rank]}))
export const massifs=regions.map((_,region)=>routes.filter(t=>t.region===region).sort((a,b)=>b.rank-a.rank||b.distance-a.distance))
export function decodePixels(elevation,terrain,items){
 const {width:nx,height:ny}=elevation
 if(terrain.width!==nx||terrain.height!==ny)throw Error('Taille de carte invalide')
 const heights=new Uint8Array(nx*ny),surfaces=new Uint8Array(nx*ny)
 for(let i=0;i<nx*ny;i++){
  const k=4*(i+nx-1-2*(i%nx)),data=elevation.data
  heights[i]=Math.round((data[k]+data[k+1]+data[k+2])/3)
  surfaces[i]=terrain.data[k]
 }
 return {heights,surfaces,nx,ny,items}
}
let cached
export async function loadRoute(route){
 if(!route.key)return null
 if(cached?.key===route.key)return cached.data
 const base='./course/'+route.key+'/'
 async function bitmap(name){
   const img=new Image();img.src=base+name+'.png';await img.decode()
   const cv=document.createElement('canvas');cv.width=img.naturalWidth;cv.height=img.naturalHeight
   const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0)
   const pixels=ctx.getImageData(0,0,cv.width,cv.height);cv.width=cv.height=1
   return pixels
 }
 const [el,te,objects]=await Promise.all([bitmap('elevation'),bitmap('terrain'),fetch(base+'items.json').then(r=>r.json())])
 const data=decodePixels(el,te,objects.items);cached={key:route.key,data}
 return data
}
