#!/usr/bin/env python3
# SPDX-License-Identifier: CC0-1.0
"""Glisse alpine | Musique du menu, partition originale et synthèse sans échantillons.
Lancer python3 station-menu.py dans ce dossier. Dépendances: NumPy, SciPy et FFmpeg avec libmp3lame.
La composition, l'arrangement, le script et l'enregistrement sont mis à disposition sous CC0 1.0.
"""
import os, math, struct, subprocess, re, wave
from pathlib import Path
import numpy as np
from scipy import signal as sg

P = Path(__file__).resolve().parent
os.chdir(P)
SR, BEAT = 48000, .528   # 22 trames MP3 par noire, 2 816 trames par boucle
NB = 32
N = int(round(SR*BEAT*4*NB))
TAU = math.tau
rng = np.random.default_rng(24476)
rnd = rng.uniform
tiny = np.float32
def times(seconds):
    return np.arange(round(SR*seconds),dtype=tiny)/SR

# Nom, note de basse (notation scientifique), renversement de piano électrique
notes = 'C C# D D# E F F# G G# A A# B'.split()
def num(s):
    if type(s)==int: return s
    return notes.index(s[:-1])+12*(1+int(s[-1]))
def pitch(n): return 440*2**((n-69)/12)
harmony = {
 'Gmaj9':  ('G1','B3 D4 F#4 A4'),
 'F#m7':   ('F#1','A3 C#4 E4 F#4'),
 'Em9':    ('E1','G3 B3 D4 F#4'),
 'A13':    ('A1','G3 B3 C#4 F#4'),
 'Dmaj9':  ('D2','A3 C#4 E4 F#4'),
 'F#m/C#': ('C#2','A3 C#4 E4 F#4'),
 'Bm9':    ('B1','A3 C#4 D4 F#4'),
 'E9':     ('E1','G#3 B3 D4 F#4'),
 'A6/9':   ('A1','A3 B3 C#4 F#4'),
 'A7sus':  ('A1','G3 B3 D4 E4'),
 'G6/9':   ('G1','A3 B3 D4 E4'),
 'D6/9':   ('D2','A3 B3 E4 F#4')
}
chords = [
 'Gmaj9','F#m7','Em9','A13','Dmaj9','Bm9','Em9','A7sus',
 'Gmaj9','F#m7','Bm9','E9','Em9','F#m7','G6/9','A13',
 'Dmaj9','F#m/C#','Bm9','A6/9','Gmaj9','F#m7','Em9','A7sus',
 'Gmaj9','F#m7','Em9','A13','Dmaj9','Bm9','Em9','A13'
]
# Mélodie principale. Chaque paire correspond à la position (double croche, de 0 à 15)
# et à la hauteur. La durée est déterminée par l'écart avec la note suivante.
themes = [
 '2 B4 5 D5 7 F#5 11 E5 14 D5', '1 C#5 6 A4 9 C#5 12 E5',
 '0 B4 4 A4 6 G4 9 B4 14 D5', '2 E5 5 F#5 10 C#5 14 B4',
 '0 A4 5 F#4 7 A4 10 C#5 12 D5','2 B4 6 F#4 10 A4 13 D5',
 '0 E5 3 D5 6 B4 12 A4 14 G4','2 A4 5 B4 7 E5',
 '0 F#5 3 D5 6 B4 9 D5 14 A5','1 E5 5 C#5 8 A4 12 C#5',
 '2 D5 4 F#5 7 A5 10 F#5 14 E5','0 D5 6 B4 10 G#4 14 B4',
 '0 G4 3 B4 6 E5 12 D5','2 C#5 6 A4 10 F#4 14 A4',
 '0 B4 4 D5 7 E5 11 B4 14 G4','1 A4 7 E5 10 C#5',
 '2 F#4 6 A4 12 E5','5 C#5 12 A4',
 '3 B4 6 D5 12 F#5','0 E5 8 C#5',
 '0 B4 5 D5 9 A4 14 F#4','2 A4 7 C#5 12 E5',
 '0 G5 3 E5 6 B4 10 A4 14 G4','2 B4 6 D5 10 E5 14 A4',
 '2 B4 5 D5 7 F#5 11 E5 14 D5', '1 C#5 6 A4 9 C#5 12 E5 15 F#5',
 '2 G5 6 E5 9 B4 12 D5', '0 C#5 5 E5 7 F#5 10 C#5 14 A4',
 '0 D5 5 F#5 8 A5 12 E5','2 F#5 6 D5 10 B4 14 F#4',
 '0 G4 4 B4 6 D5 9 E5 14 B4','1 C#5 6 A4 9 E4 12 F#4'
]
answers = {1:'14 A5',3:'7 E6 13 C#6',5:'3 F#5 8 D5',7:'9 D6 12 B5 14 A5',
 9:'6 A5 13 E6',11:'4 B5 9 F#5',13:'5 A5 12 E5',15:'12 A5 14 E5',
 16:'10 A5',17:'0 E5 10 F#5',18:'1 D5 10 A5',19:'5 E5 12 F#5',
 21:'1 C#6 10 A5',23:'8 E6',25:'5 A5 10 F#5',27:'2 A5 13 E6',29:'8 F#5 14 D5',31:'4 E5 10 C#5'}
