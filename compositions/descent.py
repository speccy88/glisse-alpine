#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-2.0-only
# Glisse alpine • Musique de descente • 2026
# Le code de synthèse est diffusé sous GNU GPL v2. Les mélodies, la partition et
# l’enregistrement original produits par ce script sont dédiés au domaine public
# sous CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/).
"""Reconstruction : python3 descent.py
Nécessite Python 3, NumPy, SciPy et FFmpeg avec libmp3lame. Aucun échantillon externe.
Unité musicale = double croche. Mesures numérotées à partir de zéro.
La boucle de 48 mesures en 4/4 fait exactement 80 s à 144 BPM.
"""
from pathlib import Path
from functools import lru_cache
import json, subprocess, re
import numpy as np
from scipy import signal, ndimage

SR, BPM, BARS = 48000, 144, 48
STEP = 60 / BPM / 4
N = round(BARS * 16 * STEP * SR)
OUT = Path(__file__).with_name("descent.mp3")
rng = np.random.default_rng(882314)
pi2 = 2 * np.pi
sin, exp, clip = np.sin, np.exp, np.clip
hz = lambda p: 440 * 2**((p-69)/12)
def clock(d): return np.arange(round(d*SR)) / SR
def filt(y, cutoff, kind='lowpass', n=2):
    return signal.sosfilt(signal.butter(n, cutoff, fs=SR, btype=kind, output='sos'), y, axis=0)
def noise(t, lo=0, hi=0):
    a = rng.normal(0,1,len(t))
    if lo: a=filt(a,lo,'highpass')
    if hi: a=filt(a,hi)
    return a / (np.std(a)+1e-8)
def env(t,d,attack,release):
    return np.minimum(1,t/attack)*np.minimum(1,clip(1-(t-d)/release,0,1)**2)
def osc(x): return sin(pi2*x)
def saw(x): return 2*(x-np.floor(x+.5))
def stereo(l,r): return np.column_stack((l,r)).astype('f')
def track(): return np.zeros((N,2),dtype='f')
drums,bass,pads,lead,arp,fx=[track() for _ in range(6)]
pump=np.ones(N,dtype='f')
def add(bus,pos,wave,amp=1,pan=0):
    """Addition circulaire pour garder les queues de notes au début du cycle."""
    i=round(pos*STEP*SR)%N
    p=amp*np.sqrt(np.array([1-pan,1+pan],dtype='f'))
    wave=wave if wave.ndim==2 else wave[:,None]
    n=min(N-i,len(wave))
    bus[i:i+n]+=wave[:n]*p
    if n<len(wave):bus[:len(wave)-n]+=wave[n:]*p

# Grosse caisse, caisse claire, claquement de mains et cymbales de synthèse.
def kick():
    t=clock(.41)
    phase=49*t+1.25*(1-exp(-t/.022))+.49*(1-exp(-t/.0031))
    body=1.4*osc(phase)*exp(-t*9.6)+.16*osc(2*phase+.15)*exp(-t*18)
    click=.19*noise(t,2400,9100)*exp(-t*380)
    return (np.tanh(body*1.4)+click)*env(t,.27,.00035,.14)
def snare():
    t=clock(.39)
    f=184*t+.83*(1-exp(-t/.012))
    skin=osc(f)*exp(-t*18)+.29*osc(324*t+.13)*exp(-t*28)
    clap=0.
    for lag in (.002,.009,.018,.026):
        u=np.maximum(0,t-lag)
        clap+=np.where(t>=lag,exp(-u*(105 if lag<.02 else 17)),0)
    fizz=noise(t,3200,11500)*exp(-t*25)
    l,r=[.18*clap*noise(t,850,6100)+.20*fizz+.56*skin for _ in range(2)]
    return np.tanh(stereo(l,r)*1.28)*env(t,.21,.00035,.18)[:,None]
def hat(d,open_hat=False):
    t=clock(d)
    metal=sum(osc(f*t+.14) for f in (4838,5390,6911,8813,10090,11004))*.15
    n=noise(t,6250,14600)+metal
    return .62*np.tanh(n*.65)*exp(-t*(3.35 if open_hat else 4.9)/d)*env(t,d*.6,.0005,d*.4)
def tom(note):
    t=clock(.36)
    return np.tanh(1.7*osc(hz(note)*t+1.4*(1-exp(-t/.017)))*exp(-t*14))*env(t,.21,.0005,.15)
