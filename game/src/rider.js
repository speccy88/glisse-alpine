// Model in metres. Origin at the base of the board, facing down -Z.
// Each rigid part is baked into a single vertex-coloured indexed mesh.
export function makeRider(THREE,suit=0) {
  const dyes=[
    [0x009aab,0x1ec5c1,0x096279,0x00778c,0xffb919],
    [0x5640d0,0xa384ff,0x391792,0x3935ae,0xff5fc8],
    [0x0a9e5d,0x67efb5,0x006049,0x007446,0x36eed4],
    [0xed4261,0xff9c95,0x951a3e,0xad2143,0xff4088],
    [0x2547b4,0x3abadf,0x0c286e,0x104db5,0x05d3ff],
    [0xfca51a,0xffe67c,0xa54b04,0xea7311,0xffed75]
  ]
  const [teal,sky,pine,blue,gold]=dyes[suit]||dyes[0]
  const T = THREE, V = T.Vector3, {sin, cos, PI, max, min} = Math
  const group = new T.Group()
  const material = new T.MeshLambertMaterial({vertexColors:true})
  const russet=0xed6222, peach=0xffa438, toast=0x8d3024, cream=0xffebca,
    cocoa=0x55272b, ink=0x151933, pants=0x282944, slate=0x414661,
    red=0xf43a18, coral=0xff6329, wine=0xb51d16
  const meshOf = (p, c, idx, n) => {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    g.setIndex(idx)
    if(n) g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
    else g.computeVertexNormals()
    return new T.Mesh(g,material)
  }
  // Compact geometry builder, including parts with curved profiles.
  function part(parent,x=0,y=0,z=0) {
    const p=[], n=[], c=[], idx=[]
    function add(g, color, pos, scale, rot) {
      const q=rot && rot.isQuaternion ? rot : new T.Quaternion().setFromEuler(new T.Euler(...(rot||[0,0,0])))
      const mat = new T.Matrix4().compose(new V(...pos),q,new V(...scale))
      const normalMat=new T.Matrix3().getNormalMatrix(mat)
      const v=new V(), normal=new V(), tint=new T.Color(color), offset=p.length/3
      const {position:points,normal:normals}=g.attributes
      for(let i=0;i<points.count;i++) {
        v.fromBufferAttribute(points,i).applyMatrix4(mat)
        normal.fromBufferAttribute(normals,i).applyNormalMatrix(normalMat)
        p.push(v.x,v.y,v.z)
        n.push(normal.x,normal.y,normal.z)
        const a=.88+.12*normal.y
        c.push(tint.r*a,tint.g*a,tint.b*a)
      }
      for(let i=0;i<(g.index?.count||points.count);i++) idx.push(offset+(g.index ? g.index.getX(i) : i))
      g.dispose()
    }
    const orb=(color,pos,scale,rot,h=10,v=7)=>add(new T.SphereGeometry(1,h,v),color,pos,scale,rot)
    const box=(color,pos,scale,rot)=>add(new T.BoxGeometry(1,1,1),color,pos,scale,rot)
    const link=(color,start,end,r0,r1=r0,m=10)=>{
      const a=new V(...start),b=new V(...end),vec=b.clone().sub(a)
      const q=new T.Quaternion().setFromUnitVectors(new V(0,1,0),vec.clone().normalize())
      add(new T.CylinderGeometry(r1,r0,vec.length(),m),color,a.lerp(b,.5).toArray(),[1,1,1],q)
    }
    const ring=(color,pos,scale,width,rot=[PI/2,0,0])=>{
      add(new T.TorusGeometry(1,width,6,24),color,pos,scale,rot)
    }
    function bake(){
      const mesh=meshOf(p,c,idx,n)
      mesh.position.set(x,y,z)
      parent.add(mesh)
      return mesh
    }
    return {add,orb,box,link,ring,bake}
  }

  // The upturned tips, dark edge, yellow deck and base are a continuous loft.
  const b=part(group)
  const rows=[-1.11,-1.075,-1.02,-.95,-.86,-.70,-.5,0,.5,.70,.86,.95,1.02,1.075,1.11]
  const deck=[]
  const deckIndex=[]
  for(let j=0;j<rows.length;j++) {
    const z=rows[j], d=Math.abs(z)
    const w=(.210+.035*d*d)*Math.sqrt(max(.004,1-(max(0,d-.9)/.21)**2))
    const y=max(0,d-.72)**2*1.05+.008
    for(const [x,h] of [[-w,0],[w,0],[w,.018],[w,.050],[-w,.050],[-w,.018]]) deck.push(x,y+h,z)
    if(!j) continue
    for(let i=0;i<6;i++) {
      const lo=(j-1)*6+i,hi=(j-1)*6+(i+1)%6
      deckIndex.push(lo,hi,lo+6,hi,hi+6,lo+6)
    }
  }
  const last=(rows.length-1)*6
  deckIndex.push(0,4,3,0,3,1,last,last+1,last+3,last,last+3,last+4)
  function deckMesh(indices,col) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(deck,3))
    geo.setIndex(indices)
    const soup=geo.toNonIndexed()
    soup.computeVertexNormals()
    b.add(soup,col,[0,0,0],[1,1,1])
  }
  const edge=[],base=[],top=[]
  for(let i=0;i<deckIndex.length;i+=6){
    const side=i>=(rows.length-1)*36?3:(i/6)%6
    const array=side===1||side===5?edge:side===0?base:top
    array.push(...deckIndex.slice(i,i+6))
  }
  deckMesh(top,gold); deckMesh(edge,ink); deckMesh(base,0xff7500)
  for(const s of [-1,1]){
    for(const dz of [0,.078]) b.box(cream,[.015,.058,s*(.65+dz)],[.35,.008,.045],[0,s*.24,0])
    const z=.424*s, yaw=.28*s
    // Boots, bindings, straps and cuffs
    b.orb(ink,[.031,.112,z],[.232,.068,.156],[0,yaw,0])
    b.orb(slate,[.066,.168,z],[.184,.098,.137],[0,yaw,0])
    b.orb(ink,[0,.218,z],[.14,.144,.126],[0,yaw,0])
    b.box(gold,[.072,.219,z],[.060,.076,.274],[0,yaw,0])
    b.box(ink,[-.128,.20,z],[.054,.238,.242],[0,yaw,-.22])
    b.orb(pants,[.034,.348,z],[.135,.187,.144],[.19*s,0,-.29])
    b.ring(slate,[.005,.278,z],[.123,.131,.107],.112)
  }
  const board=b.bake()
  const body=part(board,0,.57,0)
  for(const sign of [-1,1]) {
    body.orb(pants,[.053,-.057,sign*.272],[.172,.170,.257],[sign*.34,0,0])
    body.orb(slate,[.086,-.101,sign*.420],[.157,.139,.126])
  }
  body.orb(ink,[0,.02,0],[.272,.193,.264])
  body.orb(pine,[0,.178,0],[.325,.245,.302],null,14,9)
  body.orb(blue,[0,.247,0],[.330,.240,.315],null,14,9)
  body.orb(teal,[0,.361,0],[.316,.232,.309],null,14,9)
  body.orb(teal,[0,.446,0],[.350,.170,.263],null,14,9)
  body.link(pine,[0,.117,-.285],[0,.457,-.29],.020)
  body.box(cream,[0,.392,-.309],[.023,.065,.026])
  // Padded hood and contrast seam at the back of the jacket.
  body.orb(pine,[0,.391,.229],[.316,.179,.161],[.27,0,0],16)
  body.orb(blue,[0,.431,.240],[.315,.158,.163],[.28,0,0],16)
  body.ring(sky,[0,.479,.208],[.312,.215,.195],.114,[1.32,0,0])
  body.orb(wine,[0,.512,0],[.372,.117,.356],null,16)
  body.ring(red,[0,.550,0],[.332,.320,.33],.208,[1.6,.056,.030])
  body.ring(coral,[0,.592,0],[.330,.316,.304],.119,[1.6,.056,.030])
  body.orb(red,[.213,.535,.217],[.129,.112,.118])
  const torso=body.bake()
  const arms=[]
  for(const s of [-1,1]) {
    const a=part(torso,.257*s,.405,0)
    a.orb(blue,[.134*s,0,0],[.234,.141,.147])
    a.orb(teal,[.258*s,-.018,0],[.172,.130,.135])
    a.orb(teal,[.373*s,-.032,0],[.158,.117,.123])
    a.link(pine,[.434*s,-.032,0],[.506*s,-.032,0],.114,.094)
    a.link(sky,[.458*s,-.032,0],[.481*s,-.032,0],.109,.106)
    a.orb(ink,[.542*s,-.051,0],[.121,.091,.098])
    a.orb(pants,[.629*s,-.073,0],[.092,.073,.100])
    a.orb(ink,[.583*s,-.079,-.079],[.071,.046,.061])
    arms.push(a.bake())
  }
  const headPart=part(torso,0,.847,-.022)
  const h=headPart
  h.orb(russet,[0,0,0],[.461,.373,.398],null,22,15)
  for(const s of [-1,1]) {
    // Rounded triangular ears with light trims.
    const tilt=[0,0,-s*.606]
    h.orb(cream,[s*.339,.237,.020],[.150,.218,.108],tilt,12,8)
    h.orb(toast,[s*.331,.231,.055],[.128,.197,.097],tilt,12,8)
    h.orb(cocoa,[s*.354,.248,-.020],[.104,.151,.078],tilt)
    h.orb(toast,[s*.352,.233,-.059],[.071,.096,.047],tilt)
    h.orb(cream,[s*.351,-.083,-.043],[.150,.141,.235],[0,s*.173,-s*.48],12,9)
    h.orb(russet,[s*.346,-.113,-.034],[.143,.112,.212],[0,s*.173,-s*.48])
    h.orb(cream,[s*.393,-.058,-.126],[.119,.054,.16],[0,s*.132,-s*.28])
    h.orb(cream,[s*.351,-.086,-.187],[.111,.107,.096])
    h.orb(toast,[s*.166,-.067,-.322],[.141,.142,.055],[0,-s*.47,-s*.21])
    h.orb(cream,[s*.194,.052,-.347],[.096,.041,.048],[0,-s*.49,s*.31])
    h.orb(ink,[s*.158,-.056,-.375],[.053,.068,.035],[0,-s*.33,0])
    h.orb(0xfffafa,[s*.155-.012,-.034,-.406],[.015,.016,.010])
  }
  h.orb(cream,[0,-.162,-.271],[.255,.189,.142],null,14,10)
  h.orb(cocoa,[0,-.200,-.391],[.103,.073,.021])
  h.orb(0xfd6760,[0,-.225,-.402],[.061,.034,.015])
  for(const s of [-1,1]) h.orb(cream,[s*.061,-.132,-.392],[.091,.061,.060])
  h.orb(ink,[0,-.103,-.435],[.058,.039,.044])
  // Wrapped goggle strap with an enamel clasp and inset sky-blue lenses.
  h.ring(ink,[0,.130,0],[.431,.368,.549],.126,[1.775,0,0])
  h.ring(slate,[0,.098,0],[.450,.386,.394],.028,[1.775,0,0])
  h.box(slate,[0,.055,.394],[.165,.087,.031],[.15,0,0])
  h.box(ink,[0,.055,.410],[.112,.056,.018],[.15,0,0])
  h.box(gold,[0,.055,.419],[.046,.047,.017],[.15,0,.785])
  for(const s of [-1,1]){
    const r=[.445,-s*.369,s*.185]
    h.orb(ink,[.139*s,.203,-.305],[.225,.129,.065],r,14,8)
    h.orb(0x2344bf,[.139*s,.217,-.330],[.204,.105,.059],r,14,8)
    h.orb(0x309afb,[.137*s,.222,-.346],[.180,.079,.050],r)
    h.orb(0xb7fcff,[.130*s,.252,-.371],[.116,.012,.019],r)
  }
  const head=h.bake()

  // Smooth curved appendages follow centre lines. Only the position and
  // normal attributes change at runtime. Ring colours stay fixed.
  function plume(count, sides, profile, centerline) {
    const p=[], c=[], idx=[], profiles=[], line=[]
    for(let i=0;i<=count;i++){
      const [w,h,col]=profile(i/count,i)
      const fill=new T.Color(col)
      line.push(new V())
      for(let j=0;j<sides;j++){
        const angle=2*PI*j/sides
        p.push(0,0,0)
        c.push(fill.r,fill.g,fill.b)
        profiles.push(cos(angle)*w,sin(angle)*h)
        if(i<count){
          const k=i*sides+j,next=i*sides+(j+1)%sides
          idx.push(k,next,k+sides,k+sides,next,next+sides)
        }
      }
    }
    const mesh=meshOf(p,c,idx)
    torso.add(mesh)
    mesh.frustumCulled=false
    const {position,normal}=mesh.geometry.attributes
    const t=new V(),u=new V(),v=new V()
    return function wave(time, turn, air, speed) {
      for(let i=0;i<=count;i++) centerline(line[i],i/count,time,turn,air,speed)
      for(let i=0;i<=count;i++){
        const point=line[i]
        t.subVectors(line[min(count,i+1)],line[max(0,i-1)]).normalize()
        u.set(t.z,0,-t.x).normalize()
        v.crossVectors(t,u)
        for(let j=0;j<sides;j++){
          const k=i*sides+j,r=profiles[2*k],q=profiles[2*k+1]
          position.setXYZ(k,point.x+r*u.x+q*v.x,point.y+r*u.y+q*v.y,point.z+r*u.z+q*v.z)
        }
      }
      position.needsUpdate=true
      mesh.geometry.computeVertexNormals()
      normal.needsUpdate=true
    }
  }
  const tail=plume(37,13,(f,i)=>{
    const radius=(.105+.095*sin(f*PI*.84))*Math.sqrt(max(.0001,1-max(0,(f-.79)/.21)**2))
    const col=i>33?peach:i%10<4?toast:i%10===4?0xb3451c:i%10===8?peach:0xfe8124
    return [radius,radius*1.10,col]
  },(v,f,t,s,a,k)=>{
    const wave=t*(2.67+k*2.15)-2.65*f
    v.set(-.135-.76*f+s*.18*f*f+.058*sin(wave)*f,
      .083-.164*sin(f*PI)+.441*f*f+.064*f*cos(wave)+a*.072*f,
      .136+.808*sin(f*1.67)+k*.13*f)
  })
  const scarves=[0,1].map(q=>plume(26,8,(f,i)=>{
    const w=q?.063:.094
    return [w*(1.04-f*.126)*(i===26?.001:1),i===26?.001:.026,i===23||i===21?coral:q?0xe22b16:red]
  },(v,f,t,s,a,k)=>{
    const wave=t*(5.72+5.9*k)-f*6.55+q*1.64
    v.set(.192+(.40+.176*q+.079*sin(wave*.67)-s*.16)*f,
      .549+(.106-.178*q+.096*k-.225*(1-k))*f+(.067+.05*k)*sin(wave)*f-.13*a*f,
      .213+(.78-.137*q+.226*k)*f)
  }))
  function animate(t, steer=0, air=0, brake=0, speed=0) {
    const s=max(-1,min(1,steer)), a=min(1,max(air,0)*1.16), k=min(1,speed/32)
    const sway=sin(t*3.46), rumble=.008*k*sin(t*14.3)+.009*sway
    board.rotation.set(-.124*a,-.17-.135*s-.68*brake+.31*a,-s*.093*(1-a)+a*.149)
    board.position.y=.014*Math.abs(s)
    torso.position.y=.575+rumble-.046*brake-.032*k-.075*a
    torso.rotation.set(-.053-.106*k-.115*a,.305+.243*brake+.086*s,-.308*s+.024*sway-.13*a,'YXZ')
    head.rotation.set(.032+.051*k+.019*sin(t*3.4),-.246-.382*s+.051*sway,.118*s-.034*sway)
    for(let i=0;i<2;i++) {
      const sign=i*2-1
      arms[i].rotation.set(.021*sway,.12-sign*.156*k+.19*a,
        sign*(-.249-.157*k+.031*sin(t*4.44+sign)+.62*a+.302*brake)+.285*s,'ZYX')
    }
    tail(t,s,a,k)
    for(const scarf of scarves) scarf(t,s,a,k)
  }
  animate(0)
  return {group, animate}
}
