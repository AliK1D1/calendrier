import numpy as np, wave
import sys,json
SR=44100; DUR=float(sys.argv[3]); N=int(SR*DUR); BPM=120; B=60/BPM
L=np.zeros(N); R=np.zeros(N)
import sys
rng=np.random.default_rng(int(sys.argv[2]))
def add(sig,t,pan=0.0,g=1.0):
    i=int(t*SR); j=min(N,i+len(sig)); s=sig[:j-i]*g
    L[i:j]+=s*(1-pan)/1.0 if pan>0 else s; R[i:j]+=s*(1+pan) if pan<0 else s
def env(n,a=0.005,d=0.2):
    t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/d)
def note(f): return 440*2**((f-69)/12)
def kick():
    n=int(.35*SR); t=np.arange(n)/SR; f=50+90*np.exp(-t*30)
    return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*9)
def clap():
    n=int(.25*SR); x=rng.standard_normal(n); t=np.arange(n)/SR
    e=np.exp(-t*22)+0.6*np.exp(-((t-0.012)%0.011)*400)*(t<0.035)
    x=np.convolve(x,[1,-0.9],'same'); return x*e*0.35
def hat(o=False):
    n=int((.18 if o else .05)*SR); x=rng.standard_normal(n); x=np.diff(np.concatenate([[0],x]))
    return x*np.exp(-np.arange(n)/SR*(18 if o else 70))*0.18
def keys(m,dur,v=.18):
    n=int(dur*SR); t=np.arange(n)/SR; f=note(m)
    s=(np.sin(2*np.pi*f*t)+0.35*np.sin(4*np.pi*f*t)*np.exp(-t*3)+0.15*np.sin(6*np.pi*f*t)*np.exp(-t*5))
    s*=np.minimum(1,t/0.01)*np.exp(-t*1.4)*np.minimum(1,(dur-t)/0.08)
    return s*v*(1+0.004*np.sin(2*np.pi*5*t))
def pad(ms,dur,v=.05):
    n=int(dur*SR); t=np.arange(n)/SR; s=np.zeros(n)
    for m in ms:
        for d in (-0.08,0.08): s+=np.sin(2*np.pi*note(m+d)*t)+0.3*np.sin(2*np.pi*2*note(m+d)*t)
    a=np.minimum(1,t/0.4)*np.minimum(1,(dur-t)/0.4); return s*a*v/len(ms)
def bass(m,dur):
    n=int(dur*SR); t=np.arange(n)/SR; f=note(m)
    s=np.tanh(1.6*np.sin(2*np.pi*f*t))*np.minimum(1,t/0.005)*np.exp(-t*2.2)*np.minimum(1,(dur-t)/0.03); return s*0.28
def pop(f=900):
    n=int(.09*SR); t=np.arange(n)/SR; fr=f*(1+1.2*np.exp(-t*60))
    return np.sin(2*np.pi*np.cumsum(fr)/SR)*np.exp(-t*45)*0.22
def whoosh(d=0.45):
    n=int(d*SR); x=rng.standard_normal(n); t=np.arange(n)/SR
    # filtre passe-bas glissant simple
    y=np.zeros(n); a=0
    for i in range(n):
        c=0.02+0.5*(i/n); a+= c*(x[i]-a); y[i]=a
    e=np.sin(np.pi*t/d)**2; return y*e*0.5
def ding():
    out=np.zeros(int(1.0*SR))
    for k,m in enumerate([84,88,91]):
        s=keys(m,.7,.12); i=int(k*.06*SR); out[i:i+len(s)]+=s
    return out

