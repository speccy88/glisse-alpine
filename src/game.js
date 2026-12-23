import {loadRoute,regions,massifs} from './catalog.js'
import {createMap} from './atlas.js'
import {makeRace,routes,clamp,rand} from './race.js'
import {makeSound} from './sound.js'
import {createElement,ChevronLeft,ChevronRight,Play,Volume2,VolumeX,CircleQuestionMark,Settings,Timer,Star,Pause,Flag,OctagonPause,ChevronsUp,X,RotateCcw,House,Trophy,Gamepad2,ChevronsRight,Touchpad,MountainSnow,Check,MoveHorizontal,ArrowUpFromLine,Keyboard,Info,Maximize,Minimize,Map as MapIcon,List} from 'lucide'
const icons={ChevronLeft,ChevronRight,Play,Volume2,VolumeX,CircleHelp:CircleQuestionMark,Settings,Timer,Star,Pause,Flag,OctagonPause,ChevronsUp,X,RotateCcw,House,Trophy,Gamepad2,ChevronsRight,Touchpad,MountainSnow,Check,MoveHorizontal,ArrowUpFromLine,Keyboard,Info,Maximize,Minimize,MapIcon,List}
const $=id=>document.getElementById(id)
const icon=(name,cls='')=>createElement(icons[name],{'aria-hidden':true,class:'lucide-'+name.toLowerCase()+' '+cls}).outerHTML
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const read=()=>{try{return JSON.parse(localStorage.getItem('glisse-2'))||{}}catch{return {}}}
const prefs={index:0,station:true,sound:true,left:false,sensitivity:100,records:{},...read()}
// Preserve results obtained in another tab, including separate maxima for time and style.
function mergeRecords(){
 for(const [key,entry] of Object.entries(read().records||{})){
  const ours=prefs.records[key]
  prefs.records[key]=ours?{time:Math.min(entry.time,ours.time),count:Math.max(entry.count,ours.count),style:Math.max(entry.style||0,ours.style||0)}:entry
 }
}
window.addEventListener('storage',e=>{if(e.key==='glisse-2')mergeRecords()})
const save=()=>{try{mergeRecords();localStorage.setItem('glisse-2',JSON.stringify(prefs))}catch{}}
const clock=t=>Math.floor(t/60)+':'+(Math.floor(t)%60+'').padStart(2,'0')+','+(Math.floor(t*100)%100+'').padStart(2,'0')
const meters=d=>Math.round(d).toLocaleString('fr-CA')+' m'
const audio=makeSound()
if(!prefs.sound)audio.enable(false)
let mode='menu',page='',race=null,world=null,loading=false,keys={},joy=null,brakePointer=null,jumpPointer=null,jumpNow=false
let steer=0,acc=0,last=0,quality=1,slowFrames=0,raf=0,launchTime=0,extra=0,lastFocus
let jumpY=0,trickNow=0,trickLife=0,series=null
const recordKey=i=>prefs.station?'station-'+i:i
const record=i=>prefs.records[recordKey(i)]
let engineName='En attente du départ'
const chosen=()=>routes[prefs.index]
const updateAudio=()=>{
 $('audio').innerHTML=icon(prefs.sound?'Volume2':'VolumeX')
 $('audio').setAttribute('aria-label',prefs.sound?'Couper le son':'Activer le son')
}
function select(i){
 prefs.index=(i+routes.length)%routes.length;save()
 const route=chosen(), rec=record(prefs.index)
 $('name').textContent=route.title;$('level').className='level l'+route.rank
 $('name').style.fontSize=Math.min(1,16/route.title.length)+'em'
 $('plan').classList.toggle('classic',!prefs.station)
 $('course').setAttribute('aria-label',route.title+', '+route.level+', mode '+(prefs.station?'Station':'Classique')+'. Choisir une piste')
 $('length').textContent=meters(route.distance);$('difficulty').textContent=route.level
 $('best').hidden=!rec
 if(rec)$('best').innerHTML=icon('Trophy')+clock(rec.time)+icon('Star')+rec.count
}
const requested=new URLSearchParams(location.search).get('course')
const fromUrl=requested&&routes.find(r=>r.key===requested)
select(fromUrl?fromUrl.id:prefs.index);updateAudio()
for(let i=0;i<40;i++){
 const f=document.createElement('b'),w=1.2+4*rand(i*3)
 f.style.cssText='left:'+rand(i)*112+'%;width:'+w+'px;height:'+w+'px;opacity:'+(.35+rand(i*8)*.63)+';animation-delay:-'+rand(i+4)*18+'s;animation-duration:'+(8+rand(i*12)*11)+'s'
 $('flurries').append(f)
}
const click=(id,fn)=>{$(id).onclick=ev=>{ev.preventDefault();audio.unlock();audio.fx('tap');fn()}}
click('audio',()=>{prefs.sound=!prefs.sound;audio.enable(prefs.sound);save();updateAudio()})
click('prev',()=>select(prefs.index-1));click('next',()=>select(prefs.index+1));click('course',courses)
click('guide',help);click('settings',settings);click('play',()=>start())
click('pause',pause);click('close',back);click('plan',courses)
const showPlan=createMap({chosen,prefs,select,record,clock,click,meters,icon,save,back,startSeries,start})
if(location.hash==='#plan')courses()
const action=(id,title,ico='Play',primary=false)=>'<button class="'+(primary?'action':'option')+'" id="'+id+'">'+icon(ico)+title+'</button>'
const toggle=(id,title,on)=>'<div class="row"><span>'+title+'</span><button id="'+id+'" class="switch" aria-label="'+title+'" role="switch" aria-checked="'+on+'"></button></div>'
const explain=(ico,text)=>'<div class="explain">'+icon(ico)+'<div>'+text+'</div></div>'
function modal(id,title,body){
 if(!page)lastFocus=document.activeElement
 page=id;$('shade').hidden=false;$('heading').textContent=title;$('content').innerHTML=body
 $('dialog').scrollTop=0;$('close').focus({preventScroll:true})
 $('menu').inert=true;$('hud').inert=true
}
function dismiss(){
 page='';$('atlas').hidden=true;$('shade').hidden=true;$('menu').inert=false;$('hud').inert=false
 if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true})
}
function back(){
 if(page==='pause')return resume()
 if(page==='finish'||page==='error')return menu()
 if(page==='credits')return settings()
 if(mode==='paused')return pausePanel()
 dismiss()
}
$('shade').onclick=e=>{if(e.target===$('shade'))back()}
function courses(){
 lastFocus=document.activeElement;page='atlas';$('menu').inert=true
 showPlan()
}
function startSeries(){
 const group=massifs[chosen().region]
 series={group,pos:0,time:0,style:0,stars:0,cuts:0}
 select(group[0].id);start()
}
function help(){
 const hand=prefs.left?'droit':'gauche'
 modal('help','Comment jouer',
  explain('MoveHorizontal','Glisse le pouce '+hand+' sur la commande de direction. Relâche pour revenir au neutre.')+
  explain('ChevronsUp','Touche « Saut » pour franchir les rochers. Maintiens « Frein » pour ralentir.')+
  explain('Star','Ramasse les étoiles et passe sur les chevrons bleus pour accélérer.')+
  explain('RotateCcw','Maintiens « Saut » pour un 360°. Pour un salto, glisse rapidement le pouce vers le haut sur « Saut » ou touche-le à nouveau en l’air. Termine ta rotation avant d’atterrir.')+
  explain('MapIcon','En mode Station, suis les flèches vertes pour prendre un raccourci. Freine avant le virage. Un passage réussi vaut 250 points.')+
  explain('MountainSnow','Sur le plan, « Massif complet » lance toutes les pistes du secteur depuis le sommet. Les temps et les points s’additionnent.')+
  explain('Keyboard','Au clavier, utilise les flèches pour tourner, la flèche du bas pour freiner et la barre d’espace pour sauter. La touche F lance un salto en vol.')+
  action('understood','Compris','Check',true))
 click('understood',back)
}
function settings(){
 modal('settings','Réglages',toggle('sound','Effets sonores',prefs.sound)+toggle('hand','Direction au pouce droit',prefs.left)+
 '<div class="row"><label for="sense">Sensibilité <small id="percent">'+prefs.sensitivity+' %</small></label><input id="sense" type="range" min="60" max="160" step="5" value="'+prefs.sensitivity+'"></div>'+
 (document.fullscreenEnabled?action('screen',document.fullscreenElement?'Quitter le plein écran':'Plein écran',document.fullscreenElement?'Minimize':'Maximize'):'')+
 '<div class="row muted"><span>Rendu 3D</span><span id="engine">'+engineName+'</span></div>'+
 action('about','Crédits et code source','Info')+action('done','Terminé','Check',true))
 click('sound',()=>{prefs.sound=!prefs.sound;audio.enable(prefs.sound);updateAudio();save();$('sound').setAttribute('aria-checked',prefs.sound)})
 click('hand',()=>{prefs.left=!prefs.left;hand();save();$('hand').setAttribute('aria-checked',prefs.left)})
 $('sense').oninput=()=>{prefs.sensitivity=Number($('sense').value);$('percent').textContent=prefs.sensitivity+' %';save()}
 if($('screen'))click('screen',async()=>{try{
   if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()
   settings()
 }catch{$('screen').textContent='Plein écran indisponible'}})
 click('about',credits);click('done',back)
}
function credits(){
 modal('credits','Crédits','<div>Glisse alpine utilise la simulation de <a href="https://github.com/ebbejan/tux-racer-js/tree/8d2a6aea698db0a199ca39f3f4d754a134105bc8" target="_blank" rel="noopener">TuxRacer.js</a> de Jan Ebbe, issue des travaux des équipes de Tux Racer et d’Extreme Tux Racer.</div>'+
 '<div class="muted">Révision 8d2a6ae · Adaptation du 23 décembre 2026. Les 20 pistes importées utilisent les cartes de TuxRacer.js fournies pour cette adaptation. Les trois autres pistes, le panda roux, les massifs illustrés et les commandes ont été créés pour Glisse alpine.</div>'+
 '<a href="./glisse-alpine-source.zip" download>Code source complet (ZIP)</a><a href="./licenses/GPL-2.0.txt" target="_blank">Licence GNU GPL v2</a>'+
 '<div class="muted">Autres licences · '+['three','lucide','nunito-sans','barlow-condensed'].map((v,i)=>'<a target="_blank" href="./licenses/'+v+'.txt">'+['Three.js','Lucide','Nunito Sans','Barlow Condensed'][i]+'</a>').join(', ')+'</div>'+
 action('return','Retour','Check',true))
 click('return',settings)
}
function hand(){$('pads').classList.toggle('lefty',prefs.left)}
function resetInput(){
 keys={};joy=brakePointer=jumpPointer=null;jumpNow=false;trickNow=0;steer=0
 $('thumb').style.transform='translate(-50%,-50%)';$('brake').classList.remove('pressed');$('jump').classList.remove('pressed')
}
function menu(){
 cancelAnimationFrame(raf);dismiss();series=null;mode='menu';resetInput();audio.stop()
 $('scene').hidden=$('hud').hidden=true;$('menu').hidden=false;$('loading').hidden=true
 world?.clear();race=null;select(prefs.index)
}
function pausePanel(){
 modal('pause','Pause','<div class="center">'+chosen().title+' · '+(prefs.station?'Station':'Classique')+'<br>'+meters(Math.floor(race.d))+' / '+meters(race.distance)+'</div>'+
 action('resume','Reprendre','Play',true)+action('retry','Recommencer','RotateCcw')+
 '<div class="row">'+action('options','Réglages','Settings')+action('exit','Menu','House')+'</div>')
 click('resume',resume);click('retry',()=>start());click('options',settings);click('exit',menu)
}
function pause(){
 if(!['run','count'].includes(mode))return
 cancelAnimationFrame(raf);mode='paused';audio.stop();resetInput();$('countdown').hidden=true;pausePanel()
}
function resume(){
 dismiss();resetInput();audio.unlock();last=0;acc=0;mode='run';launchTime=-10;raf=requestAnimationFrame(loop)
}
function finish(){
 mode='finish';resetInput();audio.stop();audio.fx('finish')
 const old=record(prefs.index)
 prefs.records[recordKey(prefs.index)]={time:Math.min(old?.time??Infinity,race.time),count:Math.max(old?.count??0,race.count),style:Math.max(old?.style??0,race.style)};save()
 const totals=series&&{time:series.time+race.time,style:series.style+race.style,stars:series.stars+race.count,cuts:series.cuts+race.shortcuts}
 const more=series&&series.pos+1<series.group.length
 const next=more?series.group[series.pos+1]:routes[(prefs.index+1)%routes.length]
 if(series&&!more){
   const key=recordKey('massif-'+chosen().region),previous=prefs.records[key]
   prefs.records[key]={time:Math.min(previous?.time??Infinity,totals.time),count:Math.max(previous?.count||0,totals.stars),style:Math.max(previous?.style||0,totals.style)}
   save()
 }
 const recap=series?'<div class="recap">'+regions[chosen().region]+' · '+(series.pos+1)+' / '+series.group.length+'<br>'+clock(totals.time)+' · '+totals.stars+' étoiles · '+totals.style+' pts'+(prefs.station?' · Raccourcis '+totals.cuts:'')+'</div>':''
 modal('finish',series&&!more?'Massif terminé':'Arrivée','<div class="center">'+chosen().title+' · '+meters(race.distance)+'</div><div class="score">'+icon('Timer')+clock(race.time)+icon('Star','gold')+race.count+'/'+race.stars.length+'</div>'+
 '<div class="center">'+race.style+' pts'+(prefs.station?' · Raccourcis '+race.shortcuts+' / '+race.cuts.length:'')+'</div>'+
 (old&&race.time<old.time?'<div class="center">Nouveau record de temps</div>':'')+recap+
 (series&&!more?action('endSeries','Plan des pistes','MapIcon',true):action('nextRace',more?'Continuer':'Piste suivante','ChevronsRight',true)+'<div class="center muted">'+next.title+' · '+meters(next.distance)+'</div>')+
 '<div class="row">'+action('again','Rejouer','RotateCcw')+action('home','Menu','House')+'</div>')
 click('again',()=>start())
 if($('nextRace'))click('nextRace',()=>{
   if(more){Object.assign(series,totals);series.pos++}
   select(next.id);start()
 })
 if($('endSeries'))click('endSeries',()=>{menu();courses()})
 click('home',menu)
}
function label(id,value){
 const e=$(id)
 if(e.textContent!==value){e.textContent=value}
 if(e.hidden!==!value)e.hidden=!value
}
function updateHUD(){
 $('clock').textContent=clock(race.time);$('km').textContent=Math.round(race.speed*3.6);$('nStars').textContent=race.count
 $('counter').classList.toggle('hot',race.flash>.14)
 $('distance').style.transform='scaleX('+Math.min(1,race.d/race.distance)+')'
 const cut=race.cuts.find(c=>race.d>=c.a-Math.max(60,race.speed*3)&&race.d<c.a+18)
 const bump=race.bumpAt(race.d)
 label('stage',series?(series.pos+1)+'/'+series.group.length+' · '+chosen().title:'')
 label('scoreRun',race.style?race.style+' pts':'')
 label('turn',race.activeCut?'Sous-bois':cut?(cut.side>0?'Sous-bois à droite':'Sous-bois à gauche')+(race.d<cut.a?' · '+5*Math.ceil((cut.a-race.d)/5)+' m':''):bump?'Bosses':'')
 label('notice',race.bump>.02?'Choc !':race.trick>0?race.figure+(race.combo>1?' × '+race.combo:'')+' +'+race.points:race.cutFlash>0?'Raccourci +250':race.boost>.46?'Accélération !':'')
}
let enginePromise
async function engine(fallback=false){
 const {prepareRenderer}=await import('./world.js')
 const w=await prepareRenderer($('scene'),fallback)
 engineName=w.name;if($('engine'))$('engine').textContent=engineName
 return w
}
function fail(err){
 console.error(err);mode='error';audio.stop();$('loading').hidden=true
 modal('error','Départ impossible','<div>La piste ou le rendu 3D n’a pas pu se charger. Vérifie la connexion et réessaie dans Safari.</div>'+action('returnHome','Menu','House',true));click('returnHome',menu)
}
async function start(){
 if(loading)return
 loading=true;dismiss();audio.unlock();audio.stop();resetInput();hand()
 cancelAnimationFrame(raf);mode='loading';$('loading').hidden=false;$('scene').hidden=false
 try{
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  world?.clear();race=null
  const data=await loadRoute(chosen())
  race=makeRace(prefs.index,ev=>audio.fx(ev),data,prefs.station)
  try{
   world=world||await (enginePromise||engine())
   world.start(race)
  }catch(err){
    console.warn(err);world?.destroy();world=null;enginePromise=null
    try{world=await engine(true);world.start(race)}catch(e){world?.destroy();world=await engine('cpu');world.start(race)}
  }
  $('menu').hidden=true;$('hud').hidden=false;$('nTotal').textContent='/'+race.stars.length
  $('loading').hidden=true;updateHUD();last=0;launchTime=0;extra=0;acc=0;slowFrames=0;quality=1
  $('countdown').hidden=false;$('countdown').textContent='3';mode='count';audio.fx('tick')
  if(document.hidden){pause();return}
  raf=requestAnimationFrame(loop)
 }catch(e){fail(e)}finally{loading=false}
}
function loop(now){
 if(mode!=='run'&&mode!=='count')return
 if(!last)last=now
 const actual=(now-last)*.001,dt=clamp(actual,0,.12);last=now
 if(mode==='count'){
  launchTime+=Math.min(actual,.25)
  const count=Math.max(0,3-Math.floor(launchTime/.62))
  if(count!==3-extra){
    extra=3-count
    $('countdown').textContent=count||'Partez !';audio.fx(count?'tick':'go')
    if(!count){mode='run';acc=0}
  }
 }else{
  if(actual>.031)slowFrames++;else slowFrames=Math.max(0,slowFrames-1)
  if(slowFrames>26&&quality>.65){quality-=.17;world.resize(quality);slowFrames=0}
  $('countdown').hidden=race.time>.5||launchTime<0
  const left=keys.ArrowLeft||keys.KeyA||keys.KeyQ,right=keys.ArrowRight||keys.KeyD
  const command={steer:joy!==null?steer:((right?1:0)-(left?1:0)),brake:brakePointer!==null||keys.ArrowDown||keys.KeyS,jump:jumpNow,held:jumpPointer!==null||keys.Space||keys.ArrowUp||keys.KeyW,trick:trickNow}
  acc+=dt
  while(acc>=1/90&&!race.ended){race.step(1/90,command);command.jump=jumpNow=false;trickLife-=1/90;if(race.air>.12||trickLife<=0)command.trick=trickNow=0;acc-=1/90}
  audio.ride(race.speed,race.steer,race.brake,race.air);updateHUD()
 }
 try{world.render()}catch(e){fail(e);return}
 if(race.ended)return finish()
 raf=requestAnimationFrame(loop)
}
function drive(e){
 const rect=$('stick').getBoundingClientRect()
 const travel=rect.width*.295, dx=e.clientX-rect.left-rect.width/2
 const raw=clamp(dx/travel,-1,1)
 steer=Math.sign(raw)*clamp((Math.abs(raw)-.06)/.94*prefs.sensitivity/100,0,1)
 $('thumb').style.transform='translate(calc(-50% + '+raw*travel+'px),-50%)'
}
const zone=$('steerZone')
zone.onpointerdown=e=>{
 if(joy!==null)return
 joy=e.pointerId;zone.setPointerCapture(joy);drive(e)
}
zone.onpointermove=e=>{if(joy===e.pointerId)drive(e)}
zone.onlostpointercapture=zone.onpointerup=zone.onpointercancel=e=>{
 if(e.pointerId===joy){joy=null;steer=0;$('thumb').style.transform='translate(-50%,-50%)'}
}
function queueFlip(){trickNow=2;trickLife=.32}
function askJump(){
 if(race&&race.air>.12)queueFlip()
 else jumpNow=true
}
$('jump').onpointermove=e=>{if(e.pointerId===jumpPointer&&jumpY-e.clientY>20){queueFlip();jumpY=-Infinity}}
for(const id of ['jump','brake']){
 const btn=$(id),jump=id==='jump'
 btn.onpointerdown=e=>{
   e.preventDefault()
   if((jump?jumpPointer:brakePointer)!==null)return
   btn.setPointerCapture(e.pointerId);btn.classList.add('pressed')
   if(jump){jumpPointer=e.pointerId;jumpY=e.clientY;askJump()}else brakePointer=e.pointerId
 }
 btn.onpointercancel=btn.onpointerup=btn.onlostpointercapture=e=>{
   if((jump?jumpPointer:brakePointer)!==e.pointerId)return
   if(jump)jumpPointer=null;else brakePointer=null
   btn.classList.remove('pressed')
 }
}
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'||e.code==='KeyP'){
  if(!e.repeat){if(page)back();else pause()}
  e.preventDefault();return
 }
 if(page){
  if(page==='atlas')return
  if(e.code==='Tab'){
   const focusables=[...$('dialog').querySelectorAll('button,a,input')],idx=focusables.indexOf(document.activeElement)
   e.preventDefault();focusables[(idx+(e.shiftKey?-1:1)+focusables.length)%focusables.length].focus()
  }
  return
 }
 if(mode==='menu'&&!e.repeat){
   if(e.code==='ArrowRight')select(prefs.index+1)
   if(e.code==='ArrowLeft')select(prefs.index-1)
   if(['Space','Enter'].includes(e.code)&&document.activeElement===document.body){e.preventDefault();start()}
 }else if(mode==='run'||mode==='count'){
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyA','KeyD','KeyS','KeyQ','KeyW','KeyF'].includes(e.code)){
   e.preventDefault();keys[e.code]=true
   if((e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW')&&!e.repeat)askJump()
   if(e.code==='KeyF'&&race.air>.12)queueFlip()
  }
 }
})
window.addEventListener('keyup',e=>{delete keys[e.code]})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('blur',()=>{resetInput();pause()})
window.addEventListener('resize',()=>{
  if(world&&race&&!loading){resetInput();world.resize(quality);world.render()}
})
document.addEventListener('contextmenu',e=>e.preventDefault())
document.addEventListener('gesturestart',e=>e.preventDefault())
$('app').addEventListener('touchmove',e=>{if(!page)e.preventDefault()},{passive:false})
// Load and initialize the GPU backend while the user selects a course.
enginePromise=engine().catch(()=>engine(true)).catch(()=>engine('cpu')).then(w=>{world=w;return w}).catch(e=>{console.warn(e);enginePromise=null;return null})
