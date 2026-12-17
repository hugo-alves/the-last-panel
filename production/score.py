"""BRB — original miniature for two keyboards, field and falling stars.

No sample libraries. The plucked strings, detuned felt piano, bowed harmonic
bed, insects, phone receiver and keys all start as oscillators or noise.
"""
import json
import math
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d

SR=48000
LENGTH=34.4
N=round(SR*LENGTH)
rng=np.random.default_rng(617196)
pi=np.pi
TAU=2*pi
rand=rng.uniform
B=21.955/32
events=json.loads(Path('production/performance.json').read_text())
def e_time(e):return 2.7+.001*e['at']
out=Path('.work/film')
out.mkdir(parents=True,exist_ok=True)

mix=np.zeros((N,2))
amb=np.zeros_like(mix)
space=np.zeros_like(mix)
fx=np.zeros_like(mix)
def times(d):return np.arange(round(d*SR))/SR
def smooth(a):return (3-2*np.clip(a,0,1))*np.clip(a,0,1)**2
def fade(t,start=0,attack=.015,stop=None,release=.04):
    if stop is None:stop=t[-1]
    return smooth((t-start)/max(.00015,attack))*smooth((stop-t)/max(.00015,release))
def db(v):return 10**(v/20.)
def hz(n):return 440*2**((n-69)/12)
def band(a,lo=None,hi=None,n=2):
    if lo and hi:q=[lo,hi];kind='bandpass'
    elif hi:q=hi;kind='lowpass'
    else:q=lo;kind='highpass'
    filt=signal.butter(n,q,btype=kind,output='sos',fs=SR)
    return signal.sosfilt(filt,a,axis=0)
def rms(a):return math.sqrt(np.mean(a*a)+1e-14)
def noise(t,lo,hi):
    a=band(rng.normal(size=len(t)),lo,hi)
    return a/rms(a)
def put(start,a,v=1.,pan=0,wet=.48,bus=mix):
    idx=int(start*SR)
    if idx<0:a=a[-idx:];idx=0
    count=min(len(a),N-idx)
    if count<1:return
    theta=(pan+1)*pi/4
    stereo=np.column_stack([a[:count]*np.cos(theta)*v,a[:count]*np.sin(theta)*v])
    bus[idx:idx+count]+=stereo
    if wet>0:space[idx:idx+count]+=stereo*wet

def key(at,gain=.15,pan=0,down=True):
    pitch=rand(730,1130)*(1 if down else 1.28)
    t=times(.108)
    x=noise(t,570,4480)*np.exp(-t*rand(130,270))*.34
    x+=noise(t,2400,9600)*np.exp(-t*430)*.23
    x+=np.sin(TAU*pitch*t)*np.exp(-t*156)*.39
    x+=np.sin(TAU*pitch*.41*t)*np.exp(-t*59)*.27
    x+=np.sin(TAU*163*t)*np.exp(-t*55)*.37
    put(at,x*fade(t,0,.00042,release=.02),gain*.84,pan,.13,fx)
def mouse(at,v=.12,pan=.15):
    key(at,v,pan)
    key(at+.054,v*.47,pan,False)

def felt(at,n,v=.14,length=3.1,pan=None,pedal=.51):
    # Short hard attack excites a soft bridge, the upper modes damp first.
    f=hz(n);pan=(n-63)/67 if pan is None else pan
    t=times(length+.92)
    z=np.zeros_like(t)
    stiff=.00010*(1+.52*((n-60)/25)**2)
    life=1.81*2**((55-n)/35)
    for k in range(1,min(17,int(11400/f)+1)):
        freq=f*k*math.sqrt(1+stiff*k*k)
        env=np.exp(-t*(1+.117*k*k)/life)
        core=[.94,.45,.247,.155,.096,.063,.041,.032,.021,.012,.011,.009,.006,.004,.003,.002][k-1]
        amp=core*(1+.044*np.sin(2*pi*freq*.0007))
        amp*=1-0.47*abs(math.cos(k*pi*.131))
        phase=rand(-.31,.31)
        partial=(np.sin(TAU*freq*t+phase)+.57*np.sin(TAU*freq*1.00092*t+phase*.65))
        z+=partial*amp*env*(.48+.52*np.exp(-t*(k*.87)))
    hammer=noise(t,184,2830)*np.exp(-t*64)*.073+noise(t,960,5500)*np.exp(-t*152)*.07
    z+=hammer+.043*np.sin(TAU*125*t)*np.exp(-t*27)
    z*=fade(t,0,.0014,stop=length+.83,release=.84)
    put(at,z,v,pan,pedal)