def pairs(s):
    m=s.split()
    return [(int(k),v) for k,v in zip(m[0::2],m[1::2])]

# Instruments procéduraux. Enveloppes en secondes, interpolation de phase continue.
def gate(t,d,a,r):
    return (1-np.exp(-t/a))*np.exp(-np.maximum(0,t-d)/r)
def noise(t,cut,kind='lowpass'):
    return sg.sosfilt(sg.butter(2,cut,btype=kind,fs=SR,output='sos'),rng.standard_normal(len(t),dtype=tiny)).astype(tiny)
sin,cos,exp=np.sin,np.cos,np.exp
def tone(k,m,d):
    hz=pitch(m)
    if k=='Piano':
        t=times(d+1.15)
        ph=t*(TAU*hz)+.017*sin(TAU*4.3*t)+.004*sin(TAU*2*t)
        # Tine attack with rapidly dissipating FM sidebands and subtle beating.
        wave=sin(ph+(.07+.46*exp(-t*9))*sin(ph*2.002))+.34*sin(ph*1.002+.5)
        wave+=.22*sin(ph*2.005-.3)*exp(-t*2.0)+.067*sin(ph*4.012)*exp(-t*8)
        return wave*gate(t,d,.005,.134)*(.74*exp(-t*1.7)+.26*exp(-t*.55))
    if k=='Nappe':
        t=times(d+3);p=t*(TAU*hz)
        return (sin(p*.9976)+.62*sin(p*1.0033+.67)+.22*sin(2*p-.9))*gate(t,d,.25,.52)*(.8+.2*sin(7*t+m))
    if k=='Bois':
        t=times(d+1.35);p=TAU*hz*t
        # Barre de bois et résonateur. La frappe à large bande dure 12 ms.
        v=sin(p+.12*exp(-30*t)*sin(2*p))+.15*sin(2.005*p+.7)*exp(-t*4)
        v+=.34*sin(3.985*p+.3)*exp(-t*30)+.12*sin(7.92*p)*exp(-t*52)
        v+=.23*noise(t,[800,4500],'bandpass')*exp(-90*t)
        return v*gate(t,d,.0019,.185)*(.75*exp(-t*5.8)+.25*exp(-t*1.9))
    if k=='Cloches':
        t=times(d+2.4);p=TAU*hz*t
        v=sin(p+.04*sin(2*p))+.25*sin(2.012*p)*exp(-t*5)+.112*sin(2.754*p)*exp(-t*9)
        return v*gate(t,d,.006,.41)*exp(-t*2.25)
    if k=='Basse':
        t=times(d+.45);p=TAU*hz*(t+.0007*(1-exp(-t*37)))
        wave=sin(p+.28*exp(-t*8)*sin(p))+.35*sin(2*p)*exp(-t*1.6)+.2*sin(3*p+.6)*exp(-t*4)
        wave+=.086*sin(4*p)*exp(-t*7)+.04*sin(6*p)*exp(-t*16)
        return np.tanh(wave*1.18)*gate(t,d,.008,.049)*(.83*exp(-1.75*t)+.17)
    if k=='Grosse caisse':
        t=times(.54)
        # Tonique de fin proche du sol grave, avec un transitoire mat.
        ph=TAU*(47*t+118*.027*(1-exp(-t/.027))+630*.0016*(1-exp(-t/.0016)))
        v=sin(ph)+.125*sin(2*ph+.3)*exp(-t*12)+.158*noise(t,4800)*exp(-t*240)
        return np.tanh(v*1.32)*gate(t,.24,.00043,.036)*exp(-t*9.65)
    if k=='Caisse claire':
        t=times(.49)
        p=TAU*(206*t+63*.021*(1-exp(-t/.021)))
        v=.55*sin(p)*exp(-t*29)+.29*sin(1.52*p)*exp(-t*39)
        v+=noise(t,[1000,10000],'bandpass')*.43*exp(-t*20)
        clap=noise(t,[880,5300],'bandpass')
        for u in [.009,.019,.030]:
            v+=clap*.69*(t>u)*exp(-np.maximum(0,t-u)*75)
        return np.tanh(v)*gate(t,.24,.0009,.023)
    if k=='Charley':
        t=times(.405)
        v=noise(t,[6800,16000],'bandpass')+.24*noise(t,[4600,11900],'bandpass')
        return v*gate(t,d,.002,.016)*exp(-t*(21 if d>.1 else 46))
    if k=='Maracas':
        t=times(.21)
        return noise(t,[4600,13300],'bandpass')*gate(t,.049,.012,.017)*exp(-t*18)
    if k=='Rim':
        t=times(.23)
        return (sin(TAU*t*767)+.45*sin(TAU*t*1176)+noise(t,[700,6200],'bandpass'))*gate(t,.046,.0005,.017)*exp(-t*62)
    if k=='Vent':
        t=times(d)
        v=noise(t,[870,4900],'bandpass')
        return v*(.5-.5*cos(TAU*t/d))**2
    raise ValueError(k)

