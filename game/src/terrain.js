const {max,min,abs,round,sin,cos,PI}=Math
const clamp=(x,l,h)=>min(h,max(x,l))
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t))
export const snow={friction:.198,depth:.065,hasTrackmarks:true,name:'snow'}
export const powder={friction:.43,depth:.11,hasTrackmarks:true,name:'powder'}
export const ice={friction:.071,depth:.02,hasTrackmarks:false,name:'ice'}
export const rock={friction:.475,depth:.015,hasTrackmarks:false,name:'rock'}
const packed={friction:.099,depth:.028,hasTrackmarks:true,name:'cut'}
const mogul={friction:.234,depth:.05,hasTrackmarks:true,name:'bump'}
// Find a guide through the actual imported field. Minimize height, tree proximity,
// lateral acceleration and rock exposure. Collection positions attract the guide.
function courseLine(layout){
 const {nx,ny,sx,sz,fields,objects,limits,start,distance,config}=layout
 const {startX}=config, n=1+Math.ceil(distance/4), costs=new Float32Array(nx*n),back=new Int16Array(nx*n)
 for(const item of objects){
  if(['START','FINISH','FLAG'].includes(item.type))continue
  const x0=round(item.x/sx),y0=round(item.d/4),value=item.type==='HERRING'?-5:item.type==='SHRUB'?2:10
  for(let y=max(y0-1,0);y<=min(y0+1,n-1);y++)for(let x=max(0,x0-3);x<=min(x0+3,nx-1);x++){
   costs[y*nx+x]+=value/(1+((x-x0)*sx*.67)**2+3*(y-y0)**2)
  }
 }
 let prev=new Float64Array(nx),next=new Float64Array(nx)
 for(let i=0;i<nx;i++)prev[i]=(i*sx-startX)**2*10
 const spread=Math.ceil(2.4/sx)
 for(let k=1;k<n;k++){
  const j=clamp(round((k*4+start)/sz),0,ny-1)
  let bottom=Infinity
  for(let i=0;i<nx;i++)bottom=min(bottom,fields[j*nx+i].point[1])
  for(let i=0;i<nx;i++){
   const x=i*sx,f=fields[j*nx+i],terrain=f.terrain
   let val=Infinity,which=0
   for(let b=max(i-spread,0);b<=min(i+spread,nx-1);b++){
    const test=prev[b]+.66*((i-b)*sx)**2
    if(test<val){val=test;which=b}
   }
   const edge=max(0,limits[0]+5-x,x-limits[1]+5)
   const slope=(f.point[1]-bottom)*.64+abs(f.normal[0])*3
   next[i]=val+slope+(terrain===rock?8:terrain===ice?-.75:0)+costs[k*nx+i]+edge*edge*.8
   back[k*nx+i]=which
  }
  ;[prev,next]=[next,prev]
 }
 const path=new Float64Array(n)
 let i=prev.indexOf(Math.min(...prev))
 for(let k=n-1;k>=0;k--){path[k]=i*sx;i=back[k*nx+i]}
 path[0]=startX
 for(let p=0;p<9;p++){
  const a=path.slice()
  for(let k=1;k<n-1;k++)path[k]=.25*(a[k-1]+a[k+1])+.5*a[k]
 }
 return d=>{
   const s=clamp(d/4,0,n-1.001),j=Math.floor(s)
   return path[j]+(path[j+1]-path[j])*(s-j)
 }
}
function normals({fields,nx,ny,sx,sz}){
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const k=j*nx+i
  const a=(fields[k-(i?1:0)].point[1]-fields[k+(i+1<nx?1:0)].point[1])/((i===0||i===nx-1?1:2)*sx)
  const b=(fields[k+(j+1<ny?nx:0)].point[1]-fields[k-(j?nx:0)].point[1])/((j===0||j===ny-1?1:2)*sz)
  const length=Math.hypot(a,b,1)
  fields[k].normal=[a/length,1/length,b/length]
 }
}
export function terrainFor(route,data,station){
 const {distance,grade,region,rank,index=route.id}=route
 const {nx,ny}=data||{nx:65,ny:1+(distance+200)/2}
 const config=route.config||{width:96,playWidth:92,length:distance+200,startX:48,startY:-20,finishBrake:9}
 const start=-config.startY,sx=config.width/(nx-1),sz=config.length/(ny-1),edge=(config.width-config.playWidth)/2
 const limits=[edge,config.width-edge],fields=new Array(nx*ny)
 const objects=(data?.items||[]).map(o=>({...o,x:(nx-o.x)*sx,d:(ny-o.z)*sz-start}))
 const layout={distance,start,nx,ny,sx,sz,config,limits,fields,objects,region,station,terrainWidth:config.width}
 let center,half
 if(data){
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const k=j*nx+i,t=data.surfaces[k],h=(data.heights[k]-127)*config.scale/255-j/ny*config.length*grade
    fields[k]={point:[i*sx,h,-j*sz],terrain:t<45?ice:t>205?snow:rock}
   }
   normals(layout)
   center=courseLine(layout)
   half=d=>min(11.2-rank*.85+.56*sin(d/24),config.playWidth*.31,max(4.3,min(center(d)-limits[0],limits[1]-center(d))-.55))
 }else{
   const {width,bend,freq}=route
   center=d=>48+bend*(.76*sin(d/freq)+.34*sin(d/(freq*.56)))*clamp(d/115,0,1)
   half=d=>width+1.22*sin(d/43)+.61*sin(d/19)
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const d=j*sz-start,x=i*sx,dx=x-center(d),rim=max(0,abs(dx)-half(d)+1.65)
    const h=-(d+start)*grade+1.34*sin(d/32)+.41*sin(d/16)+.26*cos(d/9.3)+.09*sin(x*.59+d*.15)+.14*cos(x*.29-d*.09)+rim*rim/(19+rim*2.1)*(1+.33*sin(d/10+x*.23))+max(0,rim-4)*.21*(1+sin(d/14-x*.25))
    const terrain=abs(dx)>half(d)-.1?powder:d>80&&sin(d/(15+index*2)+index)>[.85,.44,.67][index]&&abs(dx-sin(d/35)*3.5)<[2.8,4,3.6][index]?ice:snow
    fields[j*nx+i]={point:[x,h,-j*sz],terrain}
   }
   normals(layout)
 }
 // Each sector has an open ridge, a direct wooded line and a mogul lane.
 const cuts=[],grove=[],bumps=[]
 if(station){
  const n=max(1,round(distance/420)),period=distance/n
  for(let i=0;i<n;i++){
   const a=period*(i+.155+.035*sin(index+i)),b=a+min(172,period*.46)
   const from=center(a),to=center(b)
   const line=d=>from+(to-from)*clamp((d-a)/(b-a),0,1)
   const diff=center((a+b)/2)-line((a+b)/2)
   let side=abs(diff)>1? -Math.sign(diff):((index+i)%2?-1:1)
   const room=s=>Math.min(...Array.from({length:18},(_,j)=>{let v=center(a+(b-a)*j/17);return s>0?limits[1]-v:v-limits[0]}))
   if(room(side)<14&&room(-side)>room(side))side*=-1
   const factor=d=>smooth((d-a)/(.29*(b-a)))*smooth((b-d)/(.29*(b-a)))
   const span=min(14.2,max(8.4,room(side)-3.8))
   const path=d=>{
    const base=center(d),direct=clamp(side*(line(d)-base)+span*.74,span*.91,span*1.17)
    return clamp(base+side*factor(d)*direct,limits[0]+2.8,limits[1]-2.8)
   }
   const cut={a,b,path,side,factor,mid:(a+b)/2,used:false}
   cuts.push(cut)
   for(let d=a+10;d<b-10;d+=5.9){
     const c=center(d),x=path(d),gap=abs(x-c)
     if(gap<7.55)continue
     grove.push({x:c+(x-c)*.515+.36*sin(d),d,h:3.3+1.1*cos(3*d)+.5*sin(d*.65),seed:d*5})
     grove.push({x:x+side*(3.45+.6*sin(d*.72)),d:d+1,h:4.5+1.4*sin(d),seed:d*7})
   }
   bumps.push({a:a+12,b:b-12,side:-side})
   if(period>370)bumps.push({a:i*period+.73*period,b:i*period+.87*period,side})
  }
 }
 const cutAt=d=>cuts.find(c=>d>=c.a&&d<=c.b)
 const bumpAt=d=>bumps.find(m=>d>=m.a&&d<=m.b)
 const bounds=d=>{
  if(data&&!station)return limits
  const c=center(d),w=half(d),cut=cutAt(d),q=cut?cut.path(d):c
  return [max(limits[0],min(c-w,q-3.15)),min(limits[1],max(c+w,q+3.15))]
 }
 const sampled=(x,d)=>fields[clamp(round((d+start)/sz),0,ny-1)*nx+clamp(round(x/sx),0,nx-1)].point[1]+(d+start)*grade
 if(station){
  // Smooth a height reference along the original valley before cutting the glades.
  const trace=Array.from({length:ny},(_,j)=>sampled(center(j*sz-start),j*sz-start))
  for(let j=0;j<ny;j++){
   const d=j*sz-start,cut=cutAt(d),bump=bumpAt(d),c=center(d)
   let ref=0,total=0
   for(let t=-8;t<=8;t++){const w=9-abs(t);ref+=trace[clamp(j+t,0,ny-1)]*w;total+=w}
   ref=ref/total-(d+start)*grade
   const t=cut?.factor(d)||0,q=cut?.path(d)||c
   for(let i=0;i<nx;i++){
    const x=i*sx,k=j*nx+i,field=fields[k],dx=x-c
    if(data){
      // Preserve the source topography, softening near-vertical walls on the guide.
      const h=field.point[1]-ref,weight=smooth((5.6-abs(dx))/3.2)
      field.point[1]-=weight*(h-clamp(h,-1.55,1.55))*.93
      if(abs(dx)<2.85&&field.terrain===rock)field.terrain=snow
    }
    if(cut){
      const blend=smooth((5.6-abs(x-q))/3.4)*smooth(t*1.45)
      field.point[1]+=blend*(ref-.29*t+.075*sin(d*.21)-field.point[1])
      if(abs(x-q)<2.83&&t>.39)field.terrain=packed
    }
    if(bump){
      const amp=smooth((d-bump.a)/9)*smooth((bump.b-d)/9)*smooth((dx*bump.side+2.3)/3.6)*smooth((half(d)-abs(dx))/2)
      const mound=(.5+.5*cos((d-bump.a)*.87+1.24*sin(dx*.83)))*(.62+.38*cos(dx*1.37)) 
      field.point[1]+=amp*(.89+rank*.21)*mound
      if(amp>.26)field.terrain=mogul
    }
   }
  }
  normals(layout)
 }
 return Object.assign(layout,{center,half,bounds,cuts,cutAt,grove,bumps,bumpAt})
}