def crash():
    t=clock(2.6)
    def side():
        return (.4*noise(t,6900,14600)+.12*noise(t,3000,9900))*(exp(-t*2.1)+exp(-t*19)*.27)*env(t,1.65,.002,.95)
    return stereo(side(),side())
K,S,C=kick(),snare(),crash()
hat_bank=[hat(d) for d in (.092,.060,.072,.084)]
OH=hat(.30,True)
T=[tom(n) for n in (54,49,45)]
def drum(pos,amp):
    add(drums,pos,K,.73*amp)
    i=round(pos*STEP*SR)%N
    t=clock(.32)
    side=(1-.6*amp*exp(-np.maximum(t-.025,0)*12))*np.ones_like(t)
    j=np.arange(i,i+len(t))%N
    pump[j]=np.minimum(pump[j],side)

# Clavier à double oscillateur, basse mono, lead modulé, arpèges numériques.
@lru_cache(maxsize=320)
def synth(kind,note,length,glide=0):
    d=STEP*length
    release={'pad':.42,'stab':.11,'bass':.038,'lead':.14,'bell':.38,'answer':.22}[kind]
    t=clock(d+release)
    f=hz(note)
    p=f*t
    if kind=='bass':
        p+=.025*(1-exp(-120*t))
        # La fondamentale et les deux premiers partiels restent lisibles en mono.
        tone=.76*osc(p)+.31*osc(2*p+.1)+.17*osc(3*p+.13)
        grit=filt(saw(p*2)+.23*saw(p*4),1300)
        y=np.tanh(1.25*tone+(.19+.55*exp(-22*t))*grit)
        return (.89+.11*exp(-t*18))*env(t,d,.003,release)*y
    if kind in ('pad','stab'):
        pluck=kind=='stab'
        e=env(t,d,.005 if pluck else .115,release)
        e*=.31+.69*exp(-t*11) if pluck else .84+.16*osc(.9*t+note*.16)
        def side(sign):
            q=p*(1+sign*.0043)+sign*.013*osc(2.7*t)
            s=.43*osc(p)+.44*saw(q)+.28*saw(p*(1-sign*.0028)+.23)+.11*osc(2*q)
            return (filt(s,2950 if pluck else 1380)+exp(-t*12)*.10*filt(saw(p*2),5000))*e
        return stereo(side(-1),side(1))
    if kind=='bell':
        y=osc(p+.16*exp(-t*15)*osc(p*2))+.13*osc(2.002*p)+.07*osc(3.01*p)
        return y*env(t,d,.003,release)*(.14+.86*exp(-10*t))
    # Portamento léger sur les notes d’appui, vibrato lent après l’attaque.
    p+=f*(2**(glide/12)-1)*.026*(1-exp(-t/.026))
    p+=.061*osc(5.7*t)*clip((t-.075)/.24,0,1)
    e=env(t,d,.009,release)*(.76+.24*exp(-t*7))
    if kind=='answer':
        return e*(.79*osc(p+.07*osc(p*2))+.2*osc(p*2))*exp(-t*1.7)
    def side(sign):
        q=p*(1+.0035*sign)
        y=.61*osc(p+.12*exp(-t*6)*osc(2*p))+.26*osc(q+.03*sign)+.15*osc(2*q+.12)
        y+=.31*filt(saw(p*(1-.004*sign)+.1),4150)
        return np.tanh(y*1.17)*e
    return stereo(side(-1),side(1))

# Harmonie. Note de basse puis renversement à quatre voix de chaque accord.
chords={
 'D':(38,[54,57,61,64]), 'E':(40,[52,56,59,61]), 'A':(33,[52,57,59,61]),
 'C':(37,[52,56,59,61]), 'F':(30,[52,57,61,66]), 'B':(35,[54,57,61,62]),
 'S':(37,[54,56,59,61]), 'X':(37,[53,56,59,61]), 'U':(40,[52,57,59,62])
}
progression=['DECFDEAX','FDAEBDEX','DACFBFUE','BCDFDBSX','FDAEBDEX','DECFBCFE']
# Mélodie. Triplets de position (double croche), hauteur MIDI et durée.
A=[
 [(0,73,2.6),(3,76,1.7),(6,78,3.7),(10,76,1.5),(12,73,2.9)],
 [(0,71,2.5),(3,73,1.4),(5,69,3.2),(10,66,1.6),(12,69,1.3),(14,71,1.7)],
 [(0,73,4.7),(6,76,1.7),(8,73,1.4),(10,71,2.5),(13,69,1.8)],
 [(0,68,2.6),(3,71,2.4),(6,73,3.4),(11,71,1.4),(13,68,2.3)],
 [(0,69,2.7),(3,73,2.2),(6,78,3.7),(11,76,1.3),(13,73,2.4)],
 [(0,74,3.9),(5,73,1.7),(7,69,2.4),(10,66,1.5),(12,69,3.2)],
 [(0,68,2.3),(3,71,2.4),(6,73,2.6),(9,76,2.2),(12,80,2.6)],
 [(0,77,4.8),(6,73,2.6),(10,68,1.6),(12,71,1.3),(14,73,1.5)]]
