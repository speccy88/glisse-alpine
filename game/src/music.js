// One decoded track at a time. Streaming the long track avoids keeping a
// four-minute stereo buffer in RAM. The same media element is reused on iOS.
export function soundtrack(prefs){
 let media,ctx,gain,source,paused=false,unlocked=false,attempt=0,inRace=false,region=0
 const tracks={menu:'station-menu',funk:'funk',race:'descente',cipher:'cipher'}
 const titles={menu:'Menu de la station',race:'Descente alpine',cipher:'Cipher',funk:'Funk Game Loop'}
 function choice(){
  if(!inRace)return prefs.lobbySong||'menu'
  return (prefs.raceSong&&prefs.raceSong!=='auto')?prefs.raceSong:([1,3].includes(region)?'cipher':'race')
 }
 function level(){
  return !prefs.music||document.hidden?0:(prefs.volume/100)*(paused?.23:.72)
 }
 function volume(){
  if(gain)gain.gain.setTargetAtTime(level(),ctx.currentTime,.07)
  else if(media)media.volume=level()
 }
 function notify(message){
  const label=document.getElementById('musicNow')
  if(label)label.textContent=message
 }
 function unlock(){
  if(!unlocked){
   unlocked=true
   media=new Audio();media.preload='none';media.loop=true;media.playsInline=true
   try{
    const AudioCtx=window.AudioContext||window.webkitAudioContext
    ctx=new AudioCtx()
    gain=ctx.createGain();gain.gain.value=0
    source=ctx.createMediaElementSource(media);source.connect(gain);gain.connect(ctx.destination)
   }catch{ctx=gain=null}
   media.addEventListener('error',()=>{notify('Musique indisponible. Vérifie ta connexion.')})
   media.addEventListener('playing',()=>notify(titles[choice()]))
  }
  if(ctx?.state==='suspended'||ctx?.state==='interrupted')ctx.resume().catch(()=>{})
  update()
 }
 function update(){
  if(!unlocked)return
  const n=++attempt,key=choice()
  if(!prefs.music||document.hidden){media.pause();notify('Musique en pause');return}
  if(key!==media.dataset.track){
   media.dataset.track=key
   media.src='./music/'+tracks[key]+'.mp3'
  }
  volume()
  if(media.paused)media.play().catch(()=>{if(n===attempt)notify('Touche l’écran pour reprendre la musique.')})
  else notify(titles[key])
 }
 document.addEventListener('visibilitychange',update)
 window.addEventListener('pagehide',()=>media?.pause())
 window.addEventListener('pageshow',update)
 return {unlock,update,volume,current:()=>!prefs.music?'Musique en pause':titles[choice()],
  scene(v,r=0){inRace=v;region=r;paused=false;update()},pause(v){paused=v;volume()}}
}