# Séquenceur circulaire et piste MIDI correspondante. L'unité locale est la double croche.
stems={}
parts={}
groups={'Piano':'piano','Nappe':'pad','Bois':'lead','Cloches':'bells','Basse':'bass','Grosse caisse':'kick',
        'Caisse claire':'snare','Charley':'high','Maracas':'high','Rim':'rim','Vent':'wind'}
drum={'Grosse caisse':36,'Caisse claire':39,'Charley':42,'Maracas':70,'Rim':37,'Vent':49}
def add(k,b,s,n,d,amp,pan,late=0.):
    key=num(n)
    beat=4*b+s/4+late/BEAT
    length=d*BEAT/4
    a=round(beat*BEAT*SR)%N
    v=tone(k,key,length).astype(tiny)
    v[-170:]*=np.linspace(1,0,170,dtype=tiny)
    group=groups[k]
    if group not in stems: stems[group]=np.zeros((2,N),dtype=tiny)
    track=stems[group]
    for c in (0,1):
        g=amp*math.sqrt(.5+.5*(2*c-1)*pan)
        n=min(N-a,len(v))
        track[c,a:a+n]+=g*v[:n]
        if n<len(v):track[c,:len(v)-n]+=g*v[n:]
    parts.setdefault(k,[]).append((beat, key, d/4, max(1,min(round(amp*92),120))))

def hit(k,s,velocity,pan=0,d=.38,late=0):
    add(k,b,s,drum[k],d,velocity,pan,late)