B=[
 [(0,69,3.8),(6,73,2.5),(10,76,3.6)],
 [(2,73,2.1),(5,71,1.6),(7,69,4.3),(13,64,2.5)],
 [(0,68,3.3),(4,71,1.2),(6,73,3.6),(12,76,2.7)],
 [(0,78,5.8),(8,76,1.5),(10,73,3.1)],
 [(2,71,2.2),(5,74,2.3),(8,78,4.5)],
 [(0,76,2.5),(3,73,2.2),(6,69,6.1)],
 [(0,71,2.2),(3,74,2.2),(6,76,4.8),(12,74,2.7)],
 [(0,71,5.3),(8,68,2.2),(11,69,1.7),(13,71,2.5)]]
Ctheme=[
 [(0,73,1.7),(3,69,2.2),(6,76,3.3),(11,73,1.7),(14,69,1.5)],
 [(0,68,2.6),(4,71,1.7),(6,73,5.4),(12,71,1.2),(14,68,1.5)],
 [(0,64,2.5),(3,68,2.3),(6,71,4.5),(12,73,2.2)],
 [(0,69,6.6),(8,66,1.7),(11,69,2),(14,73,1.5)],
 [(0,78,2.7),(3,76,1.6),(6,74,3.4),(10,73,1.7),(12,71,3.3)],
 [(0,68,3.6),(5,71,1.5),(7,73,3.2),(12,76,2.7)],
 [(0,78,2.8),(3,81,2.1),(6,76,2.1),(9,73,2.5),(12,69,3)],
 [(0,71,4.5),(6,68,2.5),(10,64,3.2)]]