def glass(at,n,v=.07,pan=0,length=3.6,soft=.005,wet=1.12):
    f=hz(n);t=times(length)
    z=np.zeros_like(t)
    for ratio,amp,d in [(1,1,1.1),(1.0017,.29,1.38),(2.003,.28,1.91),(2.981,.069,2.6),(4.2,.032,5.8)]:
        z+=amp*np.sin(TAU*f*ratio*t)*np.exp(-t*4.1*d/length)
    z*=fade(t,0,soft,release=min(.82,length*.34))
    put(at,z,v,pan,wet)

def bow(at,n,vol=.024,dur=4.6,attack=.9,pan=0,shimmer=0):
    f=hz(n);t=times(dur)
    for offset,p in [(-.0021,pan-.36),(.0018,pan+.36)]:
        phase=TAU*(t*f*(1+offset)+.028*np.sin(TAU*t*.58+rand(0,3))+.009*np.sin(TAU*t*4.7))
        z=np.zeros_like(t)
        for k,a in enumerate([1,.267,.127,.056,.048,.027,.023,.016,.009,.008],1):
            z+=np.sin(phase*k+rand(0,TAU))*a*(1+shimmer*.09*k*np.sin(TAU*t*(.43+k*.06)))
        env=fade(t,0,attack,release=min(2.55,dur*.51))*(.81+.19*np.sin(TAU*t*.22+rand(0,3.1)))
        z+=noise(t,825,2650)*.015
        put(at,z*env,vol,p,.61)

def spark(at,vol=.10,p=.2):
    t=times(.34)
    f=752*np.exp(-t*15)+330
    z=np.sin(np.cumsum(f*TAU/SR))*np.exp(-t*20)
    put(at,z*fade(t,0,.003,release=.08),vol,p,.35,fx)

def wash(at,length,v=.051,pan=-.88,fr=1540,tail=.73):
    t=times(length); q=t/length
    env=np.sin(pi*q)**1.55
    bright=noise(t,fr*.70,fr*2.93)
    deep=noise(t,88,667)
    wind=noise(t,320,fr)
    z=band(.31*(1-q)*bright+.65*wind+.81*q*deep,132,6650)
    z*=env*(1+np.sin(t*55)*.025)
    put(at,z,v*.65,pan*cosine(q),tail,fx)
def cosine(q):return np.cos(q*pi)

def bleep(at,f,gain=.04,dur=.1,pan=0,decay=1.5):
    t=times(dur)
    a=np.sin(TAU*f*t)*np.exp(-t*decay)*fade(t,0,.01,release=.017)
    put(at,a,gain,pan,.21,fx)

# Pencil on paper, phone keypad and the handshake resolving into an open fifth.
mouse(.048,.077,-.13)
t=times(.68)
pencil=noise(t,1240,7140)*(.33+.09*np.sin(28*t)+.11*np.sin(t*103)+.16*np.sin(t*58))
put(.188,pencil*fade(t,0,.06,release=.11),.028,-.45+1.02*t,.08,fx)
for j,(lo,hi) in enumerate([(697,1209),(770,1336),(852,1477),(770,1209)]):
    for fr in (lo,hi):bleep(.51+j*.117,fr,.034,.092,-.16)
    key(.48+j*.117,.041,.04)
t=times(.48)
data=np.sign(np.sin(2*pi*t*62))*np.sign(np.sin(2*pi*43.78*t+.3))
raw=np.sin(np.cumsum(TAU*(1680+432*data)/SR))
put(1.03,band(raw,770,2370)*fade(t,0,.04,release=.096),.026,-.18,.42,fx)
bleep(1.33,1318.5,.034,.26,.12,3.8)
wash(.75,1.32,.069,.45,1950,.20)
mouse(2.69,.157,.25)
wash(2.71,1.6,.052,-.48,1520)
mouse(4.47,.137,.52)
wash(4.51,1.42,.029,.83,2240)
# The clearing: a distant wide breeze with individual cricket replies.
t=times(LENGTH)
for chan in [-.9,.83]:
    wind=noise(t,131,790)*.63+noise(t,810,3550)*.19+noise(t,120,416)*.40
    wind*=.72+.18*np.sin(t*1.13+chan)+.09*np.sin(t*3.32)+.036*np.sin(t*8.3)
    put(0,wind*fade(t,2.35,2.2,release=1.07),.012,chan,.11,amb)
