import {journey,stageNumber,available,sectionOpen,target,passes,currentStage,completed} from './career.js'
import {routes,regions,massifs} from './catalog.js'
const $=id=>document.getElementById(id)
const colors=['#008552','#176ad3','#112f54']
export function createMap({chosen,prefs,select,record,clock,click,meters,icon,save,back,startSeries,start}){
 let list=false,hasPlan=false
 function build(){
  let lines='',nodes=''
  $('ranges').innerHTML=regions.map(name=>'<span>'+name+'</span>').join('')
  massifs.forEach((group,j)=>{
   const base=j*200+100
   group.forEach((r,i)=>{
    const scale=325/(group.length-1)
    const offsets=[[0,-38,33,-25,12],[12,49,-28,17,-9],[-5,-44,27,-17,10],[10,-29,33,-30,4],[-7,38,-26,10,0]][j]
    const x=base+offsets[i],y=74+i*scale
    const dx=i+1===group.length?base:base+offsets[i+1]
    const dy=i+1===group.length?455:y+scale
    const k=(i+j)%2===0?-1:1
    const rise=dy-y,mid=(x+dx)/2
    const line='M'+x+' '+y+' C'+(x+k*49)+' '+(y+rise*.39)+' '+(dx+k*8)+' '+(dy-rise*.46)+' '+dx+' '+dy
    const alt='M'+x+' '+y+' Q'+(mid-k*54)+' '+(y+rise*.53)+' '+dx+' '+dy
    lines+='<g fill="none" stroke-linecap="round"><path d="'+line+'" stroke="white" style="stroke-width:9"/><path d="'+line+'" stroke="'+colors[r.rank]+'" style="stroke-width:5"/><g class="branch"><path d="'+alt+'" stroke="white" style="stroke-width:6"/><path d="'+alt+'" stroke="#038673" style="stroke-width:3.6" stroke-dasharray="6 7"/></g></g>'
    nodes+='<button class="node" id="pin'+r.id+'" style="left:'+x/10+'%;top:'+y/5+'%;--color:'+colors[r.rank]+'" aria-label="'+r.title+', '+r.level+', '+regions[j]+'"><span>'+stageNumber(r.id)+'</span></button>'
   })
  })
  $('nodes').innerHTML=nodes
  $('trails').innerHTML=lines
  routes.forEach(r=>click('pin'+r.id,()=>{select(r.id);refresh()}))
  hasPlan=true
 }
 function refresh(){
  const r=chosen(),rec=record(r.id),g=massifs[r.region]
  $('station').setAttribute('aria-pressed',prefs.station)
  $('classic').setAttribute('aria-pressed',!prefs.station)
  $('modeInfo').textContent=prefs.station?'Les pointillés indiquent les raccourcis en sous-bois. Les bosses sont sur la piste principale.':'Relief d’origine, sans les raccourcis, les bosses ajoutées ni les skieurs.'
  $('paper').classList.toggle('classic',!prefs.station)
  for(const t of routes){
   const pin=$('pin'+t.id)
   pin.setAttribute('aria-pressed',t===r)
   const lock=!available(prefs,t.id)
   pin.classList.toggle('completed',passes(prefs,t.id))
   pin.classList.toggle('locked',lock)
   pin.setAttribute('aria-label',stageNumber(t.id)+'. '+t.title+', '+t.level+', '+regions[t.region]+(lock?', verrouillée':''))
   pin.querySelector('span').innerHTML=stageNumber(t.id)+(lock?icon('LockKeyhole'):'')
  }
  const locked=!available(prefs,r.id),groupLocked=!sectionOpen(prefs,g),goal=target(r.id,prefs.station)
  $('go').innerHTML=locked?icon('LockKeyhole')+'Piste '+stageNumber(currentStage(prefs)):icon('Play')+'Jouer'
  $('go').setAttribute('aria-label',locked?'Afficher la piste accessible':'Jouer')
  $('traverse').disabled=groupLocked
  $('traverse').firstChild.outerHTML=icon(groupLocked?'LockKeyhole':'MountainSnow')
  $('seriesLength').textContent=groupLocked?g.filter(t=>available(prefs,t.id)).length+' / '+g.length+' accessibles':g.length+' pistes · '+meters(g.reduce((a,t)=>a+t.distance,0))
  const bestSeries=record('massif-'+r.region)
  if(!groupLocked&&bestSeries)$('seriesLength').innerHTML+='<br>'+clock(bestSeries.time)+' · '+bestSeries.style+' pts'
  $('traverse').setAttribute('aria-label','Enchaîner les '+g.length+' pistes du massif '+regions[r.region])
  const prev=journey[stageNumber(r.id)-2]
  const line=locked?'Il faut '+target(prev.id,prefs.station)+' étoiles sur '+prev.title:
    '<span class="level l'+r.rank+'"></span>'+r.level+' · '+meters(r.distance)+' · '+(rec?.count||0)+(passes(prefs,r.id)?' ★ ✓':' / '+goal+' ★')
  $('selection').innerHTML='<small>'+regions[r.region]+' · Piste '+stageNumber(r.id)+'</small><strong>'+r.title+'</strong><div>'+line+'</div>'
  if(list){
   $('routeList').innerHTML=journey.map(t=>{
    const best=record(t.id),ok=available(prefs,t.id)
    const detail=!ok?icon('LockKeyhole'):'<small>'+(best?.count||0)+(passes(prefs,t.id)?' ★ ✓':' / '+target(t.id,prefs.station)+' ★')+'<br>'+(best?clock(best.time):'')+'</small>'
    return '<button class="rowTrack '+(!ok?'locked':'')+'" id="row'+t.id+'" aria-pressed="'+(r===t)+'"><b>'+stageNumber(t.id)+'</b><span class="level l'+t.rank+'"></span><span>'+t.title+'<small>'+regions[t.region]+' · '+t.level+' · '+meters(t.distance)+'</small></span>'+detail+'</button>'
   }).join('')
   routes.forEach(t=>click('row'+t.id,()=>{select(t.id);refresh();$('row'+t.id).focus({preventScroll:true})}))
  }
 }
 function center(){
  if(list)$('row'+chosen().id).scrollIntoView({block:'center',inline:'nearest'})
  else $('scrollPlan').scrollLeft=$('pin'+chosen().id).offsetLeft-$('scrollPlan').clientWidth/2
 }
 function view(v){
  list=v
  $('scrollPlan').hidden=list;$('routeList').hidden=!list
  $('listToggle').innerHTML=icon(list?'MapIcon':'List')+(list?'Plan':'Liste')
  refresh();center()
 }
 click('listToggle',()=>view(!list))
 click('station',()=>{prefs.station=true;save();select(chosen().id);refresh()})
 click('classic',()=>{prefs.station=false;save();select(chosen().id);refresh()})
 click('closeMap',back);click('go',()=>{
  if(available(prefs,chosen().id))start()
  else{select(currentStage(prefs));refresh();center()}
 });click('traverse',startSeries)
 window.addEventListener('resize',()=>{if(!$('atlas').hidden)center()})
 return ()=>{
  if(!hasPlan)build()
  $('atlas').hidden=false
  $('closeMap').focus({preventScroll:true});view(false)
 }
}