for bar in range(BARS):
    section,i=divmod(bar,8)
    base=bar*16
    name=progression[section][i]
    root,notes=chords[name]
    bridge=section==3
    full=section in (1,4,5)
    breath=bar in (7,15,23,31,39,47)
    # Trois rythmes complémentaires, avec une reprise plus dense.
    kicks=[0,4,8,12]
    if section==2:kicks=[0,3,6,10] if i%2==0 else [0,6,8,11]
    if bar in (3,11,19,35,43): kicks.append(14)
    if bridge:kicks=[] if i<4 else [0,8] if i<6 else [0,4,8,12]
    if breath:kicks=([0,4,8] if bar!=31 else [0,4])
    for p in kicks:drum(base+p,.8 if p in (3,6,11,14) else 1)
    if not bridge or i>=4:
        for p in (4,12):
            if breath and p==12:continue
            add(drums,base+p+.025,S,.47 if full else .41)
        if i%2 and not breath:add(drums,base+15.1,S,.096,-.21)
        if i%4==2:add(drums,base+7.09,S,.085,.23)
    elif i%2: add(drums,base+12,S,.15,.21)
    for p in range(16):
        if breath and p>=12:continue
        if bridge and i<4:
            if p in (2,10):add(drums,base+p,OH,.065,-.22)
            continue
        if p%4==2:
            add(drums,base+p+.045,OH,.20 if full else .165,.19)
        elif p%2==0 or (full and p%4==3) or (section==2 and p in (1,7,9,13,15)):
            add(drums,base+p+(.09 if p%2 else .008),hat_bank[(p+i)%4],(.12 if p%2==0 else .077)*rng.uniform(.83,1.12),(-.36 if p%4==0 else .32))
    if not bridge and i in (1,3,5):
        for p in (3,11,14):
            add(drums,base+p+.04,hat_bank[1],.105,-.55)
    if breath:
        if bar in (7,23,47):
            for j,p in enumerate((12,13.5,14.5)):add(drums,base+p,T[j],.26+j*.038,.42-.39*j)
        else:
            for j,p in enumerate((10,11,12,12.5,13,13.5,14)):
                add(drums,base+p,S,.15+.025*j,.26*osc(j*.28))
    if i==0 or (bar==28):add(fx,base,C,.195 if bridge else .25)
    # La ligne de basse repose sur les interruptions et les anticipations.
    figure=[(0,1.45,0),(2,1.7,0),(5,2.3,0),(7.5,.56,12),(9,2.4,0),(12,1.1,0),(14,1.52,12)]
    if i%2:figure=[(0,2.55,0),(3,1.52,12),(6,1.78,0),(8,1.5,0),(10,1.25,7),(13,2.4,0)]
    if section==2:figure=[(0,2.4,0),(3,1.9,0),(6,2.5,12),(10,2.31,0),(14,1.29,7)]
    if bridge:figure=[(0,7.0,0),(8,5.4,0)] if i<6 else [(0,3.1,0),(4,3.2,0),(8,3.5,0),(12,2.3,12)]
    for p,d,off in figure:
        if breath and p>=12: continue
        add(bass,base+p,synth('bass',root+off,d),(.20 if bridge else .30)*(.81 if off else 1))
    for j,n in enumerate(notes):
        pan=[-.24,.32,.18,-.29][j]
        add(pads,base,synth('pad',n,12.7 if breath else 15.2),.123 if bridge else .078,pan)
        if bridge:continue
        chops=([2,6,10,14] if section in (0,1) else [2,5,10,13] if section==2 else [2,5,7,10,14])
        for p in chops:
            if breath and p>=12: continue
            add(pads,base+p+.025,synth('stab',n,1.30 if p!=5 else .79),.123 if full else .102,pan)
    pattern=[1,3,2,0,2,3,1,2] if i%2==0 else [0,2,3,2,1,3,0,1]
    for j,n in enumerate(pattern):
        if breath and j>=6:continue
        if section in (1,5) and j%2==0:continue
        if section==2 and i%2==0 and j<4:continue
        p=base+j*2+.02
        gain=[.082,.054,.074,.115,.072,.052][section]
        add(arp,p,synth('bell',notes[n]+12,1.36),gain*(1 if j%2==0 else .83),.55*osc(j*.33+i*.22))
    # La mélodie alterne deux cellules et un pont plus calme à mi-parcours.
    melody=[Ctheme,A,B,B,A,Ctheme][section][i]
    if section==0 and i<4:melody=[melody[0],melody[2]]
    if bridge:
        melody=[[(0,66,6.7),(10,69,3.8)],[(2,68,6.5),(10,71,4.7)],
                [(0,73,10.5)],[(0,69,7.5),(10,66,3.9)],
                [(0,69,5),(6,73,5),(12,76,3)],[(0,74,3),(4,73,3),(8,71,5)],
                [(0,73,5.1),(6,78,6.1)],[(0,77,5.4),(6,73,3.4)]][i]
    if section==4 and i in (1,3,5,7):
        melody=[[(0,81,3.5),(5,78,2.5),(8,76,1.45),(10,73,3.4),(14,69,1.7)],
                [(0,71,2.2),(3,76,2.3),(6,80,2.3),(9,76,1.7),(11,73,2.6),(14,71,1.55)],
                [(0,74,2.5),(3,78,2.2),(6,81,4.5),(12,78,3)],
                [(0,77,2.2),(3,73,2.2),(6,71,1.6),(8,68,2.5),(11,73,2.8)]][i//2]
    for j,(p,n,d) in enumerate(melody):
        glide=-1 if j==0 and d>2.5 else 0
        gain=[.16,.195,.177,.14,.20,.186][section]
        add(lead,base+p,synth('answer' if bridge and i<4 else 'lead',n,d,glide),gain*(1 if j==0 or d>2 else .87))
        if section==4 or (section==5 and i>=4):
            add(lead,base+p+.025,synth('answer',n-12,d),.091,-.16)
        if section==2 and j==0:
            add(arp,base+p+3.04,synth('answer',n+12,1.36),.064,.47)
    if section==3 and i>=4:
        for p in range(0,16,2 if i<6 else 1):
            if i==7 and p>=10:continue
            add(drums,base+p,S,.036+.14*((i-4)*16+p)/64)
    if i==7 or bar in (27,):
        t=clock(2.65)
        k=t/t[-1]
        sweep=noise(t,1400,9100)*k**2.4
        rising=osc(120*t+126*t*t+8*t**4)*k**3
        v=(sweep*.057+rising*.037)*env(t,t[-1]-.09,.015,.09)
        add(fx,base+16-len(t)/(STEP*SR)-.13,stereo(v,np.roll(v,661)),1 if bar==31 else .67)

def wrap_filter(x,hz,kind):
    return filt(np.concatenate([x[-SR:],x]),hz,kind)[SR:].astype('f')
def space(x):
    # Réverbération stéréo, réponse synthétique à diffusion croissante.
    x=wrap_filter(x,460,'highpass')
    t=clock(1.22)
    stereo_wet=np.empty_like(x)
    for j in range(2):
        impulse=noise(t,450,5150)*exp(-t*4.8)*clip((t-.012)*75,0,1)
        impulse/=np.linalg.norm(impulse)
        for ms,level in [(19,.32),(34,.29),(57,.22),(83,.17)]:
            impulse[round((ms+j*3)*SR/1000)] += level
        convolved=signal.oaconvolve(x[:,j],impulse.astype('f'))
        stereo_wet[:,j]=convolved[:N]
        stereo_wet[:len(impulse)-1,j]+=convolved[N:]
    return stereo_wet
# Retards croisés à la croche pointée. Les queues sont réinjectées en début de boucle.
echo=wrap_filter(lead+.65*arp,520,'highpass')
echo=wrap_filter(echo,4650,'lowpass')
for j,level in enumerate([.25,.102,.045],1):
    side=.7 if j%2 else -.7
    fx+=np.roll(echo[:,::-1],round(3*STEP*SR*j),axis=0)*level*np.array([1-side,1+side])
fx+=space(.18*lead+.21*arp+.11*pads+.044*drums)
# Compression de la basse et des claviers déclenchée par chaque grosse caisse.
duck=pump[:,None]
music=bass*duck+pads*(.28+.72*duck)+lead*(.78+.22*duck)+arp*(.55+.45*duck)
mix=drums+music+fx*(.55+.45*duck)
mix=wrap_filter(mix,29,'highpass')
mix=wrap_filter(mix,16400,'lowpass')
# Écrêtage doux et réduction anticipée des transitoires sur les deux canaux à la fois.
mix=np.tanh(1.16*mix)
peak=np.max(np.abs(mix),axis=1)
future=ndimage.maximum_filter1d(peak,size=1280,mode='wrap')
gain=ndimage.uniform_filter1d(np.minimum(1,.76/(future+1e-7)),size=580,mode='wrap')
mix*=gain[:,None]

def ffmpeg(args,source=None):
    return subprocess.run(['ffmpeg','-hide_banner','-nostdin','-nostats','-y',*args],input=source,capture_output=True,check=True)
def measure(args,source=None):
    result=ffmpeg([*args,'-af','loudnorm=I=-16:LRA=9:TP=-1.5:print_format=json','-f','null','-'],source)
    stats=json.loads(re.findall(rb'\{[^\}]+\}',result.stderr)[-1])
    return tuple(float(stats[x]) for x in ('input_i','input_tp','input_lra'))
pcm=['-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0']
def encode(db):
    ffmpeg([*pcm,'-af',f'volume={db:.5f}dB','-ar',str(SR),'-c:a','libmp3lame','-b:a','160k',
        '-write_xing','1','-metadata','title=Glisse alpine - Descente','-metadata','copyright=CC0 1.0',str(OUT)],
        mix.astype('<f4',copy=False).tobytes())
    return measure(['-i',str(OUT)])
loud,tp,lra=measure(pcm,mix.astype('<f4',copy=False).tobytes())
db=min(-15.7-loud,-1.6-tp)
for i in range(3):
    loud,tp,lra=encode(db)
    if abs(loud+16)<.2 and tp<=-1.25:break
    db+=min(-16-loud,-1.4-tp)
audio=np.frombuffer(ffmpeg(['-i',str(OUT),'-f','f32le','-']).stdout,dtype='<f4').reshape((-1,2))
assert len(audio)==N, 'Unexpected gapless length'
assert tp<-.9 and np.max(np.abs(audio))<1
print(f'{OUT.name}: {len(audio)/SR:.2f} s, {loud:.2f} LUFS, crête {tp:.2f} dBTP, dynamique {lra:.2f} LU, {OUT.stat().st_size} octets')
print('Raccord (amplitude absolue, médiane des variations):',np.max(abs(audio[0]-audio[-1])),np.median(np.abs(np.diff(audio,axis=0))))