for j in range(37):
    s=rand(3.56,33.64);freq=rand(3120,4570);pan=rand(-.97,.97)
    level=rand(.0018,.0079)*(1-.72*float(14<s<28))
    for i in range(int(rand(2.1,5.8))):
        d=rand(.052,.085)
        t=times(d);pitch=freq+np.sin(t*104)*12-285*t
        tone=np.sin(TAU*np.cumsum(pitch)/SR)*(.74+.22*np.sin(t*355))
        put(s+i*.113,tone*fade(t,0,.013,release=.014),level,pan,.37,amb)
# Soft key sounds under the two speakers, varying in pitch and position.
for e in events:
    if e['t']!='say':continue
    at=e_time(e)
    n=min(7,len(e['text'])//3+2)
    pan=.42 if e['id']==1 else -.42
    for j in range(n):
        x=at-(n-j)*.052-rand(.015,.051)
        key(x,rand(.025,.065),pan)
        if j%2==1:key(x+.031,rand(.014,.026),pan,False)
    key(at-.01,.084,pan)
    if 'Boop' in e['text']: spark(at+.12,.09,pan)
# A faint mechanical double ring on the punchline.
for delay in (0,.29):
    t=times(.49)
    x=sum(np.sin(TAU*f*t)*v for f,v in [(820,.46),(1123,.33),(1787,.22),(2410,.10)])
    x*=np.exp(-t*7)*(.80+.19*np.cos(t*160))
    put(12.25+delay,x*fade(t,0,.002,release=.07),.041,.41,.38,fx)
# Two notes become the theme when the receiver picks up.
for at,n,v,life in [(.035,74,.085,2.6),(.389,69,.058,2.25),(1.807,66,.092,3.8),
    (2.74,50,.154,5.2),(2.792,57,.083,4.4),(3.11,64,.12,3.6),(3.61,69,.092,3.8),
    (4.51,76,.092,3.4),(4.85,74,.072,3.84),(5.64,59,.075,3.7),(5.87,66,.05,2.4),
    (6.79,71,.107,4.12),(7.128,73,.092,4.21),(7.45,74,.097,3.42),(8.25,43,.148,4.5),
    (8.34,54,.081,3.3),(8.61,62,.115,4.1),(9.245,69,.064,3.5),(10.36,71,.07,3.28),
    (10.99,42,.11,3.7),(11.085,57,.099,2.8),(11.337,64,.083,2.4),(12.77,62,.065,2.3),
    (13.715,40,.12,4.73),(13.853,59,.081,3.4),(14.392,62,.069,3.36),(15.78,66,.054,3.48),
    (16.46,45,.11,4.6),(16.51,57,.066,3.5),(17.175,64,.065,3.22),(18.16,66,.061,2.9),
    (18.565,69,.069,2.78),(19.556,71,.053,2.4)]:
    felt(at,n,v,life)
for at,chord,amp,dur in [(2.16,[38,50,57,64],.019,6.1),(5.16,[35,47,59,66],.014,5),
      (7.32,[43,50,54,62],.021,5.8),(10.38,[42,49,57,64],.013,4.7),
      (13.04,[40,47,55,62],.018,5.2),(15.99,[45,52,57,62],.021,5.67)]:
    for j,n in enumerate(chord):bow(at+j*.064,n,amp*(1-j*.095),dur,1.21,(j-1.5)*.16)
# A familiar sign-on interval, composed for the two characters.
glass(6.766,76,.092,-.31,2.6)
glass(6.969,81,.103,.31,3.14)
# Map the actual pair of strokes to a diatonic duet.
scale=[62,64,66,69,71,74,76,78,81,83,86,88,90]
for who in [0,1]:
    last=-1;index=0
    for e in events:
        if e.get('id')!=who or not(e['t']=='down' or e.get('append')):continue
        t=e_time(e)
        if t-last<.157:continue
        if t>=19.4:continue
        notes=[[74,76,78,81,76,74,71,69,74,78,76,74,81,78,76],
               [69,71,74,76,81,83,78,76,74,71,76,74,69,71,74]]
        n=notes[who][index%len(notes)]
        glass(t,n,.040 if e['t']=='move' else .066,(e['x']-.5)*1.65,1.97,.004,.83)
        last=t;index+=1
glass(19.516,81,.078,-.38,2.47,.011,.76)
glass(20.82,88,.056,.4,2.02,.009,1.08)
# Inhale before the shower. One beat of space at the end of the line.
wash(20.69,1.52,.066,-.15,1320,.9)
t=times(1.13)
for f in [110,220.2,330.2,441.4]:
    z=np.sin(TAU*(f*t+6*t*t))*t**3*fade(t,0,.11,release=.063)
    put(20.844,z,.026,.08,.53,fx)

# Full piano, wide bowed strings and a single descending glass figure.
for beat,chord,vol,dur in [
    (32,[31,43,50,54,59,66,69],.043,5.5),
    (36,[38,45,52,57,62,66,73],.036,5.26),
    (40,[35,47,54,57,62,66],.032,5.34),
    (44,[31,43,50,54,59,69],.024,5.11),
    (47,[38,45,50,57,64,66],.022,4.64)]:
    for i,n in enumerate(chord):
        bow(B*beat-.33+i*.054,n,vol*(1-i*.092),dur,.65 if beat==32 else 1.07,(i-3)*.095,.92)
for beat,chord in [(32,[31,43,50,59,66,69,74]),(36,[38,45,54,62,69,73]),
                   (40,[35,47,54,62,66]),(44,[31,43,54,59]),(47,[38,50,57,64,66])]:
    for i,n in enumerate(chord):
        v=(.174 if beat<40 else .128)*(1-i*.089)
        felt(B*beat+i*.037,n,v,4.84 if beat<44 else 3.57)
for beat,n,v in [(32.02,81,.095),(32.56,78,.073),(33.12,76,.09),(34,74,.084),
                  (34.49,69,.065),(35.27,71,.082),(36,73,.077),(36.75,76,.12),
                  (37.04,78,.11),(37.98,74,.142),(39.57,69,.084),(40.04,71,.124),
                  (41.07,66,.099),(41.79,64,.082),(43.05,62,.087),(44.5,64,.085),
                  (45.25,66,.082),(46.05,69,.100),(47.5,74,.074)]:
    felt(beat*B,n,v,3.97)
    if n>=74:glass(beat*B+.02,n+12,v*.32,.27,3.76,.012,.77)
for n in range(7):
    glass(21.96+.083*n,[66,69,74,76,81,86,93][n],.075-.005*n,(-.53+n*.16),3.77,.021,1.11)
for at,d,v,p,fr in [(21.88,2.45,.042,-.71,1968),(22.56,1.97,.036,.83,1540),
     (24.19,2.32,.071,-.91,1320),(25.61,1.68,.031,.82,2110),(26.41,1.71,.025,-.64,1050),
     (28.68,1.72,.022,-.82,2290),(30.42,1.54,.027,.64,1300),(31.66,1.98,.014,-.43,2110)]:
    wash(at,d,v,p,fr)
glass(31.52,76,.061,-.2,2.76,.026)
glass(32.12,74,.068,.19,2.86,.023)
# Early reflections and a softly damped stereo late field.
def reverb(x,sec,seed):
    t=times(sec);r=np.random.default_rng(seed)
    a=r.normal(size=len(t))*np.exp(-6*t/sec)*smooth((t-.024)/.043)
    a=band(a,165,5900);a/=np.linalg.norm(a)
    a*=.93
    for t,v in [(.024,.21),(.048,.27),(.095,.18),(.147,.145)]:
        a[int((t+r.uniform(-.003,.003))*SR)]+=v
    return signal.oaconvolve(x,a)[:N]
for j in [0,1]:
    mix[:,j]+=.63*reverb(space[:,j]+space[:,1-j]*.23,3.52-j*.2,187+j)
mix+=fx+amb
mix=band(mix,34,None,2)
t=times(LENGTH)
mix*=fade(t,0,.012,LENGTH,1.74)[:,None]
# Gentle stereo-linked compression, with a little headroom for AAC.
amp=np.max(np.abs(mix),axis=1)
peak=maximum_filter1d(amp,int(SR*.06))
gain=np.minimum(1,(.295/(peak+1e-6))**.57)
gain=signal.sosfilt(signal.butter(2,8,fs=SR,output='sos'),gain)
mix*=np.maximum(.48,gain)[:,None]
mix=np.tanh(mix*1.83)
mix*=.86/np.max(np.abs(mix))
wavfile.write(out/'mix.wav',SR,mix.astype(np.float32))
print('mix',mix.shape,'peak dBFS',20*np.log10(abs(mix).max()),'rms',20*np.log10(rms(mix)))
