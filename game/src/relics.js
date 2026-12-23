// Relics persist in the same places for every attempt, with one detour through
// the forest on each resort course. The classic courses have no forest branches.
export const relicNames = ['Cristal', 'Flocon', 'Cloche']
const {sin, cos, PI, abs, min, max, round} = Math

export function placeRelics(r) {
 const {distance, index, cuts, bounds, center, height, start} = r
 const obstacles = [
   ...r.trees.map(t => ({x:t.x, d:t.d, radius:2 + (t.hit || 1.3)*.43})),
   ...r.rocks.map(({position:[x,,z]}) => ({x, d:-z-start, radius:3.15})),
   ...r.flags.map(t => ({x:t.x, d:t.d, radius:1.5})),
   ...r.stars.map(({position:[x,,z]}) => ({x, d:-z-start, radius:1.95})),
   ...r.boosts.map(t => ({x:t.x, d:t.d, radius:3.6}))
 ]
 const branch = cuts.length ? cuts[(index * 7 + 1) % cuts.length] : null
 const special = !branch ? -1 : cuts.length===1 ? 0 : min(2, Math.floor(branch.mid/distance * 3))
 // Gather small neighborhoods once so a large course never needs a per-frame search.
 return relicNames.map((name,i) => {
   const inForest = i === special
   let aim = distance * ([.2,.51,.815][i] + .038*sin(index*11+i*7))
   if (branch) {
     if(inForest) aim=branch.mid
     else if (i<special) aim=min(aim, branch.a-60)
     else aim=max(aim, branch.b+34)
   }
   // Move the bell beyond a steep side wall on the original valley floor.
   if (i===2 && !r.station && r.route.key==='in-search-of-vodka') aim=distance*.90
   if (i===2 && cuts.length===1) aim=max(aim, distance*.87)
   const range = inForest ? (branch.b-branch.a)*.16 : min(54,distance*.065)
   const near = obstacles.filter(o=>abs(o.d-aim)<range+12)
   let best, lowest=Infinity
   function consider(x,d,priority) {
     const [left,right]=bounds(d)
     if (x<left+1.1 || x>right-1.1) return
     const h=height(x,d)
     // Prefer open approaches with a moderate cross-slope and no sudden crest.
     let cost=priority + abs(aim-d)/range
       + 2*abs(height(x+1,d)-height(x-1,d))
       + abs(h-height(x,d-6)+6*r.route.grade)
       + abs(h-height(center(d),d))*.65
     if (!inForest){
       const offset=x-center(d)
       for (const gap of [10,20,32]) {
         const xx=center(d-gap)+offset
         cost+=.48*abs(height(xx+1,d-gap)-height(xx-1,d-gap))
              +.18*abs(height(xx,d-gap)-h-gap*r.route.grade)
       }
     }
     for(const t of near) {
       const dz=t.d-d, dx=t.x-x
       if (dz>5 || dz<-10 || abs(dx)>5) continue
       const gap=dx*dx+dz*dz
       if(gap<t.radius*t.radius) cost+=60
       else if(dz<0&&abs(dx)<t.radius)cost+=1.8
     }
     if(cost<lowest){lowest=cost;best={x,d}}
   }
   for(let d=round(aim-range); d<=aim+range; d+=2) {
     if(inForest){consider(branch.path(d),d,0); continue}
     const side=(index+i)%2===0 ? -1 : 1
     for(const s of [side,-side]){
       for(const offset of [4.4,5.8,3.35]){
         const at=r.cutAt(d)
         // Keep the side passage clear of a shortcut's inner wall.
         const split=at && at.side===s ? 7 : 0
         consider(center(d)+s*offset,d,split+(s!==side?1.9:0)+abs(offset-(r.route.rank>0?3.6:4.6))*.6)
       }
     }
   }
   const d=best?.d ?? round(aim), x=best?.x ?? center(d)
   const side=x<center(d)?'gauche':'droite'
   const label=inForest?'Sous-bois de '+side:abs(x-center(d))<2?'Au centre':'À '+side
   return {x,d,name,hint:label+', vers '+round(d/5)*5+' m'}
 })
}

