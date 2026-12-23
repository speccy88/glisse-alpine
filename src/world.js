import * as T from 'three/webgpu'
import {makeRider} from './rider.js'
import {clamp,rand} from './race.js'
const {sin,cos,PI,abs,max,min}=Math, TAU=PI*2
const V=T.Vector3
function sheet(w,h,fn){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;fn(canvas.getContext('2d'),w,h)
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t
}
function snowSurface(){
 const map=sheet(512,512,(c,w,h)=>{
  c.fillStyle='#ffffff';c.fillRect(0,0,w,h)
  for(let i=0;i<10000;i++){
   const x=w*rand(i),y=h*rand(i+12000)
   c.strokeStyle='rgba(94,143,214,'+rand(i+20000)*.13+')';c.lineWidth=.4+rand(i+408)*1.3
   c.beginPath();c.moveTo(x,y);c.lineTo(x+rand(3*i)*2,y+rand(i+482)*8);c.stroke()
  }
  for(let i=0;i<32;i++){
   const x=rand(85*i)*w,y=rand(i+10)*h
   c.strokeStyle='rgba(112,166,224,.115)';c.lineWidth=1+rand(i)*1.5
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+3,y+55,x-2,y+112);c.stroke()
  }
 });map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;return map
}
function shadowTexture(){
 return sheet(96,96,c=>{
  let g=c.createRadialGradient(48,48,1,48,48,48)
  g.addColorStop(0,'#ffffff');g.addColorStop(.52,'#ffffffaa');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(0,0,96,96)
 })
}
function meshGeometry(pos,col,indices,uv){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 if(col)g.setAttribute('color',new T.Float32BufferAttribute(col,3))
 if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 if(indices)g.setIndex(indices)
 g.computeVertexNormals()
 return g
}
// Bake each sector into one draw call per material.
function batch(){
 const pos=[],colors=[],c=new T.Color(),cache=new Map()
 function triangle(a,b,d,tint,f=1){
   if(!cache.has(tint))cache.set(tint,new T.Color(tint))
   c.copy(cache.get(tint)).multiplyScalar(f)
   pos.push(...a,...b,...d)
   for(let j=0;j<3;j++)colors.push(c.r,c.g,c.b)
 }
 function quad(a,b,c,d,t,f){triangle(a,b,c,t,f);triangle(a,c,d,t,f)}
 function box(x,y,z,w,h,d,t){
  let p=[]
  for(let j=0;j<8;j++)p.push([x+(j&1?w:-w)/2,y+(j&2?h:-h)/2,z+(j&4?d:-d)/2])
  const q=(a,b,c,d,f)=>quad(p[a],p[b],p[c],p[d],t,f)
  q(4,5,7,6,.98);q(0,2,3,1,.9);q(0,4,6,2,1.04);q(1,3,7,5,.7);q(2,6,7,3,1.13);q(0,1,5,4,.6)
 }
 function ring(x,y,z,r,h,n,seed,top,bottom,peak=.08){
  const pts=[],base=[]
  for(let i=0;i<=n;i++){
   const a=i*TAU/n+seed,rho=r*(.89+.22*rand(seed*2+i%n))
   const xx=cos(a)*rho,zz=sin(a)*rho,dy=rand(seed*20+i%n)*h*.14
   pts.push([x+xx,y+dy,z+zz]);base.push([x+xx*.9,y+dy-h*.115,z+zz*.9])
  }
  const cap=[x+r*peak,y+h,z-r*.1]
  for(let i=0;i<n;i++){
   const light=.88-.20*cos(TAU*(i+.5)/n+seed)+rand(i+seed)*.08
   triangle(pts[i+1],pts[i],cap,top,light)
   quad(base[i],pts[i],pts[i+1],base[i+1],bottom,light*.8)
  }
 }
 function fir(x,y,z,h,seed){
  const color=seed%3<1?0x16566a:seed%3<2?0x0d5061:0x1c6680
  const tiers=h>5?5:4
  box(x,y+h*.14,z,h*.052,h*.46,h*.052,0x694649)
  for(let j=0;j<tiers;j++){
   let s=j/tiers,y0=y+h*(.135+.735*s),wid=h*(.218-.142*s),ht=h*(.32-.04*s)
   ring(x,y0,z,wid,ht,8,seed+j,color,0x123951)
   ring(x,y0+ht*.18,z,wid*.955,ht*.95,8,seed+j,0xe9f6ff,0x96bce4)
  }
 }
 return {box,quad,triangle,fir,ring,mesh(mat){return new T.Mesh(meshGeometry(pos,colors),mat)}}
}
function starShape(){
 const s=new T.Shape()
 for(let j=0;j<10;j++){
  const a=j*PI/5,r=j%2?.29:.565
  s[j?'lineTo':'moveTo'](sin(a)*r,cos(a)*r)
 }s.closePath()
 return new T.ExtrudeGeometry(s,{depth:.14,bevelThickness:.065,bevelSize:.055,bevelSegments:2})
}
function clearScene(scene){
 const geo=new Set(),materials=new Set(),maps=new Set()
 scene.traverse(o=>{
  if(o.geometry)geo.add(o.geometry)
  if(o.material)for(const m of [o.material].flat()){materials.add(m);if(m.map)maps.add(m.map)}
 })
 for(const set of [geo,materials,maps])for(const item of set)item.dispose()
 scene.clear()
}
export async function prepareRenderer(container,forceWebGL=false){
 let gpu
 if(forceWebGL==='cpu'){gpu=(await import('./software.js')).softwareRenderer(T)}else{
 gpu=new T.WebGPURenderer({alpha:true,antialias:true,forceWebGL,outputBufferType:T.UnsignedByteType,powerPreference:'high-performance'})
 await gpu.init()
 }
 gpu.setClearColor(0x000000,0)
 const canvas=gpu.domElement
 container.appendChild(canvas)
 let scene,ratio=1,lastQuality=0,camera,renderFrame
 const name=gpu.backend.software?'Processeur':gpu.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
 function resize(quality=1){
  const w=container.clientWidth,h=container.clientHeight
  if(!w||!h||!camera)return
  ratio=clamp(min(window.devicePixelRatio||1,Math.sqrt(1900000/(w*h)),1.85)*quality,.6,2)
  gpu.setPixelRatio(gpu.backend.software?quality:ratio);gpu.setSize(w,h,false)
  camera.aspect=w/h;camera.updateProjectionMatrix();lastQuality=quality
 }
 function start(r){
  if(scene)clearScene(scene)
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(61,1,.1,215)
  const sky=document.getElementById('sky')
  const {route,fields,nx,ny,start,distance,center,half,index}=r
  const grade=.142+index*.027, lift=route.grade-grade
  const rawY=(x,d)=>r.height(x,d)+(d+start)*lift
  const skyColor=[0xc2e4ff,0xbdd8ff,0xffd9ca][index]
  sky.style.filter=['none','hue-rotate(11deg) saturate(.86)','sepia(.42) hue-rotate(323deg) saturate(1.33)'][index]
  scene.fog=new T.Fog(skyColor,42,151)
  scene.add(new T.HemisphereLight([0xe0efff,0xd7eaff,0xffe6ee][index],0xb4c9f9,1.92))
  const sun=new T.DirectionalLight(index===2?0xffd599:0xfff5dc,2.02)
  sun.position.set(-6,9,4);scene.add(sun)
  const propsMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
  const flat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const map=snowSurface(),snow=new T.MeshBasicMaterial({vertexColors:true,map})
  const soft=shadowTexture()
  const shadowMat=new T.MeshBasicMaterial({map:soft,depthWrite:false,transparent:true,opacity:.55,color:0x214080})
  const sectors=[]
  // Field coordinates are transformed uniformly to moderate the follow camera pitch.
  const points=fields.map(({point:[x,y,z]})=>[x,y-z*lift,z])
  const treeMap=[]
  for(let j=0;j<ny;j++){
   const d=j*2-start
   for(const s of [-1,1]){
    for(let k=0;k<3;k++){
     const seed=(j*17+39)*31+s*7+k*9+index*200
     if(rand(seed)>(k===0?.36:.49)||gpu.backend.software&&k===2)continue
     const td=d+rand(seed+2)*2
     const x=center(td)+s*(half(td)+2+rand(seed+3)*5+k*6.7)
     if(x<1||x>95||td>distance+100)continue
     const h=(3.5+rand(seed*2)*5.6)*(k===0?1:1.21)
     treeMap.push({x,d:td,h,seed})
    }
   }
  }
  // Pre-bake blue shadows of the forest onto the snow grid.
  const light=new Float32Array(points.length).fill(1)
  for(const tree of treeMap){
    const {x,d,h}=tree
    for(let j=max(0,Math.floor((d+start-9)/2));j<=min(ny-1,(d+start+2)/2);j++)
     for(let i=max(0,Math.floor((x-2)/1.5));i<=min(nx-1,(x+h*1.3+2)/1.5);i++){
      const dx=i*1.5-x,dz=j*2-start-d,dot=(dx+.36*dz)/h
      if(dot>-.18&&dot<1.18&&abs(dz-.36*dx)<(1.35+h*.10)*(1.08-.56*dot))light[j*nx+i]*=.81
     }
  }
  const flagColor=[0xff4d1a,0x155bea,0xf23859][index]
  const frost=[0xf0f8ff,0xe0f3ff,0xffeee3][index], shade=[0xaac8ef,0x9bbcea,0xc9bbdf][index]
  for(let j=0;j<ny-1;j+=30){
    const end=min(j+30,ny-1),d1=j*2-start,d2=end*2-start
    const pos=[],col=[],uv=[],indices=[],decor=batch(),paint=batch(),part=new T.Group()
    const c=new T.Color(),tint=new T.Color(shade)
    for(let a=j;a<=end;a++)for(let i=0;i<nx;i++){
      const k=a*nx+i,[x,y,z]=points[k],d=-z-start,offset=abs(x-center(d))
      pos.push(x,y,z);uv.push(x/9,d/10)
      const isIce=fields[k].terrain.name==='ice', n=fields[k].normal
      c.set(isIce?0x77cef9:frost)
      const blue=clamp(.15+.11*sin(.26*x-.14*d)+.06*sin(x*.79)+.4*n[0]+.085*rand(k)+max(0,offset-half(d)+2)*.066,.01,.82)
      c.lerp(tint,isIce?.12:blue)
      if(Math.abs(offset-half(d))<.7)c.lerp(tint,.64)
      const strength=light[k]
      col.push(c.r*strength,c.g*(.2+.8*strength),c.b*(.69+.31*strength))
      if(i===nx-1||a===end)continue
      const q=(a-j)*nx+i
      if((a+i)%2===0)indices.push(q,q+1,q+nx+1,q+nx+1,q+nx,q)
      else indices.push(q,q+1,q+nx,q+nx+1,q+nx,q+1)
    }
    const terrain=new T.Mesh(meshGeometry(pos,col,indices,uv),snow)
    part.add(terrain)
    for(const f of treeMap){
     if(f.d<d1||f.d>=d2)continue
     decor.fir(f.x,rawY(f.x,f.d)-.35,-f.d-start,f.h,f.seed)
     if(rand(f.seed+9)<.17)decor.ring(f.x+1.2,rawY(f.x,f.d)-.15,-f.d-start,1.8,1.5,7,f.seed,0x7186a4,0x334369)
    }
    for(let d=max(2,Math.ceil((d1-2)/20)*20+2);d<d2&&d<distance;d+=20){
     for(const s of [-1,1]){
      const x=center(d)+s*(half(d)+.3),z=-d-start,y=rawY(x,d)
      decor.box(x,y+1.25,z,.092,2.9,.092,0x203d6b)
      decor.box(x,y+.51,z,.15,1.24,.15,flagColor)
      const h=y+2.7,b=x-s*1.19
      paint.triangle([x,h,z],[b,h-.39,z+.07],[x,h-.88,z],flagColor)
      paint.triangle([x,h-.1,z+.03],[x-s*.36,h-.38,z+.065],[x,h-.71,z+.04],0xfff7e4)
      // Occasional timber guardrail on the outside of bends.
      if((Math.floor(d/60)+index)%3===1&&s===(sin(d/57)>0?-1:1)){
       let prev
       for(let n=0;n<=5;n++){
        const v=d+n*4,xx=center(v)+s*(half(v)+1.12),yy=rawY(xx,v),zz=-v-start
        decor.box(xx,yy+.52,zz,.22,1.52,.22,0x8e5042);decor.box(xx,yy+1.29,zz,.29,.17,.29,0xffffff)
        if(prev)for(const dy of [.47,1.03]){
         const [px,py,pz]=prev
         decor.quad([px,py+dy,pz],[xx,yy+dy,zz],[xx,yy+dy+.24,zz],[px,py+dy+.24,pz],0xb27351)
         decor.quad([px,py+dy+.24,pz],[xx,yy+dy+.24,zz],[xx,yy+dy+.32,zz],[px,py+dy+.32,pz],0xfffaff)
        }prev=[xx,yy,zz]
       }
      }
     }
    }
    for(const {position:[x,,z]} of r.rocks){
     const d=-z-start;if(d<d1||d>=d2)continue
     const y=rawY(x,d)
     decor.ring(x,y-.13,z,1.38,1.5,8,d,0x4b5071,0x273354)
     decor.ring(x,y+.53,z,.96,.93,8,d+.2,0xd3e9fc,0x91ace0)
     for(const s of [-1,1]){
      decor.box(x+s*.98,y+.72,z-.3,.1,1.72,.1,0xff502d)
      decor.box(x+s*.98,y+1.3,z-.3,.12,.22,.12,0xffffff)
     }
    }
    for(const {x,d} of r.boosts){
     if(d<d1||d>=d2)continue
     const p=(i,k,h=.09)=>[x+i, rawY(x+i,d+k)+h,-start-d-k]
     for(let k=-3;k<3;k++)for(let i=-2;i<2;i++)
       paint.quad(p(i,k),p(i+1,k),p(i+1,k+1),p(i,k+1),i===-2||i===1?0x27c9ed:0x00a7df)
     for(let k of [-2.65,-.75,1.12])for(let s of [-1,1])paint.quad(p(0,k+.87,.15),p(s*1.7,k,.15),p(s*1.7,k+.77,.15),p(0,k+1.65,.15),0xf1ffff)
    }
    part.add(decor.mesh(propsMat))
    if(d1<=distance)part.add(paint.mesh(flat))
    scene.add(part);sectors.push({part,d1,d2})
  }
  const finish=batch(),x0=center(distance),y0=rawY(x0,distance),z0=-distance-start
  const span=half(distance)+1
  for(const s of [-1,1]){
    finish.box(x0+s*span,y0+3,z0,.5,7.7,.5,0x143d73)
    finish.box(x0+s*span,y0+1.14,z0,1,3.2,1,0xff5423)
  }
  finish.box(x0,y0+6.55,z0,2*span+.8,1.95,.45,0x133761)
  for(let j=0;j<3;j++)for(let i=0;i<32;i++){
    if((i+j)%2===0)finish.box(x0-span+(i+.5)*span/16,y0+6.55+(j-1)*.61,z0+.25,span/16,.61,.04,0xffffff)
  }
  scene.add(finish.mesh(flat))
  const sign=sheet(512,112,(c,w,h)=>{
    c.fillStyle='#1257ac';c.fillRect(0,0,w,h);c.fillStyle='white';c.font='italic 800 92px Barlow, sans-serif';c.textAlign='center';c.fillText('ARRIVÉE',256,89)
  })
  const board=new T.Mesh(new T.PlaneGeometry(10,2.2),new T.MeshBasicMaterial({map:sign}))
  board.position.set(x0,y0+6.55,z0+.34);scene.add(board)
  const starGeo=starShape(),starMat=[new T.MeshBasicMaterial({color:0xffdc17}),new T.MeshLambertMaterial({color:0xff9500,emissive:0xaa4900,emissiveIntensity:.43})]
  const circle=new T.PlaneGeometry(1,1),starShadow=new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,color:0x5278c1,opacity:.46})
  const stars=r.stars.map(item=>{
    const [x,,z]=item.position,d=-z-start,y=rawY(x,d)
    const m=new T.Mesh(starGeo,starMat),base=new T.Mesh(gpu.backend.software?new T.CircleGeometry(.44,14):circle,starShadow)
    m.position.set(x,y+1.14,z);base.position.set(x,y+.064,z);base.rotation.x=-PI/2-Math.atan(grade)
    base.scale.set(1.7,.95,1);scene.add(m,base);return {item,m,base,d,y}
  })
  const rider=makeRider(T)
  const shadow=new T.Mesh(gpu.backend.software?new T.CircleGeometry(.47,18):circle,shadowMat)
  scene.add(rider.group,shadow)
  const puffs=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xffffff}),105)
  const snowflakes=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xffffff}),135)
  puffs.frustumCulled=snowflakes.frustumCulled=false;scene.add(puffs,snowflakes)
  const dummy=new T.Object3D(),spray=[]
  const trail=new T.BufferGeometry(),trailPos=new T.BufferAttribute(new Float32Array(3*2*44),3)
  const faces=[]
  for(let i=0;i<86;i+=2)faces.push(i,i+1,i+2,i+1,i+2,i+3)
  trail.setAttribute('normal',new T.Float32BufferAttribute(Array.from({length:88},()=>[0,1,0]).flat(),3));trail.setIndex(faces);trail.setAttribute('position',trailPos)
  const trace=new T.Mesh(trail,new T.MeshBasicMaterial({color:0x8dafdc,side:T.DoubleSide,transparent:true,opacity:.53,depthWrite:false}))
  scene.add(trace);trace.frustumCulled=false
  const track=[]
  let prevTime=0,lean=0,sway=0
  const cameraGoal=new V()
  const render=()=>{
    const {x,d,p,speed,steer,air,brake,time}=r,z=-d-start,y=rawY(x,d)
    const dt=min(.1,time-prevTime);prevTime=time
    const damp=dt?1-Math.exp(-dt*8):1
    const motion=clamp(p.velocity[0]/max(12,-p.velocity[2]),-.52,.52)
    lean+=(motion-lean)*damp
    const slope=Math.atan2(rawY(x,d+1)-rawY(x,d-1),2)
    const roll=Math.atan2(rawY(x+.7,d)-rawY(x-.7,d),1.4)
    for(const {part,d1,d2} of sectors)part.visible=d1<d+154&&d2>d-12
    for(const q of stars){
      const visible=!q.item.isCollected&&q.d>d-3&&q.d<d+122
      q.m.visible=q.base.visible=visible
      if(visible){
        q.m.position.y=q.y+1.05+.14*sin(time*3+q.d)
        q.m.rotation.set(-.17,.9*sin(time*3.6+q.d*.2),.11*sin(time*4.7+q.d))
        q.m.scale.setScalar(1+max(0,q.d-d-9)*.011)
      }
    }
    rider.group.position.set(x,y+air+.09,z)
    rider.group.rotation.set(slope,-Math.atan(lean),roll*.66,'YXZ')
    rider.animate(time,steer,air,brake,speed)
    shadow.position.set(x,y+.064,z)
    shadow.rotation.set(-PI/2+slope,0,roll,'ZXY')
    shadow.scale.set(1.87+air*.19,2.68+air*.12,1)
    shadowMat.opacity=.65/(1+air*.64)
    if(air>.14||!r.course.canHaveTrackMarks(x,z))track.length=0
    else if(!track.length||d-track[0].d>.26)track.unshift({x,d})
    track.length=min(track.length,44)
    for(let i=0;i<track.length;i++){
      const el=track[i],w=(.15+.10*brake)*(1-i/48)
      for(let k=0;k<2;k++){
        const tx=el.x+(k?1:-1)*w
        trailPos.setXYZ(i*2+k,tx,rawY(tx,el.d)+.044,-el.d-start)
      }
    }
    trace.visible=track.length>1;trail.setDrawRange(0,max(0,track.length-1)*6);trailPos.needsUpdate=true
    if(dt&&air<.15&&speed>4){
      const scale=1+abs(steer)+brake*1.8
      for(let k=0;k<Math.min(20,Math.ceil(dt*92*scale));k++){
        const side=Math.random()>.5?1:-1
        spray.push({x:x+side*.16,z:z+.7,y:y+.28,vx:side*(.9+Math.random()*3)*scale-steer*2,vy:Math.random()*2.65*scale,vz:Math.random()*4+1,age:0,size:.018+Math.random()*.07})
      }
    }
    if(spray.length>105)spray.splice(0,spray.length-105)
    let n=0
    for(let j=spray.length-1;j>=0;j--){
      const a=spray[j];a.age+=dt;if(a.age>.44||a.z-z>6){spray.splice(j,1);continue}
      a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=a.vy*dt;a.vy-=9.8*dt
      dummy.position.set(a.x,a.y,a.z);dummy.scale.setScalar(a.size*(1-a.age/.45));dummy.updateMatrix();puffs.setMatrixAt(n++,dummy.matrix)
    }
    puffs.count=n;puffs.instanceMatrix.needsUpdate=true
    for(let j=0;j<135;j++){
      const sd=(rand(j+755)*44+d)%44,flx=rand(j+213)*40-20
      dummy.position.set(x+flx+sin(time+j)*.52,y+(rand(j+42)*14+1400-time*1.84)%14-2+(sd-40)*grade,z+4+sd-44)
      dummy.scale.setScalar(.012+.042*rand(j+315));dummy.updateMatrix();snowflakes.setMatrixAt(j,dummy.matrix)
    }
    snowflakes.instanceMatrix.needsUpdate=true
    const tall=camera.aspect<1,back=tall?6.45:5.3,up=tall?3.75:3.13
    const shake=r.bump*sin(time*64)*.32,camX=x-lean*2.1+shake
    const cy=y+up+grade*back+air*.85
    const look=(center(d+18)-center(d))*.22
    sway+=(look-sway)*damp
    camera.position.set(camX,cy,z+back)
    cameraGoal.set(x+sway+lean*2,y-.6-9.4*grade+air*.48,z-9.4)
    camera.lookAt(cameraGoal)
    camera.rotateZ(steer*-.038+shake*.28)
    camera.fov=(tall?67:57)+min(6,speed*.16)+min(4,r.boost*5)
    camera.updateProjectionMatrix()
    sky.style.transform='scale(1.10) translateX('+(-lean*3.2-sway*1.55)+'%)'
    gpu.render(scene,camera)
  }
  renderFrame=render
  resize(lastQuality||1)
  render()
 }
 function clear(){
  if(scene){clearScene(scene);scene=null;renderFrame=null;camera=null}
 }
 return {name,start,resize,render:()=>renderFrame?.(),clear,destroy(){clear();canvas.remove();gpu.dispose()}}
}
