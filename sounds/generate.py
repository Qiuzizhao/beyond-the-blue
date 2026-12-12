"""Original, reproducible sound sources for Beyond the Blue. Requires numpy + ffmpeg."""
from pathlib import Path
import subprocess
import numpy as np

root = Path(__file__).resolve().parent
rng = np.random.default_rng(7295)
R = 32000
pi = np.pi
sin = np.sin
def axis(seconds):
    return np.arange(round(seconds*R))/R
def tone(hz, t):
    return sin(2*pi*hz*t)
def sweep(hz):
    return sin(2*pi/R*np.cumsum(hz))
def band(t, center, width):
    # Periodic Gaussian bands. No hard cut at the loop boundary.
    f = np.fft.rfftfreq(len(t), 1/R)
    spectrum = rng.standard_normal(len(f))+1j*rng.standard_normal(len(f))
    spectrum *= np.exp(-.5*((f-center)/width)**2)*np.clip((f-27)/34,0,1)
    y = np.fft.irfft(spectrum,n=len(t))
    return y/y.std()
def strike(t, attack, decay):
    return (1-np.exp(-t/attack))*np.exp(-t/decay)
def add(y,at,x,pan):
    # Wrap even the last reverberation back into the beginning of the loop.
    j = round(at*R)%len(y)
    n = min(len(y)-j,len(x))
    for side,coef in enumerate([1-pan,1+pan]):
        g = np.sqrt(coef)
        y[j:j+n,side] += x[:n]*g
        y[:len(x)-n,side] += x[n:]*g
def room(x,seconds,mix):
    # Early specular reflections followed by a short diffuse tail.
    t = axis(seconds)
    out = []
    for side in [-1,1]:
        ir = (band(t,440,340)+.42*band(t,1340,920)+.15*band(t,3520,1480))
        ir *= np.exp(-6*t/seconds)*(t>.022)
        ir /= np.linalg.norm(ir)*3.7
        for delay,amp in [(.013,.36),(.029,.25),(.048,.18),(.082,.12)]:
            ir[round((delay+side*.0018)*R)] += amp
        ir *= mix
        ir[0] = 1
        n = len(t)+len(x)
        out.append(np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n))
    return np.stack(out,axis=1)
def save(name,y,peak=.75):
    y = y*peak/np.max(np.abs(y))
    ch = y.shape[1] if y.ndim>1 else 1
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(R),'-ac',str(ch),
                    '-i','pipe:0','-codec:a','libmp3lame','-b:a','128k' if ch==2 else '80k',
                    '-map_metadata','-1',str(root/(name+'.mp3'))],input=y.astype('<f4').tobytes(),check=True)

# Rolling wheel and motor. The wheel is 0.74m in diameter, about 3.1 turns/s.
t = axis(10)
load = .76+.10*tone(.3,t)+.08*tone(.7,t)+.06*tone(3.1,t)
phase = 2*pi*77.5*t+.20*tone(.3,t)+.08*tone(3.1,t)
motor = .30*sin(phase)+.17*sin(2*phase+.3)+.092*sin(3*phase)+.04*sin(4*phase+1)
roll = .44*band(t,82,15)+.26*band(t,147,32)+.14*band(t,317,58)+.054*band(t,707,85)
rail = band(t,1256,26)*(.025+.018*tone(.4,t))+.019*band(t,1940,148)
save('rolling',load*(roll+motor)+rail)

# An impact excites wheel, rail, timber and a short delayed housing response.
for name,inside in [('joint',False),('suspension',True)]:
    t = axis(.82)
    modes = ([(69,.12,.50),(120,.082,.77),(205,.078,.52),(358,.035,.23),(615,.041,.13)] if inside
        else [(100,.12,.59),(178,.095,.82),(308,.036,.63),(521,.065,.33),(847,.10,.21),(1274,.16,.10),(2623,.032,.12)])
    hit = sum(amp*strike(t,.001,decay)*tone(f,t) for f,decay,amp in modes)
    hit += strike(t,.0007,.024)*(.38*band(t,440,270)+.24*band(t,1130,610))
    if not inside:
        hit += .38*band(t,2360,1670)*strike(t,.00025,.009)
    hit += .37*np.roll(hit,round(R*(.047 if inside else .018)))
    if inside:
        for f in (1020,1524,2860):
            hit += .052*np.roll(strike(t,.001,.074)*tone(f,t),round(R*.058))
    save(name,room(hit,.39 if inside else .62,.46 if inside else .28),.84)