// One vertex-colored mesh per collectible. Bake the facets, bevels and inlays
// into triangles so the software renderer and the GPU use the same artwork.
function souvenir(T, material, i) {
 const pos=[],rgb=[],color=new T.Color()
 function tri(a,b,c,tint) {
   color.set(tint)
   pos.push(...a,...b,...c)
   for(let k=0;k<3;k++)rgb.push(color.r,color.g,color.b)
 }
 function quad(a,b,c,d,col,shade=col){
   tri(a,b,c,col);tri(c,d,a,shade)
 }
 function profile(rows,n,palette,front=false){
   function v(j,k) {
     const [radius,h,offset=0] = rows[j]
     const a=2*PI*k/n+offset
     return front?[sin(a)*radius,cos(a)*radius,h]:[sin(a)*radius,h,cos(a)*radius]
   }
   for(let j=0;j<rows.length-1;j++)for(let k=0;k<n;k++){
     const colors=palette[j]
     const paint=Array.isArray(colors)?colors[k%colors.length]:colors
     const shade=Array.isArray(colors)&&rows[j+1][2]?colors[(k+1)%colors.length]:paint
     quad(v(j,k),v(j,k+1),v(j+1,k+1),v(j+1,k),paint,shade)
   }
 }
 if(i===0) {
   // Cut garnet with a contrasting girdle.
   profile([[0,-.94],[.61,-.08],[.62,.17],[.52,.48,.39],[0,.86]],8,[
     [0xc51176,0x911265,0x690e53,0xab1269,0xe92088,0xb60a69,0xff2e84,0xff87ae],
     [0xff559c,0xf02483,0x981e85,0xaa1273,0xff3f90,0xff668b,0xffbedb,0xffe5fb],
     [0xffc2dc,0xfc619f,0x990e66,0xff8cc3,0xffddee,0xfe70a9,0xff377c,0xf52370],
     [0xff4f91,0xff99d5,0xff3380,0xff9abb,0xff6779,0xffc7d5,0xff98c9,0xffffff]
   ])
 } else if (i===1) {
   // A six-branched white snowflake on a beveled, enamelled medal.
   profile([[0,-.13],[.70,-.13],[.80,-.055],[.80,.055],[.71,.13],[.64,.13],[.62,.11],[0,.11]],12,[
     0x092964,0x0b4c98,0x162f76,[0xfffc99,0xffca4a,0xfd8727,0xcc5f04,0xfd8c29,0xffdf7b],
     0xffeb86,0x293c85,[0x105bbd,0x066dcc,0x0580ce,0x0170c3,0x104ba8,0x124a9a]
   ],true)
   for(let k=0;k<6;k++) {
     const a=k*PI/3
     const p=(x,y)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),.14]
     quad(p(-.047,0),p(.047,0),p(.047,.53),p(-.047,.53),0xfffaf3)
     for(const s of [-1,1])quad(p(0,.23),p(0,.34),p(.165*s,.465),p(.21*s,.40),0xbefaff,0xffffff)
   }
   profile([[.17,.16],[.105,.19],[0,.20]],6,[0xf3ffff,0x5ce7fc],true)
 } else {
   // Gilded alpine bell with vermilion bow, dark mouth and brass clapper.
   const gold=[0xffbc26,0xf68316,0xb8450a,0xde5c0c,0xffb724,0xffec80,0xe1740e,0xb85008,0xda660f,0xffb826,0xffec7f,0xffda34]
   profile([[0,-.80],[.139,-.73],[.145,-.60],[0,-.51]],10,[0xb34706,gold,0xffd733])
   profile([[0,-.57],[.68,-.57],[.69,-.45],[.53,-.29],[.4,.28],[.32,.43],[.16,.53],[0,.53]],12,
       [0x793016,gold,0xffffa4,gold,gold,0xffde46,0xfbae23])
   profile([[.498,-.115],[.464,.021]],12,[0xe52d3c])
   for (const s of [-1,1]){
     quad([0,.42,0],[s*.48,.39,-.04],[s*.44,.81,-.10],[0,.60,0],0xbb1034,0xff3948)
     quad([0,.42,.08],[s*.40,.51,.04],[s*.30,.68,.08],[0,.58,.11],0xd82136,0xff6569)
   }
   profile([[.11,.39],[.18,.55],[.09,.71],[0,.71]],8,[0xcb1230,0xf92b36,0xff7b69])
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.computeVertexNormals()
 return new T.Mesh(g,material)
}

export function showRelics(T,scene,r,rawY) {
 const paint=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const flicker=new T.BufferGeometry(),verts=[]
 for(let k=0;k<4;k++){
   const a=k*PI/2
   const p=(x,y)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),0]
   verts.push(0,0,0,...p(-.26,.26),...p(0,1),0,0,0,...p(0,1),...p(.26,.26))
 }
 flicker.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 flicker.computeVertexNormals()
 const sparkle=new T.MeshBasicMaterial({color:0xfffbd7,side:T.DoubleSide})
 const objects=r.relics.map(({x,d},i)=>{
    const group=new T.Group(), item=souvenir(T,paint,i)
    const gleams=Array.from({length:3},()=>new T.Mesh(flicker,sparkle))
    group.add(item,...gleams)
    scene.add(group)
    const y=rawY(x,d)+1.40
    group.position.set(x,y,-d-r.start)
    return {group,item,d,y,gleams}
 })
 return function update(time,distance) {
   for(let i=0;i<objects.length;i++){
     const {group,item,d,y,gleams}=objects[i],left=d-distance
     group.visible=!(r.found&(1<<i))&&left> -1&&left<73
     if(!group.visible)continue
     const t=time+i*2
     group.scale.setScalar(1+max(0,left-10)*.013)
     group.position.y=y+.13*sin(3.7*t)
     item.rotation.set(-.19+.1*sin(t*4), i===0 ? t*1.61 : .60*sin(t*2.6),.17*sin(t*3.1),'YXZ')
     for(let j=0;j<gleams.length;j++){
       const light=gleams[j],a=t*.98+j*2*PI/3,s=.15+.12*cos(5*t+j*2)
       light.position.set(.92*cos(a),.94*sin(a),.24+.3*sin(a))
       light.scale.set(s*.75,s*1.22,s);light.rotation.z=.34*sin(3*t+a)
     }
   }
 }
}