kicks=[]
for b,ch in enumerate(chords):
    root,voicing=harmony[ch]
    chord=list(map(num,voicing.split()))
    root=num(root)
    nxt=num(harmony[chords[(b+1)%NB]][0])
    quiet=16<=b<20
    mellow=16<=b<24
    section=b//8
    # Le piano se décale d'une croche, puis laisse respirer la fin de la phrase.
    pattern=[[(0,4.8,.95),(6,2.8,.77),(12,2.5,.65)],
             [(0,6,.91),(9,2,.74),(14,1.2,.53)],
             [(0,3.2,.92),(5,2,.70),(10,4,.76)],
             [(0,6,.94),(8,3,.68)]][b%4]
    if quiet:pattern=[(0,10,.8),(12,2.6,.49)]
    if b%8==7:pattern=[(0,4.2,.86),(6,3.75,.7)]
    for step,dur,g in pattern:
        for i,key in enumerate(chord):
            add('Piano',b,step,key,dur,g*rnd(.86,1.07),[-.35,.16,-.07,.38][i],.005*i+.008+rnd(0,.003))
    for j,n in enumerate(chord[::2]+[chord[-1]+12]):
        add('Nappe',b,0,n,13.5,.87 if j<2 else .35,[-.66,.64,.04][j])
    # Basse ronde avec notes d'approche, octaves et quinte.
    bass=[(0,root,4.8,.96),(6,root+12,1.5,.55),(8,root,4,.83),(14,root+7,1.45,.64)]
    if b%2:bass=[(0,root,5.55,1),(7,root+7,1.9,.56),(10,root,3.3,.90),(14,nxt+2,1.35,.61)]
    # Note d'approche diatonique avant le mi.
    if b%2 and nxt==num('E1'): bass[-1]=(14,num('F#1'),1.35,.59)
    if b%2 and nxt==num('F#1'): bass[-1]=(14,num('G1'),1.35,.59)
    if b%8==7:bass=[(0,root,6.5,1),(8,root+7,2.6,.68),(12,root,2,.66)]
    if quiet:bass=[(0,root,11.5,.81)]
    if ch=='F#m/C#':bass=[(0,root,9,.83),(10,num('F#1'),3,.68)]
    for s,n,d,a in bass:add('Basse',b,s,n,d,a,0,.006+(.009 if s%2 else 0))
    melody=pairs(themes[b])
    for j,(s,n) in enumerate(melody):
        delta=melody[j+1][0]-s if j+1<len(melody) else 16-s
        level=(.74 if quiet else .93)*(.80 if s%2==1 else 1)*rnd(.93,1.04)
        add('Bois',b,s,n,min(4.8,delta*.86),level,-.065+.09*sin(.6*b),rnd(.001,.008)+(.012 if s%2 else .001))
    for s,n in pairs(answers.get(b,'')):
        add('Cloches',b,s,n,3.55,rnd(.65,.86),.32*sin(.31*b+s),.017)
    # Poche rythmique: charley ouvert à contretemps, caisse claire légèrement tardive.
    kicksteps=[0,4,8,12]
    if section==0 and b<4: kicksteps=[0,6,8,12] if b%2==0 else [0,4,10,12]
    if quiet:kicksteps=[0,10] if b==18 else [0] if b==16 else []
    if b%8==7:kicksteps=[0,4,8,11] if b!=31 else [0,4,8]
    for s in kicksteps:
        hit('Grosse caisse',s,1 if s in (0,8) else .9)
        kicks.append(round((4*b+s/4)*BEAT*SR))
    for s in ([] if quiet else [4,12]):
        if b in (7,31) and s==12: continue
        hit('Caisse claire',s,rnd(.83,1),rnd(-.06,.06),late=.013)
    for s in ([6,14] if quiet else [2,6,10,14]):
        if b%8==7 and s==14:continue
        hit('Charley',s,rnd(.62,.82),.23,d=1.08 if s in (6,14) and not mellow else .48,late=.005+rnd(0,.005))
    if not quiet:
        for s in [1,3,5,7,9,11,13,15]:
            if (b%8==7 and s>=12) or (b<4 and s%4==1):continue
            hit('Maracas',s,rnd(.18,.30) if s%4==1 else rnd(.34,.51),-.38,late=.008+rnd(.001,.011))
    for s in ([7,14] if quiet else [3,10] if b%4==0 else [7,15] if b%4==2 else []):
        hit('Rim',s,rnd(.61,.86),.35 if s<8 else -.31,late=.016)
    if b%8==7:
        for s in [10,11,13]:
            hit('Rim',s,.88 if s==13 else .59,-.30+s*.043,late=.009)
        hit('Vent',9,.75,-.64,d=15)
        hit('Vent',8,.76,.64,d=16)

# Fichier MIDI type 1. Les timbres General MIDI ne remplacent pas la synthèse Python.
def vlq(n):
    b=[n&127];n>>=7
    while n:
        b.insert(0,128|(n&127));n>>=7
    return bytes(b)