# Alternating wave fronts, a falling sheet of foam and small individual bubbles.
t = axis(23)
sea = np.zeros((len(t),2))
for start,vol,pan in [(0,.79,-.54),(3.7,.59,.65),(7.2,1,.13),(12.1,.69,-.64),(15.3,.86,.32),(19.2,.56,.58)]:
    u = axis(8)
    swell = np.exp(-((u-2.25)/1.48)**2)*np.minimum(1,u*2)
    crest = strike(np.maximum(0,u-2),.22,1.34)
    wash = band(u,162,87)*swell+.45*band(u,365,150)*swell
    wash += (.56*band(u,823,520)+.29*band(u,2360,1190))*crest*(1+.085*band(u,17,24))
    add(sea,start,vol*wash,pan)
    for i in range(190):
        v = axis(.09)
        f = rng.uniform(440,2950)
        bubble = sweep(f*(1+.16*(1-np.exp(-v/.009))))*strike(v,.00035,rng.uniform(.003,.013))
        add(sea,start+2.1+rng.exponential(.88),vol*rng.uniform(.06,.35)*bubble,pan+rng.uniform(-.29,.29))
save('shore',sea)

# Air bubbles under the pier. Small clustered splashes with quiet gaps.
lap = np.zeros((len(axis(13)),2))
for at in [.17,1.38,2.6,4.58,5.25,7.7,9.6,10.21,12.08]:
    p = rng.uniform(-.77,.77)
    u = axis(.86)
    add(lap,at,.17*band(u,330,219)*strike(u,.018,.155),p)
    for j in range(90):
        t = axis(.106)
        f = np.exp(rng.uniform(np.log(310),np.log(3600)))
        b = sweep(f*(1+rng.uniform(.04,.34)*(1-np.exp(-t/.008))))
        b *= strike(t,.00047,rng.uniform(.004,.017))
        add(lap,at+rng.exponential(.15),b*rng.uniform(.03,.29),p+rng.uniform(-.19,.19))
save('lapping',lap)

# Distant two-note electric train whistle with gradual breath and outdoor reflections.
t = axis(2.6)
horn = np.zeros_like(t)
for f,amp in [(329.63,1),(440,.68)]:
    hz = f*(1-.018*np.exp(-t/.065)+.0013*tone(4.8,t)-.012*np.clip((t-1.2)/.27,0,1))
    env = np.minimum(1,t/.115)**1.5*np.exp(-np.maximum(t-1.18,0)/.134)
    horn += env*amp*sum(g*sweep(hz*i) for i,g in enumerate([1,.38,.20,.087,.055,.026],1))
horn += .23*np.roll(horn,round(.208*R))
save('whistle',room(horn,1.47,.81))

# Coastal birds. Bent, slightly raspy cries and a separate hillside trill.
for hill in [False,True]:
    phrase = np.zeros_like(axis(3.4))
    notes = ([(0,.53,[1650,1710,1770,1740]),(.68,.11,[2200,2690,1940]),(.85,.18,[2180,3130,2880,2080]),
              (1.12,.22,[2370,2850,1820]),(1.68,.13,[2610,2110]),(1.89,.16,[2890,2160])] if hill else
             [(0,.83,[610,904,1120,1080,1010,750,651]),(1.14,.49,[780,1030,994,873,675]),(1.86,.34,[728,958,852,630])])
    for start,dur,keys in notes:
        t = axis(dur)
        freq = np.interp(t/dur,np.linspace(0,1,len(keys)),keys)
        freq *= 1+.007*tone(28 if hill else 16,t)+.005*band(t,32,17)
        note = sweep(freq)+(.08 if hill else .38)*sweep(2*freq)+(.02 if hill else .19)*sweep(3*freq)
        note *= np.sin(pi*t/dur)**1.24
        if not hill:note *= .79+.12*tone(38,t)+.07*band(t,87,28)
        j=round(R*start)
        phrase[j:j+len(t)] += note*(1-.19*start)
    save('warbler' if hill else 'gull',room(phrase,1.18,.82))

# Small, irregular latch and window-frame movements inside the coach.
t = axis(1.15)
latch = np.zeros_like(t)
for at,vol in [(0,.86),(.026,.56),(.088,.4),(.31,.38),(.325,.22)]:
    hit = sum(a*strike(t,.0007,d)*tone(f,t) for f,d,a in
              [(234,.033,.48),(626,.019,.36),(1093,.045,.18),(2261,.075,.09),(3640,.038,.06)])
    hit += .22*band(t,1280,970)*strike(t,.0002,.006)
    latch += np.roll(hit,round(R*at))*vol
latch += sweep(362+47*tone(4.1,t)+6*tone(29,t))*.029*np.sin(pi*np.clip(t/.32,0,1))**2
save('latch',room(latch,.32,.74))
