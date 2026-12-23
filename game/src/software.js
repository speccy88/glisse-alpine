// Alternate rasterizer for embedded previews with no GPU APIs. Reuses the live
// Three.js camera, animated meshes, particles and exact simulation field.
export function softwareRenderer(T){
 const domElement=document.createElement('canvas'),ctx=domElement.getContext('2d',{alpha:true})
 const cameraMatrix=new T.Matrix4(),projection=new T.Matrix4(),instance=new T.Matrix4(),model=new T.Matrix4(),normal=new T.Matrix3()
 let w=0,h=0,img,pixels,depth,xs,ys,zs,luminance,fog,quality=1
 const lut=Uint8Array.from({length:4096},(_,i)=>Math.round(255*Math.min(1,i<13?12.92*i/4095:1.055*(i/4095)**(1/2.4)-.055)))
 const channel=x=>lut[Math.max(0,Math.min(4095,Math.floor(x*4095)))]
 const {min,max,ceil,floor,abs}=Math
 function setSize(width,height){
  let ratio=min(1.6,Math.sqrt(890000/(width*height)))*quality
  w=domElement.width=Math.ceil(width*ratio);h=domElement.height=Math.ceil(height*ratio)
  img=ctx.createImageData(w,h)
  pixels=new Uint32Array(img.data.buffer);depth=new Float32Array(w*h)
 }
 function tri(a,b,c,color,alpha){
  const ax=xs[a],bx=xs[b],cx=xs[c],ay=ys[a],by=ys[b],cy=ys[c]
  const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
  if(abs(area)<.075)return
  const aZ=zs[a],bZ=zs[b],cZ=zs[c]
  const dzdx=((bZ-aZ)*(cy-ay)-(cZ-aZ)*(by-ay))/area
  const dzdy=((cZ-aZ)*(bx-ax)-(bZ-aZ)*(cx-ax))/area
  let lx=ax,ly=ay,mx=bx,my=by,hx=cx,hy=cy,t
  if(ly>my){t=ly;ly=my;my=t;t=lx;lx=mx;mx=t}
  if(my>hy){t=my;my=hy;hy=t;t=mx;mx=hx;hx=t}
  if(ly>my){t=ly;ly=my;my=t;t=lx;lx=mx;mx=t}
  const slope1=(hx-lx)/(hy-ly),slope2=(mx-lx)/(my-ly),slope3=(hx-mx)/(hy-my)
  const end=min(h,ceil(hy))
  for(let y=max(0,ceil(ly));y<end;y++){
    const p=lx+slope1*(y-ly),q=y<my?lx+slope2*(y-ly):mx+slope3*(y-my)
    let x=max(0,ceil(min(p,q))),right=min(w,ceil(max(p,q)))
    let val=aZ+dzdy*(y-ay)+dzdx*(x-ax),offset=y*w+x
    for(;x<right;x++,offset++,val+=dzdx){
     if(val<=depth[offset])continue
     if(alpha===1){depth[offset]=val;pixels[offset]=color}
     else{
      const prev=pixels[offset],v=1-alpha
      pixels[offset]=(0xff000000|((prev&255)*v+(color&255)*alpha)|((((prev>>>8)&255)*v+((color>>>8)&255)*alpha)<<8)|((((prev>>>16)&255)*v+((color>>>16)&255)*alpha)<<16))
     }
    }
  }
 }
 function draw(o,mat){
  const g=o.geometry, count=g.attributes.position.count
  if(!count)return
  const material=Array.isArray(o.material)?o.material[0]:o.material
  const pos=g.attributes.position.array,normals=g.attributes.normal?.array,col=g.attributes.color?.array
  const m=projection.multiplyMatrices(cameraMatrix,mat).elements
  const lambert=material.isMeshLambertMaterial
  const nm=normal.getNormalMatrix(mat).elements
  if(!xs||count>xs.length){
   xs=new Float32Array(count);ys=new Float32Array(count);zs=new Float32Array(count);luminance=new Float32Array(count)
  }
  let onScreen=false
  const xa=-.49*nm[0]+.78*nm[1]+.39*nm[2],ya=-.49*nm[3]+.78*nm[4]+.39*nm[5],za=-.49*nm[6]+.78*nm[7]+.39*nm[8]
  for(let j=0,i=0;j<count;j++,i+=3){
   const x=pos[i],y=pos[i+1],z=pos[i+2]
   const camZ=m[3]*x+m[7]*y+m[11]*z+m[15]
   if(camZ<.08||camZ>154){zs[j]=0;continue}
   const inv=zs[j]=1/camZ
   xs[j]=w*.5*(1+(m[0]*x+m[4]*y+m[8]*z+m[12])*inv)
   ys[j]=h*.5*(1-(m[1]*x+m[5]*y+m[9]*z+m[13])*inv)
   if(lambert)luminance[j]=.56+.62*max(0,xa*normals[i]+ya*normals[i+1]+za*normals[i+2])
   onScreen=true
  }
  if(!onScreen)return
  const ids=g.index?.array,end=min(g.drawRange.count,ids?ids.length:count)
  const isShadow=material.transparent&&material.map
  const color=material.color
  for(let i=0;i<end;i+=3){
   const a=ids?ids[i]:i,b=ids?ids[i+1]:i+1,c=ids?ids[i+2]:i+2
   if(!zs[a]||!zs[b]||!zs[c])continue
   if((xs[a]<0&&xs[b]<0&&xs[c]<0)||(xs[a]>w&&xs[b]>w&&xs[c]>w)||(ys[a]<0&&ys[b]<0&&ys[c]<0)||(ys[a]>h&&ys[b]>h&&ys[c]>h))continue
   let k=lambert?(luminance[a]+luminance[b]+luminance[c])/3:1
   const f=min(1,max(0,(3/(zs[a]+zs[b]+zs[c])-44)/102))
   k*=1-f
   let r,g,bv
   if(col){
    k/=3
    r=k*(col[3*a]+col[3*b]+col[3*c]);g=k*(col[3*a+1]+col[3*b+1]+col[3*c+1]);bv=k*(col[3*a+2]+col[3*b+2]+col[3*c+2])
   }else{
    const tint=Array.isArray(o.material)&&i>=o.geometry.groups[0].count?o.material[1].color:color
    r=tint.r*k;g=tint.g*k;bv=tint.b*k
   }
   const fill=0xff000000|(channel(bv+f*fog.b)<<16)|(channel(g+f*fog.g)<<8)|channel(r+f*fog.r)
   tri(a,b,c,fill,material.opacity*(isShadow?.36:1))
  }
 }
 function render(scene,camera){
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)
  cameraMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  depth.fill(0);pixels.fill(0);fog=scene.fog.color
  const transparent=[]
  scene.traverseVisible(o=>{
   if(!o.isMesh)return
   if(o.isInstancedMesh){
     for(let j=0;j<o.count;j++){o.getMatrixAt(j,instance);draw(o,model.multiplyMatrices(o.matrixWorld,instance))}
   }else if(o.material.transparent)transparent.push(o)
   else if(o.material.map?.image?.width!==512||o.material.map?.image?.height!==112)draw(o,o.matrixWorld)
  })
  for(const o of transparent)draw(o,o.matrixWorld)
  ctx.putImageData(img,0,0)
 }
 return {domElement,setSize,render,backend:{software:true},setPixelRatio(r){quality=clampQuality(r)},dispose(){},setClearColor(){}}
 function clampQuality(r){return max(.68,min(1,r))}
}