def chunk(tag,body):return tag+struct.pack('>I',len(body))+body
def meta(kind,s):
    data=s.encode('utf-8')
    return b'\xff'+bytes([kind])+vlq(len(data))+data
def track(events):
    out=bytearray();now=0
    for tick,msg in sorted(events,key=lambda e:e[0]):
        out+=vlq(tick-now)+msg;now=tick
    out+=vlq(480*NB*4-now)+bytes.fromhex('ff2f00')
    return chunk(b'MTrk',out)
def midi():
    seq=[(0,meta(3,'Glisse alpine - Menu')),(0,b'\xff\x51\x03'+(528000).to_bytes(3,'big')),
         (0,bytes.fromhex('ff580404021808')),(0,bytes.fromhex('ff59020200'))]
    for b,ch in enumerate(chords):seq.append((1920*b,meta(6,ch)))
    tracks=[track(seq)]
    for i,(part,events) in enumerate(parts.items()):
        c=9 if part in drum else ['Piano','Nappe','Basse','Bois','Cloches'].index(part)
        messages=[(0,meta(3,part))]
        if c!=9:messages.append((0,bytes([192+c,{'Bois':12,'Piano':4,'Nappe':89,'Basse':33,'Cloches':10}[part]])))
        for beat,note,d,v in events:
            a=round(beat*480);z=min(480*4*NB,a+round(480*d))
            messages.extend([(a,bytes([144+c,note,v])),(z,bytes([128+c,note,0]))])
        tracks.append(track(messages))
    P.joinpath('station-menu.mid').write_bytes(chunk(b'MThd',struct.pack('>HHH',1,len(tracks),480))+b''.join(tracks))
midi()

def partition():
    out=['# Glisse alpine, musique du menu', '',
         'Partition et enregistrement originaux sous CC0 1.0. Toutes les parties sont synthétisées, sans échantillons externes.', '',
         'La boucle en ré majeur compte 32 mesures de 4/4. Une noire dure 528 ms, soit environ 113,636 battements par minute. La boucle complète dure 67,584 s.',
         '', '## Lecture de la partition','',
         'La notation internationale utilise C4 pour le do central. Chaque numéro de 0 à 15 indique la double croche dans la mesure. Les temps tombent aux positions 0, 4, 8 et 12. Par exemple, « 2 B4 » correspond au si de la première croche à contretemps. Les durées, nuances et décalages rythmiques figurent dans station-menu.mid et station-menu.py.',
         '', '| Mesure | Accord | Basse | Piano | Marimba | Cloches |','|---:|---|---|---|---|---|']
    for b,ch in enumerate(chords):
        root,voicing=harmony[ch]
        out.append(f'| {b+1} | {ch} | {root} | {voicing} | {themes[b]} | {answers.get(b, "—")} |')
    out.extend(['','## Fichiers et reproduction','',
      'Le fichier station-menu.mid contient les onze parties et les accords de référence. Les timbres du lecteur MIDI peuvent varier. Les timbres de la version finale sont définis dans le script.',
      '', 'Exécuter `python3 station-menu.py` avec NumPy, SciPy et FFmpeg compilé avec libmp3lame. Le script écrit les trois fichiers à côté de lui. Le mixage inclut les queues de réverbération, les échos et les fins de notes au début de la boucle.',
      '', 'Le MP3 stéréo à 160 kbit/s et 48 kHz contient 3 244 032 échantillons par canal après compensation du délai de l’encodeur. Avec Web Audio, lire la piste au moyen d’un AudioBufferSourceNode en boucle après le premier geste. Le fichier contient les métadonnées de lecture sans interruption.',
      '', '## Licence','', 'La composition, le code source, la partition et l’enregistrement sont mis à disposition sous [CC0 1.0 Universel](https://creativecommons.org/publicdomain/zero/1.0/deed.fr).'])
    P.joinpath('station-menu.md').write_text('\n'.join(out)+'\n',encoding='utf-8')
partition()