PROG={
 'G':([[52,55,59,62],[48,52,55,59],[45,48,52,55],[47,50,54,57]],[40,36,33,35],[71,74,76,74,71,69,67,69]),
 'H':([[53,57,60,64],[52,55,59,62],[50,53,57,60],[55,59,62,65]],[41,40,38,43],[72,76,77,76,72,74,72,71]),
 'I':([[48,52,55,59],[45,48,52,55],[50,53,57,60],[55,59,62,65]],[36,33,38,43],[76,79,77,76,72,74,76,72]),
 'J':([[45,48,52,55],[50,53,57,60],[43,47,50,53],[48,52,55,59]],[33,38,43,36],[69,72,76,74,72,71,69,67]),
 'K':([[50,54,57,61],[47,50,54,57],[43,47,50,54],[45,49,52,55]],[38,35,43,45],[73,74,76,78,76,74,73,71]),
 'L':([[53,57,60,64],[50,53,57,60],[46,50,53,57],[48,52,55,58]],[41,38,34,36],[72,76,77,76,74,72,69,72]),
 'N':([[55,59,62,66],[52,55,59,62],[48,52,55,59],[50,54,57,60]],[43,40,36,38],[74,78,79,78,76,74,71,74]),
 'O':([[57,60,64,67],[53,57,60,64],[55,59,62,65],[52,55,59,62]],[45,41,43,40],[76,79,81,79,76,74,72,74]),
 'P':([[50,53,57,60],[46,50,53,57],[53,57,60,64],[48,52,55,59]],[38,34,41,36],[69,72,74,77,76,72,74,69]),
 'Q':([[52,56,59,62],[49,52,56,59],[45,49,52,56],[47,51,54,57]],[40,37,33,35],[71,73,76,75,73,71,68,71]),
 'M':([[51,55,58,62],[48,51,55,58],[44,48,51,55],[46,50,53,56]],[39,36,32,34],[70,74,75,77,75,74,70,67])}
CH,BS,MEL=PROG[sys.argv[1]]
SFX=json.loads(sys.argv[4]) if len(sys.argv)>4 else []
T0=0.25
bar=4*B
for b in range(int(DUR/bar)+1):
    t0=b*bar; c=CH[b%4]
    if t0>=DUR: break
    add(pad([m+12 for m in c],min(bar+0.3,DUR-t0)),t0)
    if t0>=T0 and t0<DUR-1.0:
        for off in (0,1.5*B,2.5*B):
            for k,m in enumerate(c): add(keys(m+12,0.6,.09),t0+off+k*0.008,pan=(k-1.5)*0.15)
        add(bass(BS[b%4],1.4*B),t0); add(bass(BS[b%4],0.5*B),t0+1.5*B); add(bass(BS[b%4]+7,0.9*B),t0+2.5*B)
t=T0
while t<DUR-1.2:
    beat=round((t-T0)/B)
    if beat%4 in (0,2): add(kick(),t,g=0.8)
    if beat%2==1: add(clap(),t,g=0.9)
    add(hat(),t,pan=0.3); add(hat(beat%4==3),t+B/2,pan=0.3)
    t+=B
for k,m in enumerate(CH[0]): add(keys(m+12,1.2,.1),DUR-1.2+k*0.02)
for i,mm in enumerate(MEL*3):
    tt=T0+B*4+i*B*1.5
    if tt<DUR-1.4: add(keys(mm+12,0.45,.06),tt,pan=0.2)
for kind,tt in SFX:
    if kind=='pop': add(pop(900),tt)
    elif kind=='pop2': add(pop(1150),tt)
    elif kind=='slam': add(kick(),tt,g=1.4); add(clap(),tt,g=1.5)
    elif kind=='whoosh': add(whoosh(0.35),tt-0.3,g=0.8)
    elif kind=='ding': add(ding(),tt)
cr=np.zeros(N); idx=rng.integers(0,N,int(DUR*25)); cr[idx]=rng.uniform(-0.25,0.25,len(idx))
cv=np.convolve(cr,np.exp(-np.arange(60)/8),'same')*0.15; L[:]+=cv; R[:]+=cv
mix=np.stack([L,R],1)
fade=np.ones(N); fn=int(0.8*SR); fade[-fn:]=np.linspace(1,0,fn); fade[:int(.02*SR)]=np.linspace(0,1,int(.02*SR))
mix*=fade[:,None]
mix=np.tanh(mix*1.1)/np.max(np.abs(np.tanh(mix*1.1)))*0.89
with wave.open(sys.argv[5] if len(sys.argv)>5 else 'out.wav','wb') as w:
    w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((mix*32767).astype('<i2').tobytes())
print('ok')
