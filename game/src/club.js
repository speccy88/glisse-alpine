import {animals,journey,order,stageNumber,available,passes,target,getRecord,summary,localRows,missions,masks,bits,currentStage} from './career.js'
import hints from './hints.json'
import {relicNames} from './relics.js'
const $=id=>document.getElementById(id)
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const face=i=>i===0?'<span aria-hidden="true" class="portrait emblem"></span>':'<span aria-hidden="true" class="portrait" style="background-position:'+((i%4)*100/3)+'% '+(i<4?0:100)+'%"></span>'
const suitData=[['Turquoise','#00a9b7',0],['Violette','#7251dd',3],['Verte','#03a163',10],['Corail','#ed4261',25],['Bleue','#2157c8',50],['Dorée','#ffb620',100]]
export const suitsOpen=p=>{const s=summary(p);return suitData.filter(a=>a[2]<=s.challenges+s.objects).length}
const types=['Gem','Snowflake','Bell']
const stageName=r=>'Piste '+stageNumber(r.id)+' · '+esc(r.title)
const scoreText=(r,sort,clock)=>sort==='time'?clock(r.time):sort==='count'?r.count+' ★':r.style+' pts'
const api='/api/ranking'
async function send(data){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),8000)
 try{
  const r=await fetch(api+(typeof data==='string'?'?'+data:''),{signal:c.signal,cache:'no-store',...(typeof data==='string'?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})})
  const body=await r.json()
  if(!r.ok)throw Error(body.error)
  return body
 }finally{clearTimeout(t)}
}
export function createClub({store,prefs,select,chosen,modal,click,action,icon,save,dismiss,clock,updateAudio,audio,start}){
 let activeRequest=0,session=null,scope='local',sort='time',track,station
 const statLine=p=>{const s=summary(p);return '<span class="totals">'+icon('Flag')+s.completed+'/23 '+icon('Target')+s.challenges+'/69 '+icon('Gem')+s.objects+'/69</span>'}
 function renderHeader(){
   $('profile').innerHTML=face(prefs.avatar)+'<span class="profileName"><strong>'+esc(prefs.name)+'</strong><small>'+icon('Flag')+summary(prefs).completed+' / 23</small></span>'+icon('ChevronDown')
   $('profile').setAttribute('aria-label','Changer de profil, '+prefs.name)
   $('volatile').hidden=store.durable
   const id=prefs.index,allowed=available(prefs,id),cleared=passes(prefs,id)
   $('play').innerHTML=allowed?icon('Play')+'Jouer':icon('LockKeyhole')+'Verrouillée'
   $('play').classList.toggle('locked',!allowed)
   const best=getRecord(prefs,id)
   $('best').hidden=false
   $('best').innerHTML=allowed?
    '<b>'+stageNumber(id)+'/23</b>'+icon('Star','gold')+(best?.count||0)+(cleared?'':' / '+target(id,prefs.station))+(cleared?icon('Check','earned'):''):
    icon('LockKeyhole')+'Termine la piste '+(stageNumber(id)-1)
   $('best').setAttribute('aria-label','Voir les objectifs de '+chosen().title)
   $('missions').classList.toggle('allDone',bits(masks(prefs,id,'badges'))===3&&bits(masks(prefs,id,'found'))===3)
 }
 function afterSwitch(){
   audio.enable(prefs.sound);updateAudio();dismiss();select(prefs.index)
 }
 function profiles(){
  store.sync()
  modal('profiles','Profils',
    '<div class="subcopy">Chaque profil a sa progression et ses réglages sur cet appareil.</div>'+
    '<div class="players">'+store.players.map((p,i)=>'<button class="profileRow '+(p.id===prefs.id?'picked':'')+'" id="player'+i+'">'+face(p.avatar)+'<span><strong>'+esc(p.name)+'</strong>'+statLine(p)+'</span>'+(p.id===prefs.id?icon('Check'):'')+'</button>').join('')+'</div>'+
    action('makePlayer','Créer un profil','UserRoundPlus',true)+action('editPlayer','Modifier mon profil','Pencil'))
  store.players.forEach((p,i)=>click('player'+i,()=>{store.select(p.id);afterSwitch()}))
  click('makePlayer',()=>edit(false));click('editPlayer',()=>edit(true))
 }
 function edit(editing){
  let a=editing?prefs.avatar:store.players.length%8
  modal('edit',editing?'Modifier mon profil':'Nouveau profil',
   '<label class="inputLabel" for="nickname">Nom sur cet appareil</label><input id="nickname" type="text" maxlength="16" autocomplete="off" enterkeyhint="done" placeholder="Nom du joueur" value="'+(editing?esc(prefs.name):'')+'">'+
   '<div class="avatarGrid">'+animals.map((n,i)=>'<button id="face'+i+'" aria-label="'+n+'" aria-pressed="'+(i===a)+'">'+face(i)+'</button>').join('')+'</div>'+
   '<span role="status" class="inputError" id="problem" hidden></span>'+
   action('applyPlayer',editing?'Enregistrer':'Créer le profil','Check',true)+action('cancelEdit','Annuler','X'))
  const field=$('nickname')
  animals.forEach((_,i)=>click('face'+i,()=>{$('face'+a).setAttribute('aria-pressed','false');a=i;$('face'+a).setAttribute('aria-pressed','true')}))
  function apply(){
   const n=field.value.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').trim().replace(/\s+/g,' ')
   if(!n||store.players.some(p=>(!editing||p.id!==prefs.id)&&p.name.toLocaleLowerCase()===n.toLocaleLowerCase())){
    $('problem').hidden=false;$('problem').textContent=n?'Ce nom est déjà utilisé.':'Entre un nom pour ce profil.';field.focus();return
   }
   if(editing){prefs.name=n;prefs.avatar=a;save()}
   else store.add(n,a)
   afterSwitch()
  }
  field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();apply()}}
  click('applyPlayer',apply);click('cancelEdit',profiles)
 }
 function blocked(){
   const r=chosen(),prior=journey[stageNumber(r.id)-2],now=currentStage(prefs)
   modal('blocked','Piste verrouillée','<div class="center">'+stageName(r)+'</div>'+
    '<div class="objective">'+icon('LockKeyhole')+'<span>Termine '+esc(prior.title)+' avec '+target(prior.id,prefs.station)+' étoiles pour ouvrir cette piste.</span></div>'+
    action('backStage','Piste '+stageNumber(now)+' · '+esc(journey[stageNumber(now)-1].title),'Flag',true))
   click('backStage',()=>{select(now);dismiss()})
 }
 function challenges(){
   if(!available(prefs,prefs.index))return blocked()
   const id=prefs.index,s=prefs.station,goal=target(id,s),badge=masks(prefs,id,'badges'),found=masks(prefs,id,'found')
   const best=getRecord(prefs,id,s)
   modal('missions','Défis et objets',
    '<div class="clubTitle">'+stageName(chosen())+' · '+(s?'Station':'Classique')+'</div>'+
    '<div class="objective">'+icon('Star','gold')+'<div>'+(passes(prefs,id)?'Piste réussie':'Termine avec '+goal+' étoiles')+'<small>Record de collecte · '+(best?.count||0)+' étoiles</small></div></div>'+
    '<div class="taskList">'+missions(id,s).map((m,i)=>'<div class="'+(badge&(1<<i)?'met':'')+'">'+icon(m.icon)+'<span>'+m.title+'</span>'+icon(badge&(1<<i)?'CircleCheck':'Circle')+'</div>').join('')+'</div>'+
    '<div class="itemsTitle">Objets cachés <span>'+bits(found)+' / 3</span></div><div class="relicGrid">'+relicNames.map((n,i)=>'<button id="relic'+i+'" aria-pressed="false" class="'+(found&(1<<i)?'met':'')+'">'+icon(types[i])+n+'<small>'+(found&(1<<i)?'Trouvé':'Indice')+'</small></button>').join('')+'</div>'+
    '<div class="subcopy" id="hint" aria-live="polite">Touche un objet pour voir son indice. Termine la descente pour le conserver.</div>'+
    '<div class="row">'+action('outfits','Tenues','Shirt')+action('startHere','Jouer','Play',true)+'</div>')
   relicNames.forEach((n,i)=>click('relic'+i,()=>{
     relicNames.forEach((_,j)=>$('relic'+j).setAttribute('aria-pressed',i===j))
     $('hint').textContent=n+' · '+hints[id][+s][i]
   }))
   click('outfits',outfits);click('startHere',()=>start())
 }
 function outfits(){
  const open=suitsOpen(prefs),s=summary(prefs)
  modal('outfits','Tenues du panda',statLine(prefs)+'<div class="subcopy">Chaque défi réussi et chaque objet différent trouvé vaut un point de collection.</div>'+
    '<div class="objective">'+icon('Shirt')+(s.objects+s.challenges)+' / 138 points de collection</div>'+
    '<div class="suits">'+suitData.map(([n,color,k],i)=>'<button id="suit'+i+'" aria-pressed="'+((prefs.suit||0)===i)+'" '+(i>=open?'disabled':'')+' style="--dye:'+color+'">'+icon('Shirt')+'<span>'+n+'<small>'+(i>=open?k+' points':(prefs.suit||0)===i?'Portée':'Disponible')+'</small></span>'+(i>=open?icon('LockKeyhole'):'')+'</button>').join('')+'</div>'+action('toGoals','Défis et objets','Target',true))
  suitData.forEach((_,i)=>click('suit'+i,()=>{if(i<open){prefs.suit=i;save();outfits()}}))
  click('toGoals',challenges)
 }
 function board(){
   track=prefs.index;station=prefs.station;scope=location.hash==='#classement'?'online':'local';sort='time'
   drawBoard()
 }
 function drawBoard(){
   const tabs=(a,keys,sel)=>'<div class="tabs">'+a.map((title,i)=>'<button id="tab'+keys[i]+'" aria-pressed="'+(keys[i]===sel)+'">'+title+'</button>').join('')+'</div>'
   modal('ranking','Classement',
     tabs(['Sur cet appareil','En ligne'],['local','online'],scope)+
     '<div class="boardControls"><select id="rankTrack" aria-label="Piste du classement">'+journey.map((r,i)=>'<option value="'+r.id+'" '+(r.id===track?'selected':'')+'>'+(i+1)+'. '+esc(r.title)+'</option>').join('')+'</select>'+
     '<select id="rankMode" aria-label="Mode du classement"><option value="s">Station</option><option value="c">Classique</option></select></div>'+
     tabs(['Temps','Étoiles','Points'],['time','count','style'],sort)+
     '<div id="social"></div><div id="ranked" aria-live="polite"></div><div id="rankInfo" class="subcopy"></div>')
   $('rankMode').value=station?'s':'c'
   $('rankTrack').onchange=e=>{track=+e.target.value;drawBoard()}
   $('rankMode').onchange=e=>{station=e.target.value==='s';drawBoard()}
   for(const key of ['local','online'])click('tab'+key,()=>{scope=key;drawBoard()})
   for(const key of ['time','count','style'])click('tab'+key,()=>{sort=key;drawBoard()})
   updateRows()
 }
 function rows(list){
   $('ranked').innerHTML=list.length?list.map((row,i)=>'<div class="leader '+(row.mine||row.id===prefs.id?'mine':'')+'"><b>'+(i+1)+'</b>'+face(row.avatar)+'<span>'+esc(row.alias)+'</span><strong>'+scoreText(row,sort,clock)+'</strong></div>').join(''):
   '<div class="emptyBoard">'+icon('Trophy')+'Aucune descente enregistrée sur cette piste dans ce mode.</div>'
 }
 async function updateRows(){
  const element=$('ranked'),no=++activeRequest,profile=prefs.id
  if(scope==='local'){store.sync();rows(localRows(store.players,track,station,sort));$('rankInfo').textContent='Les records de chaque profil sont séparés par piste et par mode.';return}
  element.textContent='Chargement du classement…'
  try{
    const b=await send(new URLSearchParams({profile,track,mode:station?'station':'classic',sort}).toString())
    if(!element.isConnected||no!==activeRequest)return
    if(b.signedIn){prefs.alias=b.alias||'';save()}
    rows(b.rows)
    $('rankInfo').textContent='Les 30 meilleurs résultats de cette piste sont affichés pour le mode choisi.'
    if(!b.signedIn){
      $('social').innerHTML='<a class="option" href="/signin-with-chatgpt?return_to=%2F%23classement" target="_top">Se connecter à ChatGPT pour participer</a>';return
    }
    $('social').innerHTML=b.alias?'<div class="subcopy">Ton pseudo public est <strong>'+esc(b.alias)+'</strong>.</div><button class="flat" id="unshare">Retirer mes scores en ligne</button>':
    '<div class="subcopy">En participant, tu publies tes prochains records avec un pseudo automatique et ton avatar. Ton nom reste sur cet appareil.</div>'+action('share','Participer en ligne','Trophy',true)
    if(b.alias)click('unshare',()=>{
      $('social').innerHTML='<p>Retirer les scores en ligne de ce profil pour toutes les pistes ? Tes résultats locaux seront conservés.</p><div class="row">'+action('cancelRemove','Annuler','X')+action('remove','Retirer','Trash2')+'</div>'
      click('cancelRemove',drawBoard);click('remove',()=>change('leave'))
    })
    else click('share',()=>change('join'))
    async function change(actionName){
     $('social').textContent='Mise à jour…'
     try{
      const reply=await send({action:actionName,profile,avatar:prefs.avatar})
      if(profile===prefs.id){prefs.alias=reply.alias||'';save()}
      if(element.isConnected)drawBoard()
     }catch(e){if(element.isConnected)$('social').textContent=e.message==='profile_limit'?'La limite de 12 profils en ligne par compte est atteinte.':'Échec de la mise à jour. Vérifie ta connexion et réessaie.'}
    }
  }catch{
    if(element.isConnected){element.innerHTML='<div class="subcopy">Le classement en ligne est indisponible. Tes records locaux restent accessibles.</div>'+action('retryBoard','Réessayer','RotateCcw');click('retryBoard',drawBoard)}
  }
 }
 function begin(r){
   const profile=prefs.id
   session=prefs.alias?{profile,ticket:send({action:'begin',profile,track:r.index,mode:r.station?'station':'classic'}).then(x=>x.ticket).catch(()=>null)}:null
 }
 async function submit(r,el){
   if(!session||!el)return
   const {ticket,profile}=session
   el.textContent='Envoi du résultat…'
   try{
    const value=await ticket
    if(!value)throw Error()
    await send({action:'finish',profile,ticket:value,time:r.time,count:r.count,style:r.style})
    el.textContent='Résultat envoyé au classement en ligne.'
   }catch{el.textContent='Résultat local uniquement. Vérifie ta connexion au classement.'}
 }
 click('profile',profiles);click('missions',challenges);click('ranking',board);click('best',challenges)
 return {renderHeader,profiles,blocked,challenges,outfits,board,begin,submit}
}
