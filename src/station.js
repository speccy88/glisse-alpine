// Décor partagé par les trois modes de rendu. Coordonnées de piste en mètres.
const plans = new WeakMap()
const {abs,sin,cos,hypot,PI,max,min} = Math
const limit=(value,lo,hi)=>max(lo,min(hi,value))
const locations=(r)=>{
 if(plans.has(r))return plans.get(r)
 const bounds=d=>r.bounds?r.bounds(d):[r.center(d)-r.half(d),r.center(d)+r.half(d)]
 const edge=(sign,d,span)=>{
   let edge=-Infinity
   for(let i=-span;i<=span;i++)edge=max(edge,sign*bounds(limit(d+i,0,r.distance))[sign>0?1:0])
   return sign*edge
 }
 // Reserve enough space for the entire footprint, including roof overhangs.
 const lifts=[],homes=[],zones=[],D=r.distance
 const n=max(3,Math.round(D/335)+1)
 for(let j=0;j<n;j++){
   const a=18+(D-145)*j/(n-1),b=a+69
   const s=(j+r.index)%2?1:-1
   const A=edge(s,a,8)+s*7.85,B=edge(-s,b,8)-s*7.85
   lifts.push({a,b,A,B,s})

   if(j!==0&&j!==n-1&&j!==Math.round((n-1)*.5)&&j%2===0)continue
   for(const side of [-1,1]){
     const count=j===n-1?3:2
     for(let k=0;k<count;k++){
       const d=b+14+k*15+(side>0?5:0)
       const landmark=k===1 && side===s
       const x=edge(side,d,7)+side*(landmark?10:8)
       homes.push({x,d,side,style:2*j+k+(side===s?3:0),landmark})
       if(k===0||j===n-1&&k===2)homes.push({x:x+side*13,d:d+1,side,style:k+j+1,landmark:false,back:true})
     }
     zones.push([b-7,b+count*15+16,side])
   }
 }
 const finishX=r.center(D)
 for(let j=-2;j<=2;j++){
   homes.push({x:finishX+j*13,d:D+19+8*(j===0),side:1,style:4+j,landmark:j===0})
   homes.push({x:finishX+j*12+5,d:D+41,side:1,style:5+j,back:true})
 }
 zones.push([D+7,D+50,-1],[D+7,D+50,1])
 const plan={lifts,homes,zones}
 plans.set(r,plan)
 return plan
}
export function stationClearing(r,x,d){
 const {zones,lifts}=locations(r)
 for(const [low,high,side] of zones){
   if(d<low||d>high)continue
   if(side && (x-r.center(limit(d,0,r.distance)))*side>0)return true
 }
 for(const {a,b,A,B} of lifts){
   if(d<a-12||d>b+13)continue
   const t=limit((d-a)/(b-a),0,1)
   if(abs(x-A-(B-A)*t)<9.8)return true
 }
 return false
}
const wood=0x6d3a33,dark=0x242d46,iron=0x324764,steel=0x8096b3,snow=0xf8fbff,blue=0xc1dcff,gold=0xffc84e
const palette=[
 [0xab5837,0xf0d9b3,0xb53423,0x244460],
 [0x844129,0xffeac5,0xb82029,0x3c614d],
 [0xa14f35,0xf2d5b5,0xe74e23,0x385b7d],
 [0x994a2a,0xfde5b1,0xa72b2e,0xe9921a],
 [0x532d2a,0xf4eece,0xbd2421,0x20455c]
]
function chalet(q,x,y,z,region,style,landmark,back,baseHeight){
 const [timber,stucco,accent,trim]=palette[region]
 const w=landmark?11:8.4+(style%3)*.6,l=landmark?8.7:7.1
 const floors=landmark?3:back?2:1+(style%2)
 const h=2.55*floors+.5,roofRise=region===4?3.85:region===3?1.35:2.7
 const body=style%3===1?stucco:timber,shutters=style%2?trim:accent
 const box=(dx,dy,dz,a,b,c,t)=>q.box(x+dx,y+dy,z+dz,a,b,c,t)
 const pt=(dx,dy,dz)=>[x+dx,y+dy,z+dz]
 const basement=max(2,baseHeight+1.25)
 box(0,.25-basement*.5,0,w+.12,basement,l+.12,0x6a7282)
 // Ground floor windows, pine beams and snow shelves break up downhill foundations.
 for(let row=0;row<Math.min(3,Math.floor(baseHeight/1.7));row++){
   const dy=-1.01-row*2.33
   box(0,dy-.96,0,w+.41,.27,l+.41,wood)
   box(0,dy-.77,0,w+.48,.13,l+.48,blue)
   for(const s of [-1,1]){
     box(w*.5*s,dy,0,.36,1.23,2.2,dark)
     box((w*.5+.12)*s,dy,0,.19,.96,1.91,0x7bb5ca)
     box((w*.5+.18)*s,dy,0,.13,1.15,.13,wood)
     box(w*.31*s,dy,l*.5,1.7,1.16,.37,dark)
     box(w*.31*s,dy,l*.5+.15,1.49,.93,.15,style%2?0x8db9cd:0xf5cb7e)
   }
 }
 box(0,h/2,0,w,h,l,body)
 box(0,.32,0,w+.32,.24,l+.32,wood)
 for(const s of [-1,1])for(const t of [-1,1])box(w*.49*s,h/2,l*.49*t,.31,h,.31,wood)
 const roof=(yy,ww,ll,rise,edge)=>{
   const a=ww/2,b=ll/2
   for(const s of [-1,1]){
     const bottom=pt(s*a,yy,b),top=pt(0,yy+rise,b),far=pt(s*a,yy,-b),peak=pt(0,yy+rise,-b)
     q.quad(bottom,top,peak,far,s<0?snow:blue)
     q.quad(bottom,far,pt(s*a,yy-.43,-b),pt(s*a,yy-.43,b),edge)
     for(const t of [-1,1]){
       q.quad(pt(s*a,yy-.23,b*t),pt(0,yy+rise-.23,b*t),pt(0,yy+rise-.48,b*t),pt(s*a,yy-.48,b*t),edge)
       q.quad(pt(s*a,yy+.02,b*t),pt(0,yy+rise+.02,b*t),pt(0,yy+rise-.23,b*t),pt(s*a,yy-.23,b*t),snow)
     }
   }
   for(const s of [-1,1])q.triangle(pt(-a+.8,yy-.45,(b-.78)*s),pt(0,yy+rise-.14,(b-.78)*s),pt(a-.8,yy-.45,(b-.78)*s),timber)
 }
 roof(h+.29,w+1.85,l+1.55,roofRise,wood)
 box(-w*.31,h+1.27,-1.7,.77,4.18,.8,0x8d5440)
 box(-w*.31,h+3.4,-1.7,.99,.24,1.02,snow)
 for(let floor=0;floor<floors;floor++){
   const yf=.11+floor*2.55
   if(floor>0)box(0,yf,0,w+.35,.22,l+.36,wood)
   for(const side of [-1,0,1]){
     const dx=w*.31*side
     if(side===0&&floor===0){
       box(0,1.15,l/2,1.66,2.34,.28,wood)
       box(0,1.32,l/2+.15,.99,1.1,.06,0xf5bf52)
       box(0,2.44,l/2+.44,2.3,.19,1.16,snow)
     }else{
       const zf=l/2+.06
       box(dx,yf+1.36,zf,1.71,1.47,.13,wood)
       for(const s of [-1,1]){
         box(dx+s*.37,yf+1.36,zf+.08,.61,1.17,.04,(side+floor+style)%3===0?0x7dc9df:0xffda85)
         if(!back)box(dx+s*1.01,yf+1.36,zf,.32,1.46,.10,shutters)
       }
       box(dx,yf+.63,zf+.13,1.97,.13,.27,snow)
     }
     for(const s of [-1,1]){
       box(s*(w*.5+.02),yf+1.34,side*l*.31,.11,1.34,1.42,wood)
       box(s*(w*.5+.11),yf+1.34,side*l*.31,.1,1.09,1.13,side===0?gold:0x82bede)
     }
   }
   if(floor>0&&!back){
     box(0,yf,l*.5+.46,w+.6,.27,1.44,wood)
     box(0,yf+.84,l*.5+1.09,w+.6,.16,.21,wood)
     box(0,yf+.96,l*.5+1.09,w+.62,.12,.22,snow)
     for(let j=-5;j<=5;j++)box(j*w*.10,yf+.43,l*.5+1.04,.13,.85,.11,wood)
   }
 }
 if(!landmark)return
 if(region===3||region===4){
   // Double corniche et toit supérieur des bâtiments de montagne.
   box(0,h+2.4,0,w*.56,3.1,l*.55,accent)
   box(0,h+3.4,0,w*.6,.48,l*.57,gold)
   roof(h+4.23,w*.76,l*.8,2.1,accent)
   box(0,h+6.55,0,.16,1.8,.16,gold)
 }else{
   const ty=h+4.7
   box(0,h+1.72,.32,3.24,5.72,3.24,stucco)
   box(0,ty-.2,.32,3.54,.33,3.54,wood)
   const roofPoints=[[-2.12,2.12],[2.12,2.12],[2.12,-2.12],[-2.12,-2.12]]
   const tip=pt(0,ty+4.6,.32)
   roofPoints.forEach(([a,b],i)=>{
     const [c,d]=roofPoints[(i+1)%4]
     q.triangle(pt(a,ty,b+.32),pt(c,ty,d+.32),tip,i%2===0?trim:dark)
     q.quad(pt(a,ty,b+.32),pt(c,ty,d+.32),pt(c*.86,ty+.65,d*.86+.32),pt(a*.86,ty+.65,b*.86+.32),snow)
   })
   box(0,ty+4.88,.32,.15,1.5,.15,gold)
   for(let j=0;j<12;j++){
     const face=(i,radius,depth)=>pt(cos(i*PI/6)*radius,ty-1.64+sin(i*PI/6)*radius,depth)
     q.triangle(face(j,1.07,1.96),face(j+1,1.07,1.96),face(j,0,1.96),wood)
     q.triangle(face(j,.92,1.98),face(j+1,.92,1.98),face(j,0,1.98),0xffedb7)
   }
   box(0,ty-1.31,2.01,.11,.76,.04,dark);box(.23,ty-1.64,2.01,.58,.10,.04,dark)
 }
}
// Solid rectangular links for the cable, cross-arms and steel hangers.
function link(q,a,b,radius,col){
 const dx=b[0]-a[0],dz=b[2]-a[2],m=hypot(dx,dz)
 const u=m?dz/m*radius:radius,v=m?-dx/m*radius:0
 const corner=(p,i)=>[p[0]+(i&1?u:-u),p[1]+(i&2?radius:-radius),p[2]+(i&1?v:-v)]
 if(m<.001){q.box(a[0],(a[1]+b[1])*.5,a[2],radius*2,abs(a[1]-b[1]),radius*2,col);return}
 for(const [i,j] of [[0,1],[1,3],[3,2],[2,0]])q.quad(corner(a,i),corner(a,j),corner(b,j),corner(b,i),col)
}
function carrier(q,accent,occupied){
 q.box(0,0,0,.26,.21,.53,dark)
 q.box(0,-.51,-.3,.104,1.06,.135,iron)
 link(q,[0,0,0],[0,-.37,-.29],.062,iron)
 q.box(0,-1.01,-.3,2.56,.11,.13,iron)
 for(const s of [-1,1]){
   q.box(s*1.21,-1.99,-.3,.10,1.98,.12,iron)
   q.box(s*1.21,-2.44,.12,.11,.12,1.04,steel)
 }
 q.box(0,-2.94,.05,2.56,.24,1.04,dark)
 q.box(0,-2.50,-.48,2.42,.92,.21,accent)
 q.box(0,-2.44,.65,2.56,.09,.1,iron)
 if(!occupied)return
 for(const s of [-1,1]){
   const x=s*.52,jacket=s<0?0x008eb2:0xff542b
   q.box(x,-2.34,.05,.54,.86,.43,jacket)
   q.box(x,-1.75,.07,.44,.46,.44,dark)
   q.box(x,-1.77,.29,.41,.19,.09,0x5ce0ff)
   q.box(x,-1.58,.08,.48,.21,.49,s<0?0xffdd39:0xf7faff)
   for(const t of [-1,1]){
     const i=x+.175*t
     q.box(x+t*.334,-2.32,.24,.15,.56,.25,jacket)
     q.box(i,-2.74,.41,.23,.225,.67,dark)
     q.box(i,-3.092,.68,.22,.80,.225,dark)
     q.box(i,-3.53,.79,.27,.22,.41,0x485471)
     q.box(i,-3.69,.82,.175,.08,1.88,s===1?gold:0xfb4124)
     link(q,[i,-3.69,1.73],[i,-3.55,1.94],.068,jacket)
   }
 }
}
export function addStation({T,scene,r,rawY,batch,propsMat,flat}){
 const {lifts,homes}=locations(r),region=(r.region??r.route.region??r.index)%5
 const accent=palette[region][2]
 const layers=[],trains=[]
 const ground=(x,d)=>{
   const y=rawY(x,d)
   return Number.isFinite(y)?y:rawY(limit(x,0,r.terrainWidth??96),limit(d,0,r.distance))
 }
 const drawSector=(q,lo,hi,mat=flat)=>{
   const mesh=q.mesh(mat)
   scene.add(mesh);layers.push({mesh,lo,hi})
 }
 const districts=new Map()
 for(const house of homes){
   const {x,d,style,landmark,back,side}=house
   const key=Math.floor(d/58)
   if(!districts.has(key))districts.set(key,batch())
   const q=districts.get(key)
   let h=-Infinity,bottom=Infinity
   for(let a=-4;a<=4;a+=4)for(let b=-3;b<=3;b+=3){
     const y=ground(x+a,d+b)
     h=max(h,y);bottom=min(bottom,y)
   }
   const base=limit(ground(x,d)-.25,h-3.4,bottom+5.8)

   chalet(q,x,base,-d-r.start,region,style,landmark,back,base-bottom)
   if(!back&&d<r.distance){
     const xx=x-side*(landmark?7.1:5.86),dd=d-3.9
     q.fir(xx,ground(xx,dd)-.32,-dd-r.start,4.35+(style%4)*.44,style*12+42)
   }
 }
 for(const [key,q] of districts)drawSector(q,key*58-7,key*58+65)
 const stock=[false,true].map(loaded=>{
   const q=batch()
   carrier(q,accent,loaded)
   return q.mesh(propsMat)
 })
 for(const {a,b,A,B} of lifts){
   const q=batch(),dx=B-A,dz=a-b,span=hypot(dx,dz),ux=dx/span,uz=dz/span
   const left=-uz,right=ux,spacing=2.15
   const az=-a-r.start,bz=-b-r.start
   const footA=ground(A,a),footB=ground(B,b)
   let ya=footA+8.35,yb=footB+8.35
   // Follow ridge lines while leaving room for the skiers, suspension and sag.
   let raise=0
   for(let i=1;i<=17;i++){
     const t=i/18
     for(const side of [-1,1]){
       const x=A+dx*t+side*left*spacing,d=a-dz*t-side*right*spacing
       raise=max(raise,ground(x,d)+8.25-(ya*(1-t)+yb*t-5*t*(1-t)))
     }
   }
   ya+=raise;yb+=raise
   const point=(t,offset)=>[A+t*dx+offset*left,ya+t*(yb-ya)-5*t*(1-t),az+t*dz+offset*right]
   // Sample once and interpolate the same polyline for cable and chairs.
   const segments=16
   const ropes=[-1,1].map(side=>{
     const line=Array.from({length:segments+1},(_,i)=>point(i/segments,spacing*side))
     for(let i=0;i<segments;i++)link(q,line[i],line[i+1],.063,dark)
     return line
   })
   for(let end=0;end<2;end++){
     const x=end?B:A,y=end?yb:ya,z=end?bz:az
     const sign=end?1:-1
     const p=(side,h,s)=>[x+left*side+ux*s,y+h,z+right*side+uz*s]
     // Padded concrete foundations and portal supports.
     for(const side of [-1,1]){
       const [xx,,zz]=p(side*3,0,0)
       const low=ground(xx,-zz-r.start)-1.4
       q.box(xx,(low+y)/2-.33,zz,.46,max(1,y-low-.56),.46,iron)
       q.box(xx,low+1.75,zz,.95,3.7,.95,accent)
       q.box(xx,low+3.65,zz,.98,.18,.98,snow)
       link(q,p(side*3,-2.9,0),p(side*1.4,-.48,0),.15,steel)
       link(q,p(side*spacing,0,-1.35),p(side*spacing,0,1.35),.105,iron)
     }
     link(q,p(-3.42,-.34,0),p(3.42,-.34,0),.245,iron)
     const hood=(h,w,depth,c)=>{
       for(const side of [-1,1]){
         q.quad(p(-w,h,depth*side),p(w,h,depth*side),p(w,h+.63,depth*side),p(-w,h+.63,depth*side),c,side>0?.79:1)
         q.quad(p(side*w,h,-depth),p(side*w,h,depth),p(side*w,h+.63,depth),p(side*w,h+.63,-depth),c,side<0?1:.78)
       }
       q.quad(p(-w,h+.63,-depth),p(w,h+.63,-depth),p(w,h+.63,depth),p(-w,h+.63,depth),snow)
     }
     hood(-.13,3.6,2.85,accent);hood(.47,3.16,2.54,0x2e5775)
     q.box(x,y+1.16,z,.49,.37,.49,gold)
     // Windowed control room tucked behind the loading zone.
     const roomX=x+sign*ux*3.65,roomZ=z+sign*uz*3.65
     const fy=ground(roomX,-roomZ-r.start)
     q.box(roomX,fy+.07,roomZ,4.56,4.75,3.72,iron)
     q.box(roomX,fy+2.51,roomZ,4.68,1.4,3.75,0x6bbce0)
     for(const side of [-1,1])q.box(roomX+side*1.06,fy+2.51,roomZ,0.12,1.5,3.82,iron)
     q.box(roomX,fy+3.26,roomZ,4.96,.48,4.19,accent)
     q.box(roomX,fy+3.61,roomZ,5.17,.31,4.27,snow)
     for(let j=0;j<12;j++){
       const bend=i=>p(-spacing*sign*cos(i*PI/12),0,spacing*sign*sin(i*PI/12))
       link(q,bend(j),bend(j+1),.064,dark)
     }
   }
   drawSector(q,a-8,b+8)
   const length=2*span+2*PI*spacing,count=max(9,Math.round(length/15.3))
   const seats=Array.from({length:count},(_,idx)=>{
     const seat=stock[idx%3?1:0].clone()
     seat.visible=false
     scene.add(seat)
     return seat
   })
   const angle=Math.atan2(ux,uz)
   function travel(time,d){
     const uturn=PI*spacing
     for(let i=0;i<count;i++){
       const seat=seats[i],s=(i*length/count+time*4.28+span*.33)%length
       let px,py,pz,yaw
       if(s<span||s>=span+uturn&&s<2*span+uturn){
         const down=s<span
         const units=(down?s/span:1-(s-span-uturn)/span)*segments
         const k=min(segments-1,Math.floor(units)),f=units-k
         const line=ropes[down?0:1],p=line[k],next=line[k+1]
         px=p[0]+f*(next[0]-p[0]);py=p[1]+f*(next[1]-p[1]);pz=p[2]+f*(next[2]-p[2])
         yaw=angle+(down?0:PI)
       }else{
         const end=s<2*span+uturn,sgn=end?1:-1
         const t=(end?s-span:s-2*span-uturn)/spacing
         const u=sgn*spacing*sin(t),v=-sgn*spacing*cos(t)
         px=(end?B:A)+u*ux+v*left;py=end?yb:ya;pz=(end?bz:az)+u*uz+v*right
         yaw=angle-t+(end?0:PI)
       }
       const depth=-pz-r.start
       seat.visible=depth>=d-7&&depth<=d+135
       if(seat.visible){
         seat.position.set(px,py,pz)
         seat.rotation.set(.017*sin(i*2.36+time*1.8),yaw,.021*sin(time*1.46+i),'YXZ')
       }
     }
   }
   trains.push({a,b,travel,seats,active:false})
 }
 const update=(time,d)=>{
   for(const {mesh,lo,hi} of layers)mesh.visible=d+155>=lo&&d-12<=hi
   for(const t of trains){
     if(t.a<d+143&&t.b>d-12){t.travel(time,d);t.active=true}
     else if(t.active){t.active=false;for(const seat of t.seats)seat.visible=false}
   }
 }
 update(0,0)
 return update
}
