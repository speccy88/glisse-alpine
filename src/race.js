// The TuxRacer.js model advances the rider on a metre-scale triangulated field.
// Rendering reads the same positions, triangles, material boundaries and collected flags.
import {GameContext as G} from './tux/game/game-context.ts'
import {GameState} from './tux/game/game-state.ts'
import {Player} from './tux/game/player.ts'
import {Course} from './tux/game/course/course.ts'
import {Control} from './tux/game/control.ts'
import {Items} from './tux/game/items/items.ts'
import {Item} from './tux/game/items/item.ts'
export const routes = [
 {title:'Vallée des pins', level:'Facile', distance:800, width:10.8, grade:.455, bend:6.8, freq:52},
 {title:'Col du glacier', level:'Intermédiaire', distance:1150, width:9.7, grade:.507, bend:9.6, freq:46},
 {title:'Crête du nord', level:'Difficile', distance:1500, width:8.6, grade:.548, bend:11.5, freq:43}
]
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const {sin,cos,abs,hypot}=Math
export const rand=n=>{let x=Math.sin(n*313.315+17)*9140.217;return x-Math.floor(x)}
const starType={isCollectable:true,hasCollision:false,collisionDiameter:1},rockType={hasCollision:true,isCollectable:false,collisionDiameter:1}
const snow={friction:.198,depth:.065,hasTrackmarks:true,name:'snow'}
const powder={friction:.43,depth:.11,hasTrackmarks:true,name:'powder'}
const ice={friction:.071,depth:.02,hasTrackmarks:false,name:'ice'}
export function makeRace(index,sound=()=>{}){
 const route=routes[index], {grade,width,distance,bend,freq}=route
 const length=distance+200, start=20, mid=48, nx=65, ny=1+length/2, fields=[]
 const center=d=>mid+bend*(.76*sin(d/freq)+.34*sin(d/(freq*.56)))*clamp(d/115,0,1)
 const half=d=>width+1.22*sin(d/43)+.61*sin(d/19)
 const rise=d=>1.34*sin(d/32)+.41*sin(d/16)+.26*cos(d/9.3)
 function surface(x,d){
   const dx=x-center(d), rim=Math.max(0,abs(dx)-half(d)+1.65)
   return -(d+start)*grade+rise(d)+.09*sin(x*.59+d*.15)+.14*cos(x*.29-d*.09)+
      rim*rim/(19+rim*2.1)*(1+.33*sin(d/10+x*.23)) + Math.max(0,rim-4)*.21*(1+sin(d/14-x*.25))
 }
 const material=(x,d)=>{
  const dx=x-center(d)
  if(abs(dx)>half(d)-.1)return powder
  if(d>80&&sin(d/(15+index*2)+index)>[.85,.44,.67][index]&&abs(dx-sin(d/35)*3.5)<[2.8,4,3.6][index])return ice
  return snow
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const x=i*1.5,d=j*2-start,h=surface(x,d),a=surface(x-.5,d)-surface(x+.5,d),b=surface(x,d+.5)-surface(x,d-.5),r=hypot(a,b,1)
  fields.push({point:[x,h,-d-start],normal:[a/r,1/r,b/r],terrain:material(x,d)})
 }
 const config={width:96,playWidth:92,length,startX:mid,startY:-start,finishBrake:9}
 Object.assign(G,{courseConfig:config,state:GameState.RACING,course:new Course(nx,ny,fields),control:new Control(),player:new Player()})
 const course=G.course, control=G.control, p=G.player
 const height=(x,d)=>course.findYPosition(x,-d-start)
 const stars=[], rocks=[],boosts=[]
 const target=d=>center(d)+Math.min(1,Math.max(0,(d-50)/65))*(sin(d/(23-index*3))*(3.2+index*.4)+sin(d/37)*1.25)
 for(let d=15;d<distance-9;d+=11){
   if((d-15)/11%6===5)continue
   const x=target(d)
   stars.push(new Item(starType,[x,height(x,d),-d-start],3.7,3.5))
 }
 for(let i=0,d=106;d<distance-32;i++,d+=65-index*11+Math.round(rand(i+91)*20)){
   let side=i%2===0?1:-1,dx=side*(2.5+3*rand(1+i))
   if(abs(center(d)+dx-target(d))<3)dx=-dx
   const add=offset=>{const x=center(d)+offset;rocks.push(new Item(rockType,[x,height(x,d),-d-start],1.08,2.55))}
   add(dx)
   if(index===2&&i%3===1)add(Math.sign(dx)*(abs(dx)>4?abs(dx)-2.7:abs(dx)+2.7))
 }
 for(let d=69;d<distance-55;d+=133-index*10){
   let x=target(d)
   if(!rocks.some(r=>abs(-r.position[2]-start-d)<14&&abs(r.position[0]-x)<3.4))boosts.push({x,d,used:false})
 }
 G.items=new Items(new Map([[starType,stars],[rockType,rocks]]))
 const state={index,route,distance,start,nx,ny,fields,course,control,p,height,center,half,material,stars,rocks,boosts,
 d:0,x:mid,y:height(mid,0),air:0,time:0,count:0,speed:0,steer:0,brake:0,bump:0,boost:0,flash:0,ended:false,step}
 const items=G.items
 G.soundPlayer={playSound:event=>{
    if(event==='bump'){state.bump=.42;state.boost=0}
    if(event==='coin')state.flash=.32
    sound(event)
 }}
 p.init()
 p.velocity=[0,-grade*8,-8];p.refreshForce()
 let jumpQueue=0,jumpCooldown=0,wasFlying=false
 function step(dt,input={}){
  if(state.ended)return
  const {d,x}=state, v=p.velocity,brake=!!input.brake
  const zspeed=-v[2], dir=clamp(input.steer||0,-1,1)
  state.steer+=(dir-state.steer)*(1-Math.exp(-dt*13))
  state.brake+=(+brake-state.brake)*(1-Math.exp(-dt*10))
  control.update({keyboardS:brake,keyboardW:!brake&&zspeed<9},{stickAngle:Math.asin(state.steer),isPointingBackward:brake,isPointingForward:!brake&&zspeed<9})
  // Snowboard edging: lateral grip supplements the original roll and friction forces.
  const offset=x-center(d), tangent=(center(d+1)-center(d-1))*.5
  const aim=tangent*zspeed+state.steer*(5.8+.246*Math.max(0,zspeed))*(brake?1.15:1)
  const grip=state.air>.09?.85:course.findTerrain(x,-d-start)===ice?2.6:5.5
  v[0]+=(aim-v[0])*(1-Math.exp(-grip*dt))
  if(Math.abs(offset)>half(d)-1.6)v[0]-=Math.sign(offset)*(Math.abs(offset)-half(d)+1.6)*dt*12
  if(input.jump)jumpQueue=.18
  jumpCooldown-=dt
  if(jumpQueue>0&&jumpCooldown<=0&&state.air<.06){
    v[1]+=6.62; p.position[1]=state.y+.05
    jumpQueue=0;jumpCooldown=.66;sound('jump')
  }
  jumpQueue-=dt
  for(const key of ['boost','bump','flash'])state[key]=Math.max(0,state[key]-dt)
  for(const pad of boosts)if(!pad.used&&Math.abs(pad.d-d)<2.2&&Math.abs(pad.x-x)<2&&state.air<.5){
    pad.used=true;state.boost=1.2;sound('boost')
    const delta=Math.min(7.8,34+index*2-zspeed)
    if(delta>0){v[2]-=delta;v[1]-=delta*grade}
  }
  if(v[2]>-3.4)v[2]=-3.4
  if(v[2]<-38)v[2]=-38
  p.refreshForce()
  p.update(dt)
  const nd=-p.position[2]-start
  const bound=half(nd)+.18, noff=p.position[0]-center(nd)
  if(abs(noff)>bound){
   p.position[0]=center(nd)+Math.sign(noff)*bound
   if(noff*p.velocity[0]>0)p.velocity[0]*=-.21
  }
  if(p.velocity[2]>-3.4)p.velocity[2]=-3.4
  state.x=p.position[0];state.d=nd;state.y=height(state.x,nd);state.speed= Math.hypot(p.velocity[0],p.velocity[2],p.velocity[2]*grade)
  state.air=Math.max(0,p.position[1]-state.y)
  if(state.air>.4)wasFlying=true
  if(state.air<.04&&wasFlying){wasFlying=false;sound('land')}
  state.time+=dt
  state.count+=items.handleItemCollection()
  if(nd>=distance){state.ended=true;G.state=GameState.BREAKING;p.saveFinishSpeed()}
 }
 return state
}