# Mixage circulaire: les retards, queues de salle et filtres repassent au début.
def level(w):return np.sqrt(np.mean(w*w,dtype=np.float64))
def gain(db):return 10**(db/20)
def filt(w,hz,kind='lowpass',order=2):
    st=sg.butter(order,hz,fs=SR,btype=kind,output='sos').astype(tiny)
    return sg.sosfilt(st,np.concatenate((w[...,-24000:],w),axis=-1),axis=-1)[...,24000:]
def room(w):
    out=np.zeros((2,N),dtype=tiny);mono=(w[0]+w[1])*.5
    for c in (0,1):
        t=times(1.85)
        ir=noise(t,[310,6500],'bandpass')*exp(-5*t)*(1-exp(-t*55))*(t>.029)
        ir/=np.linalg.norm(ir)
        for when,g in [(.018,.26),(.039,.19),(.058,.14),(.103,.10)]:
            ir[int((when+rnd(-.003,.003))*SR)]+=g
        y=sg.oaconvolve(mono,ir)
        out[c]=y[:N];out[c,:len(y)-N]+=y[N:]
    return out
def echo(w):
    dry=filt(w,[460,4300],'bandpass')
    out=np.zeros_like(w)
    for i in range(1,5):
        for c in (0,1):
            out[c]+=np.roll(dry[(c+i)%2],round(i*BEAT*.75*SR))*(.21 if (i+c)%2 else .086)*.47**(i-1)
    return out

def mix():
    # Calibrage RMS des familles. Les gains sont appliqués à la boucle entière.
    targets={'kick':-18.7,'snare':-27.55,'high':-34,'piano':-23.4,'bass':-20.85,
             'lead':-24.2,'bells':-34.6,'pad':-32.9,'rim':-36.5,'wind':-43}
    roomamount={'snare':.19,'high':.13,'piano':.21,'lead':.24,'bells':.43,'pad':.38,'rim':.24,'wind':.14}
    duck=np.ones(N,dtype=tiny)
    t=times(.36);shape=exp(-t*10.5)*(1-exp(-t*800))
    for k in kicks:duck[k:k+len(t)]-=shape
    dry=np.zeros((2,N),dtype=tiny);wet=np.zeros_like(dry)
    for group in list(stems):
        w=stems.pop(group)
        if group=='bass':w=filt(w,900)
        elif group=='kick':w=filt(w,6200)
        elif group=='pad':w=filt(w,2300)
        elif group=='lead':w=filt(w,6500)
        if group not in ['bass','kick']:w=filt(w,155,'highpass')
        w*=gain(targets[group])/level(w)
        depth={'piano':.34,'pad':.45,'lead':.135,'bass':.61,'bells':.16}.get(group,0)
        if depth:w*=1-depth+depth*duck
        if group in ['lead','bells']:w+=echo(w)
        if group in roomamount:wet+=roomamount[group]*w
        dry+=w
        print(group, 'peak %.2f RMS %.2f dB'%(abs(w).max(),20*math.log10(level(w))),flush=True)
    dry+=room(wet)
    dry=filt(dry,27,'highpass')
    # Saturation douce et contrôle des transitoires uniquement au-dessus du seuil.
    z=np.abs(dry); knee=.46
    y=np.where(z>knee,knee+.22*np.tanh((z-knee)/.22),z)
    return np.copysign(y,dry)
mixdown=mix()
def encode(g):
    pcm=np.asarray((g*mixdown).T,dtype='<f4').tobytes()
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0',
        '-codec:a','libmp3lame','-b:a','160k','-compression_level','0','-write_xing','1',
        '-metadata','title=Glisse alpine | Menu','-metadata','license=CC0-1.0','station-menu.mp3'],input=pcm,check=True)
    report=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i','station-menu.mp3','-af','ebur128=peak=true:framelog=verbose','-f','null','-'],capture_output=True,text=True,check=True).stderr
    result=report.rsplit('Summary:',1)[-1]
    print(result)
    return float(re.search(r'I:\s+([-0-9.]+) LUFS',result)[1]),float(re.search(r'Peak:\s+([-0-9.]+) dBFS',result)[1])
loud,peak=encode(1)
adjust=min(-17-loud,-1.8-peak)
if abs(adjust)>.09: loud,peak=encode(gain(adjust))
print('Final',loud,'LUFS,',peak,'dBTP',N/SR,'s')
