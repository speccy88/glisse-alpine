import {placeRelics} from './relics.js'
// The TuxRacer.js model advances the rider on a metre-scale triangulated field.
// Rendering reads the same positions, triangles, material boundaries and collected flags.
import {GameContext as G} from './tux/game/game-context.ts'
import {GameState} from './tux/game/game-state.ts'
import {Player} from './tux/game/player.ts'
import {Course} from './tux/game/course/course.ts'
import {Control} from './tux/game/control.ts'
import {Items} from './tux/game/items/items.ts'
import {Item} from './tux/game/items/item.ts'
import {routes} from './catalog.js'
import {terrainFor,ice} from './terrain.js'
export {routes}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const {sin,cos,abs,hypot}=Math
export const rand=n=>{let x=Math.sin(n*313.315+17)*9140.217;return x-Math.floor(x)}
const starType={isCollectable:true,hasCollision:false,collisionDiameter:1},rockType={hasCollision:true,isCollectable:false,collisionDiameter:1}
export function makeRace(index,sound=()=>{},data=null,station=true){
 const route=routes[index],{distance,grade,rank}=route
 if(route.key&&!data)throw Error('Carte manquante')
 const layout=terrainFor(route,data,station)
 const {center,half,start,config,fields,nx,ny,objects,bounds,cuts,cutAt,grove}=layout
 const mid=config.startX
 Object.assign(G,{courseConfig:config,state:GameState.RACING,course:new Course(nx,ny,fields),control:new Control(),player:new Player()})
 const course=G.course, control=G.control, p=G.player
 const height=(x,d)=>{
  const cd=clamp(d,-start,config.length-start),cx=clamp(x,0,config.width)
  return course.findYPosition(cx,-cd-start)-(d-cd)*grade
 }
 const stars=[], rocks=[],boosts=[]
 const trees=[],flags=[],trunks=[]
 const addStar=(x,d)=>stars.push(new Item(starType,[x,height(x,d),-d-start],3.7,3.5))
 for(const obj of objects){
   const {x,d,type}=obj
   if(d< -start||d>distance+65)continue
   const cut=cutAt(d),[left,right]=bounds(d)
   if(type==='HERRING'){
    if(d>0&&d<=distance&&x>=left-1.5&&x<=right+1.5)addStar(clamp(x,left+.55,right-.55),d)
   }else if(type==='FLAG'){
    if(!station||!cut)flags.push({x,d})
   }else if(type.startsWith('TREE')||type==='SHRUB'){
    if(station&&(abs(x-center(d))<3.1||cut&&abs(x-cut.path(d))<3.45||d<40&&abs(x-center(d))<6))continue
    trees.push({x,d,h:clamp(obj.height,.7,10),shrub:type==='SHRUB',bare:type==='TREE_BARREN',seed:23+trees.length,hit:Math.min(2.7,Math.max(1,obj.diameter*.4))})
   }
 }
 trees.push(...grove)
 for(const {x,d,h,hit} of trees){
   const [lo,hi]=bounds(d)
   if(x>=lo-1&&x<=hi+1)trunks.push(new Item(rockType,[x,height(x,d),-d-start],h,hit||1.28))
 }
 if(!data){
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
 }
 if(station){
 for(const cut of cuts){
   for(let d=cut.a+14;d<cut.b-13;d+=13)addStar(cut.path(d),d)
   boosts.push({x:cut.path(cut.mid-7),d:cut.mid-7,used:false})
 }
 }
 const path=d=>data?center(d):center(d)+Math.min(1,Math.max(0,(d-50)/65))*(sin(d/(23-rank*3))*(3.2+rank*.4)+sin(d/37)*1.25)
 if(station||!data)for(let d=69;d<distance-55;d+=133-rank*10){
   let x=path(d)
   if(!rocks.some(r=>abs(-r.position[2]-start-d)<14&&abs(r.position[0]-x)<3.4))boosts.push({x,d,used:false})
 }
 if(station&&data){
   for(let d=16;d<distance-10;d+=16)if(!stars.some(st=>abs(st.position[0]-center(d))<3&&abs(-st.position[2]-start-d)<11))addStar(center(d),d)
 }
 stars.sort((a,b)=>b.position[2]-a.position[2])
 G.items=new Items(new Map([[starType,stars],[rockType,rocks.concat(trunks)]]))
 const state={...layout,index,route,course,control,p,height,stars,rocks,boosts,trees,flags,spin:0,flip:0,trick:0,style:0,combo:0,points:0,airtime:0,shortcuts:0,cutFlash:0,activeCut:false,
 d:0,x:mid,y:height(mid,0),air:0,time:0,count:0,speed:0,steer:0,brake:0,bump:0,boost:0,flash:0,ended:false,step}
 Object.assign(state,{found:0,discovery:0,latest:'',relics:placeRelics(state),flips:0,spins:0,maxCombo:0})
 const items=G.items
 G.soundPlayer={playSound:event=>{
    if(event==='bump'){state.bump=.42;state.boost=0;state.combo=0}
    if(event==='coin')state.flash=.32
    sound(event)
 }}
 p.init()
 p.velocity=[0,-grade*8,-8];p.refreshForce()
 let jumpQueue=0,jumpCooldown=0,wasFlying=false,stunt=0,spinTime=0,previousLand=-20,held=0
 const {min,max}=Math
 function step(dt,input={}){
  if(state.ended)return
  const {d,x}=state, v=p.velocity,brake=!!input.brake
  const zspeed=-v[2], dir=clamp(input.steer||0,-1,1)
  state.steer+=(dir-state.steer)*(1-Math.exp(-dt*13))
  state.brake+=(+brake-state.brake)*(1-Math.exp(-dt*10))
  control.update({keyboardS:brake,keyboardW:!brake&&zspeed<9},{stickAngle:Math.asin(state.steer),isPointingBackward:brake,isPointingForward:!brake&&zspeed<9},Math.round(state.time*1000)/1000)
  // Snowboard edging: lateral grip supplements the original roll and friction forces.
  const cut=cutAt(d),shift=cut?cut.side*(x-center(d)):0
  state.activeCut=!!(cut&&shift>3.2&&abs(x-cut.path(d))<3.5)
  if(cut&&!cut.used&&state.activeCut&&abs(d-cut.mid)<7){cut.used=true;state.shortcuts++;state.cutFlash=1.02;state.style+=250;sound('coin')}
  const guide=state.activeCut?cut.path:center
  const tangent=clamp((guide(d+3)-guide(d-3))/6,-.48,.48)
  const [lo,hi]=bounds(d)
  const assist=station&&data?clamp((guide(d)-x)*.62,-4.8,4.8)*(1-abs(dir)):0
  const aim=assist+tangent*zspeed+state.steer*(5.8+.246*Math.max(0,zspeed))*(brake?1.15:1)
  const grip=state.air>.09?.85:course.findTerrain(x,-d-start)===ice?2.6:5.5
  v[0]+=(aim-v[0])*(1-Math.exp(-grip*dt))
  if(x>hi-1.45)v[0]-=(x-hi+1.45)*dt*12
  if(x<lo+1.45)v[0]+=(lo+1.45-x)*dt*12
  if(input.jump)jumpQueue=.18
  jumpCooldown-=dt
  if(jumpQueue>0&&jumpCooldown<=0&&state.air<.06){
    v[1]+=6.62; p.position[1]=state.y+.05
    jumpQueue=0;jumpCooldown=.66;sound('jump')
  }
  jumpQueue-=dt
  for(const key of ['boost','bump','flash','trick','cutFlash'])state[key]=Math.max(0,state[key]-dt)
  for(const pad of boosts)if(!pad.used&&Math.abs(pad.d-d)<2.2&&Math.abs(pad.x-x)<2&&state.air<.5){
    pad.used=true;state.boost=1.2;sound('boost')
    const delta=Math.min(7.8,34+rank*2-zspeed)
    if(delta>0){v[2]-=delta;v[1]-=delta*grade}
  }
  if(v[2]>-3.4)v[2]=-3.4
  if(v[2]<-38)v[2]=-38
  p.refreshForce()
  p.update(dt)
  // Guard against backward bounce on tall faces in the imported elevation maps.
  const minimum=(brake?2.8:data?6.3:3.15)*dt
  if(-p.position[2]-start<d+minimum)p.position[2]=-start-d-minimum
  const nd=-p.position[2]-start
  const [low,high]=bounds(nd),nxPos=clamp(p.position[0],low,high)
  if(nxPos!==p.position[0]){p.velocity[0]*=-.12;p.position[0]=nxPos}
  if(data){
   const ground=height(nxPos,nd)
   p.position[1]=clamp(p.position[1],ground-.19,ground+10)
   p.velocity[1]=clamp(p.velocity[1],-32,10)
   if(!brake&&p.velocity[2]>-9)p.velocity[2]=Math.max(-9,p.velocity[2]-dt*7)
  }
  if(p.velocity[2]>-3.4)p.velocity[2]=-3.4
  state.x=p.position[0];state.d=nd;state.y=height(state.x,nd);state.speed= Math.hypot(p.velocity[0],p.velocity[2],p.velocity[2]*grade)
  state.air=Math.max(0,p.position[1]-state.y)
  if(state.air>.12){
   state.airtime+=dt
   held=input.held?held+dt:0
   if(!stunt&&(input.trick||held>.15)){
     stunt=input.trick||(dir<0?-1:1)
     spinTime=0
   }
   if(stunt){
     spinTime+=dt
     const progress=min(1,spinTime/(stunt===2?.72:.62))
     const angle=6.2831853*progress*progress*(3-2*progress)
     if(stunt===2)state.flip=angle
     else state.spin=angle*stunt
   }
  }
  if(state.air>.4)wasFlying=true
  if(state.air<.04){
   if(wasFlying){wasFlying=false;sound('land')}
   if(stunt&&spinTime>=(stunt===2?.7:.60)&&!state.bump){
     state.combo=state.time-previousLand<4?min(5,state.combo+1):1;previousLand=state.time
     state.points=(stunt===2?600:360)*state.combo
     state.maxCombo=max(state.maxCombo,state.combo)
     if(stunt===2)state.flips++
     else state.spins++
     state.style+=state.points;state.trick=1.2;state.figure=stunt===2?'Salto':'360°'
     sound('coin')
   }
   state.airtime=held=stunt=spinTime=state.spin=state.flip=0
  }
  state.discovery=Math.max(0,state.discovery-dt)
  for(let i=0;i<state.relics.length;i++){
    const q=state.relics[i]
    if(!(state.found&(1<<i))&&(state.d-q.d)**2+(state.x-q.x)**2<=2.2**2){
      state.found|=1<<i
      state.discovery=1.35;state.latest=q.name
      sound('coin')
    }
  }
  state.time+=dt
  state.count+=items.handleItemCollection()
  if(nd>=distance){state.ended=true;G.state=GameState.BREAKING;p.saveFinishSpeed()}
 }
 return state
}
