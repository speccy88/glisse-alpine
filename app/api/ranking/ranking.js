// One profile is scoped to both the signed-in account and the local device UUID.
// The only public identity is a server-issued alias and an animal icon.
const animals = ['Panda','Renard','Ours','Loup','Lièvre','Castor','Harfang','Chat']
const orders = {
  time: 'r.time ASC, r.count DESC, r.style DESC',
  count: 'r.count DESC, r.time ASC, r.style DESC',
  style: 'r.style DESC, r.time ASC, r.count DESC'
}
const uuid = value => typeof value==='string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}})
const error = (status,code) => json({error:code},status)
const lifetime = 2 * 60 * 60 * 1000
const isTrack = (tracks,track,mode) => Number.isInteger(track) && track>=0 &&
  (mode==='station'||mode==='classic') && tracks[track]?.distance>0 && Number.isInteger(tracks[track][mode])

// The simulation runs in the browser. These are consistency checks, not a replay.
function plausible(run,course,input) {
  const {time,count,style} = input
  const elapsed = Date.now()-run.started
  if(elapsed<0 || elapsed>lifetime || !Number.isFinite(time) || time<course.distance/46 ||
     time*1000>elapsed+2500 || time>lifetime/1000) return false
  if(!Number.isInteger(count) || count<0 || count>course[run.mode] ||
     !Number.isSafeInteger(style) || style<0) return false
  // A shortcut gives 250 points, spins 360, flips 600, combo up to 5.
  const maxCuts = run.mode==='station' ? Math.max(1,Math.round(course.distance/420)) : 0
  const jumps = Math.floor((time+0.03)/0.6)
  const combos = Math.min(jumps,5)
  const ceiling = 600*(combos*(combos+1)/2 + 5*(jumps-combos))
  for(let cuts=0;cuts<=maxCuts;cuts++){
    const tricks = style-250*cuts
    if(tricks>=0 && tricks<=ceiling && tricks%120===0 && ![1,2,4,7].includes(tricks/120))return true
  }
  return false
}

async function readBoard(url,db,userId,tracks){
  const q=url.searchParams, id=q.get('track'),mode=q.get('mode')
  const sort=q.get('sort')||'time', profile=q.get('profile')
  if(!id || !/^\d{1,3}$/.test(id) || !isTrack(tracks,Number(id),mode) ||
     !Object.hasOwn(orders,sort) || profile && !uuid(profile))return error(400,'invalid_query')
  let alias=null
  if(userId && profile){
    const me=await db.prepare('SELECT alias FROM rank_riders WHERE owner=? AND profile=?')
      .bind(userId,profile).first()
    alias=me?.alias??null
  }
  // ORDER BY is selected exclusively from constant expressions above.
  const query='SELECT p.alias, p.avatar, r.time, r.count, r.style FROM rank_records r '+
    'JOIN rank_riders p ON p.id=r.rider WHERE r.track=? AND r.mode=? '+
    'ORDER BY '+orders[sort]+', p.alias ASC LIMIT 30'
  const {results}=await db.prepare(query).bind(Number(id),mode).all()
  return json({signedIn:!!userId,alias,rows:results.map(row=>({...row,mine:row.alias===alias}))})
}

async function mutate(db,userId,tracks,input){
  if(!input || !uuid(input.profile))return error(400,'invalid_profile')
  const {action,profile,avatar,track,mode,ticket}=input
  const query=(sql,...args)=>db.prepare(sql).bind(...args)
  if(action==='join'){
    if(!Number.isInteger(avatar)||avatar<0||avatar>=animals.length)return error(400,'invalid_avatar')
    const alias=animals[avatar]+'-'+crypto.randomUUID().slice(0,8).toUpperCase()
    const row=await query(`INSERT INTO rank_riders(id,owner,profile,alias,avatar)
      SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM rank_riders WHERE owner=?)<12
        OR EXISTS(SELECT 1 FROM rank_riders WHERE owner=? AND profile=?)
      ON CONFLICT(owner,profile) DO UPDATE SET avatar=excluded.avatar
      RETURNING alias`,crypto.randomUUID(),userId,profile,alias,avatar,userId,userId,profile).first()
    return row?json({alias:row.alias}):error(409,'profile_limit')
  }
  if(action==='leave'){
    // Foreign-key cascade removes scores and any open attempt with the rider.
    await query('DELETE FROM rank_riders WHERE owner=? AND profile=?',userId,profile).run()
    return json({ok:true,alias:null})
  }
  if(action==='begin'){
    if(!isTrack(tracks,track,mode))return error(400,'invalid_course')
    const run=await query(`UPDATE rank_riders SET ticket=?,started=?,track=?,mode=?
      WHERE owner=? AND profile=? RETURNING ticket`,
      crypto.randomUUID(),Date.now(),track,mode,userId,profile).first()
    return run?json({ticket:run.ticket}):error(409,'not_joined')
  }
  if(action==='finish'){
    if(!uuid(ticket))return error(400,'invalid_ticket')
    const scope=[userId,profile,ticket]
    const run=await query('SELECT started,track,mode FROM rank_riders WHERE owner=? AND profile=? AND ticket=?',...scope).first()
    if(!run || !isTrack(tracks,run.track,run.mode))return error(409,'stale_ticket')
    if(!plausible(run,tracks[run.track],input))return error(422,'invalid_score')
    // Recheck the ticket inside one D1 transaction, including when replacing a record.
    const [saved]=await db.batch([
      query(`INSERT INTO rank_records(rider,track,mode,time,count,style)
        SELECT id,track,mode,?,?,? FROM rank_riders WHERE owner=? AND profile=? AND ticket=?
        ON CONFLICT(rider,track,mode) DO UPDATE SET
          time=min(time,excluded.time), count=max(count,excluded.count), style=max(style,excluded.style)
        RETURNING time,count,style`,input.time,input.count,input.style,...scope),
      query(`UPDATE rank_riders SET ticket=NULL,started=NULL,track=NULL,mode=NULL
        WHERE owner=? AND profile=? AND ticket=?`,...scope)
    ])
    const record=saved.results[0]
    return record?json({ok:true,record}):error(409,'stale_ticket')
  }
  return error(400,'invalid_action')
}

export async function ranking(request,db,userId,tracks){
  const url=new URL(request.url)
  try{
    if(request.method==='GET')return await readBoard(url,db,userId,tracks)
    if(request.method!=='POST')return error(405,'method')
    if(!userId)return error(401,'sign_in')
    if(request.headers.get('origin')!==url.origin)return error(403,'origin')
    if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return error(415,'json_only')
    if(Number(request.headers.get('content-length'))>2048)return error(413,'too_large')
    const text=await request.text()
    if(text.length>2048)return error(413,'too_large')
    let body
    try{body=JSON.parse(text)}catch{return error(400,'invalid_json')}
    return await mutate(db,userId,tracks,body)
  }catch{
    return error(503,'unavailable')
  }
}
