// Independent, non-contact skiers. Their motions are sampled at race time, so
// changing resolution or pausing will not advance the pack relative to the rider.
export function addSkiers({T,scene,r,rawY,batch,propsMat,flat}) {
  const {abs,atan2,cos,sin,min,max,PI,exp}=Math
  const clamp=(v,a,b)=>max(a,min(b,v))
  const smooth=t=>{ t=clamp(t,0,1); return t*t*(3-2*t) }
  const TAU=PI*2, midnight=0x162744,boots=0x213651,rim=0x0c1931,snow=0xf9feff
  const palettes=[
    [0xee253e,0xffc521,0x1a4378,0x33d8fe],
    [0x164cc7,0x77fceb,0x16274f,0xff6634],
    [0xff7926,0x143b73,0x12345a,0xffca1f],
    [0x814be8,0xffdb21,0x331e73,0xff488a],
    [0x00b393,0xe6fa47,0x153753,0xff405e],
    [0xf92c80,0x5bf4ec,0x47255d,0x354bcf],
    [0x2b82dd,0xf63836,0x0b285b,0xffd134],
    [0xeab400,0x982b64,0x2f2450,0xff5b39]
  ]
  // Stack elliptical cross-sections. Vertex winding points outwards.
  function shells(m,sections,n=8){
    let prev
    for(const [x,y,z,w,l,fill] of sections){
      const ring=[]
      for(let i=0;i<n;i++)ring.push([x+w*cos(TAU*i/n),y,z+l*sin(TAU*i/n)])
      if(prev)for(let i=0;i<n;i++){
        const k=(i+1)%n
        m.quad(prev[i],ring[i],ring[k],prev[k],fill)
      }
      prev=ring
    }
  }
  function tube(m,a,b,r1,r2,col,n=6){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const axis=new T.Vector3(x,y,z).normalize()
    const side=new T.Vector3().crossVectors(axis,abs(axis.y)>.95?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
    const up=new T.Vector3().crossVectors(axis,side)
    const p=[],q=[]
    for(let j=0;j<n;j++){
      const d=side.clone().multiplyScalar(cos(TAU*j/n)).addScaledVector(up,sin(TAU*j/n)).toArray()
      p.push(d.map((v,i)=>a[i]+r1*v));q.push(d.map((v,i)=>b[i]+r2*v))
    }
    for(let j=0;j<n;j++){
      const k=(j+1)%n
      m.quad(p[j],p[k],q[k],q[j],col)
    }
  }
  const shadeGeo=new T.CircleGeometry(.5,12)
  const shadeMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0x416897,opacity:.35,side:T.DoubleSide})
  function model(id){
    const [jacket,trim,pants,hat]=palettes[id]
    const root=new T.Group(),m=batch()
    root.name='Skieur '+(id+1)
    // Coats gather at the hips and slope forward to the shoulders.
    shells(m,[
      [0,-.09,.06,.03,.025,pants],[0,-.065,.05,.224,.16,pants],
      [0,.012,.035,.229,.17,midnight],[0,.086,.02,.225,.161,trim],
      [0,.29,-.062,.256,.183,jacket],[0,.425,-.113,.281,.171,jacket],
      [0,.498,-.142,.20,.145,jacket],[0,.53,-.145,.132,.12,trim],
      [0,.555,-.145,.01,.01,midnight]
    ],10)
    // Contrasting racing bib and two chevrons across the back of the jacket.
    const badge=(s,y,z,w,h,tint)=>m.quad([0,y,z],[s*w,y+.075,z-.045],[s*w,y+.075+h,z-.045-h*.4],[0,y+h,z-h*.4],tint)
    for(const s of [-1,1]){
      badge(s,.176,.17,.192,.073,snow)
      badge(s,.272,.133,.192,.076,trim)
    }
    shells(m,[
      [0,.457,-.164,.114,.142,midnight],[0,.561,-.177,.152,.178,midnight],
      [0,.635,-.195,.186,.2,midnight],[0,.683,-.195,.205,.212,hat],
      [0,.748,-.195,.204,.217,rim],[0,.818,-.19,.187,.193,hat],
      [0,.883,-.18,.133,.142,hat],[0,.916,-.175,.046,.051,hat],
      [0,.924,-.175,0,0,snow]
    ],10)
    m.box(0,.705,.022,.095,.044,.023,snow)
    m.box(0,.673,-.39,.323,.127,.065,rim)
    m.box(0,.676,-.426,.287,.087,.025,0x20b8fa)
    m.box(.02,.699,-.44,.194,.015,.013,0xb2ffff)
    for(const s of [-1,1]){
      m.box(.18*s,.667,-.20,.046,.134,.133,midnight)
      m.box(.193*s,.705,-.27,.034,.074,.09,trim)
      const shoulder=[s*.211,.399,-.133],elbow=[s*.385,.166,-.027],hand=[s*.461,.114,-.324]
      tube(m,shoulder,elbow,.119,.089,jacket)
      tube(m,elbow,hand,.093,.069,trim)
      tube(m,[s*.416,.14,-.147],hand,.091,.072,jacket)
      m.box(...hand,.139,.142,.148,midnight)
      m.box(s*.46,.16,-.322,.135,.043,.156,hat)
      // Pole grips, graphite shafts and visible snow baskets.
      tube(m,[s*.456,.234,-.412],[s*.49,-.015,-.198],.028,.028,rim,5)
      tube(m,hand,[s*.715,-.73,.834],.017,.012,midnight,5)
      tube(m,[s*.665,-.57,.615],[s*.715,-.73,.834],.019,.014,trim,5)
      tube(m,[s*.701,-.685,.77],[s*.705,-.7,.79],.062,.06,rim,7)
    }
    const torso=m.mesh(propsMat)
    root.add(torso)
    const legs=[]
    for(const s of [-1,1]){
      const l=batch()
      // Single bent leg and separate left/right mounting and ski profile.
      tube(l,[0,.856,.067],[s*.038,.496,-.211],.109,.098,pants,7)
      tube(l,[s*.038,.52,-.208],[0,.174,.006],.097,.073,pants,7)
      tube(l,[s*.028,.408,-.139],[s*.023,.35,-.102],.097,.092,trim,7)
      l.box(0,.216,-.029,.166,.245,.184,boots)
      l.box(0,.155,-.058,.171,.065,.257,hat)
      l.box(0,.077,0,.176,.069,.372,midnight)
      l.box(0,.04,0,.133,.054,1.66,rim)
      l.box(0,.064,.532,.133,.018,.595,jacket)
      l.box(0,.067,.676,.137,.021,.105,trim)
      l.box(0,.067,.794,.137,.021,.037,snow)
      l.box(0,.063,-.52,.134,.016,.606,trim)
      l.quad([-.066,.064,-.83],[.066,.064,-.83],[.056,.143,-.991],[-.056,.143,-.991],hat)
      l.quad([-.066,.039,.814],[.066,.039,.814],[.061,.084,.867],[-.061,.084,.867],hat)
      const leg=l.mesh(propsMat)
      root.add(leg);legs.push(leg)
    }
    // Distant skiers are represented by one mesh, with no moving parts.
    const far=batch()
    far.box(0,.52,0,.29,.98,.24,pants)
    far.box(0,1.115,-.1,.48,.613,.35,jacket)
    far.box(0,1.201,.076,.46,.13,.04,trim)
    far.box(0,1.59,-.155,.37,.364,.378,hat)
    for(const s of [-1,1]){
      far.box(.18*s,.05,0,.122,.076,1.56,midnight)
      tube(far,[.174*s,1.33,-.19],[.455*s,.94,-.16],.116,.063,jacket,4)
    }
    const distant=far.mesh(propsMat),shadow=new T.Mesh(shadeGeo,shadeMat)
    shadow.rotation.x=-PI/2
    shadow.position.set(.129,.005,.06)
    shadow.scale.set(1.24,1.75,1)
    root.add(shadow,distant);scene.add(root)
    return {root,legs,torso,shadow,distant,id:null,dx:0,last:0,side:0}
  }
  const pool=palettes.map((_,i)=>model((i+(r.index||0))%palettes.length))
  const blockers=new Map()
  for(const {position:[x,,z]} of r.rocks||[]){
    const d=-z-r.start
    for(let k=Math.floor((d-14)/12);k<=Math.floor((d+14)/12);k++){
      if(!blockers.has(k))blockers.set(k,[])
      blockers.get(k).push({x,d})
    }
  }
  const cap=d=>clamp(d,0,r.distance)
  const baseline=(id,d)=>{
    const dist=cap(d),center=r.center(dist),half=r.half(dist)
    const bounds=r.bounds?r.bounds(dist):[center-half,center+half]
    const edge=max(1,min(1.9,.22*half))
    const lo=max(center-half,bounds[0])+edge,hi=min(center+half,bounds[1])-edge
    if(hi<=lo)return center
    const bias=id%2===0?1:-1
    const wave=sin((d-3.5)/(9.9+cos(id)*1.4)+id*.94)
    const preferred=center+bias*min(6.35,half*.73)*(.332+.615*wave)
    return clamp(preferred,lo,hi)
  }
  function corridor(d){
    const t=cap(d),axis=r.center(t),lim=max(.5,r.half(t)-1.04)
    const [left,right]=r.bounds?r.bounds(t):[axis-lim-1,axis+lim+1]
    return [max(axis-lim,left+.91),min(axis+lim,right-.91)]
  }
  // Choose the passing side at the obstacle's station, independently of the
  // current turn, then interpolate towards it over the previous twelve metres.
  function lane(id,d){
    let x=baseline(id,d)
    const near=blockers.get(Math.floor(d/12))
    if(!near)return x
    let weight=0,shift=0,dominant=0
    for(const b of near){
      const q=smooth((13-abs(b.d-d))/9.4)
      if(q<=0)continue
      const at=baseline(id,b.d)
      if(abs(at-b.x)>4.65)continue
      const [lo,hi]=corridor(b.d)
      let goal=at,best=Infinity
      for(const c of near){
        if(abs(c.d-b.d)>4.2)continue
        for(const side of [-1,1]){
          const test=c.x+2.34*side
          if(test<lo||test>hi)continue
          let penalty=abs(test-at)
          for(const v of near){
            if(abs(v.d-b.d)<4.2&&abs(test-v.x)<2.06)penalty+=20
          }
          if(penalty<best){best=penalty;goal=test}
        }
      }
      const priority=q*smooth((4.65-abs(at-b.x))/2.1)
      weight+=priority;shift+=priority*goal;dominant=max(dominant,priority)
    }
    if(weight)x+=(shift/weight-x)*dominant
    return x
  }
  function path(id,d){
    return (lane(id,d-1.8)+lane(id,d)*2+lane(id,d+1.8))*.25
  }
  const spacing=29,speed=9.3+((r.index||0)%4)*.57
  function update(time,d){
    const base=time*speed
    const first=Math.floor((d-base-30)/spacing)
    for(const skier of pool)skier.root.visible=false
    for(let id=first;id<first+pool.length;id++){
      const i=((id%pool.length)+pool.length)%pool.length
      const offset=[11.5,-5,-2,1,4,-3,-4,2][i]
      const sd=id*spacing+offset+base+1.16*(sin(time*.85+id)-sin(id)),gap=sd-d
      if(gap< -4.75||gap>143||sd>r.distance+25)continue
      const skier=pool[i],{root,legs,torso,shadow,distant}=skier
      const dd=cap(sd)
      const [lo,hi]=corridor(dd)
      const fixed=path(id,sd)
      const fresh=skier.id!==id||time<skier.last||time-skier.last>.5
      const dt=fresh?0:time-skier.last
      if(fresh){skier.side=0;skier.dx=0;skier.id=id}
      const delta=fixed-r.x
      const clear=smooth((15-abs(gap))/10)
      // Choose a side once on approach, then give the player and follow
      // camera a wide berth until they have passed.
      if(clear===0)skier.side=0
      else if(!skier.side){
        skier.side=delta>=0?1:-1
        if(r.x+2.7>hi)skier.side=-1
        if(r.x-2.7<lo)skier.side=1
        // Predict conflicts when a pass and an obstacle coincide.
        for(const b of blockers.get(Math.floor(sd/12))||[]){
          const margin=lane(id,b.d)>b.x?1:-1
          if(b.d>sd-2&&b.d<sd+13&&margin*(r.x-b.x)<4.9)skier.side=margin
        }
      }
      const avoid=skier.side*max(0,3.03-delta*skier.side)*clear
      const dx=skier.dx
      skier.dx+=(avoid-skier.dx)*(fresh?1:1-exp(-dt*12))
      skier.last=time
      let x=clamp(fixed+skier.dx,lo,hi)
      if(gap<3&&abs(x-r.x)<1.68){
        const s=skier.side||Math.sign(x-r.x)||1
        x=clamp(x+s*max(0,1.68-s*(x-r.x))*smooth((3-gap)/1.4),lo,hi)
      }
      for(const b of blockers.get(Math.floor(sd/12))||[]){
        const approach=sd>b.d?smooth((3.7-(sd-b.d))/2.4):smooth((8-(b.d-sd))/5.6)
        if(approach){
          const side=lane(id,b.d)>b.x?1:-1
          const delta=(x-b.x)*side
          x=clamp(x+side*max(0,2.15-delta)*approach,lo,hi)
        }
      }
      if(!fresh)x=clamp(x,root.position.x-dt*12,root.position.x+dt*12)
      const past=path(id,sd-1.65),ahead=path(id,sd+1.65)
      const bend=clamp((ahead-past)/3.3+(dt?(skier.dx-dx)/(dt*speed):0),-.91,.91)
      const bank=clamp((ahead+past-2*fixed)*3.6,-1,1)
      const sy=(u,v)=>rawY(u,cap(v))-.15*(v-cap(v))
      const ground=sy(x,sd),slope=atan2(sy(x,sd+.75)-sy(x,sd-.75),1.5)
      const roll=atan2(sy(x+.55,sd)-sy(x-.55,sd),1.10)
      const angle=-Math.atan(bend)
      root.visible=true
      root.position.set(x,ground+.061,-sd-r.start)
      root.rotation.set(clamp(slope,-.8,.67),0,clamp(roll,-.65,.65),'ZXY')
      root.rotateY(angle)
      const close=gap<42
      distant.visible=!close;torso.visible=shadow.visible=close
      legs[0].visible=legs[1].visible=close
      if(!close)continue
      const phase=time*4.14+id,compression=.022*cos(phase)+.051*abs(bank)
      const lean=.32*bank+.065*bend
      torso.position.set(.165*bank,.849-compression,.014)
      torso.rotation.set(-.043-.05*sin(phase),.093*bend,-lean,'YXZ')
      for(let j=0;j<2;j++){
        const s=j===0?-1:1,leg=legs[j]
        leg.position.set(s*(.168+.05*abs(bank)),0,.116*bank*s)
        leg.rotation.set(0,s*.018,-bank*.185)
        leg.scale.y=1-compression
      }
    }
  }
  update(0,0)
  return update
}
