"""Build a periodic, mip-safe numerical field. RG: spectrum gradient.
B: density of refracted rays hitting the bottom. A: seabed relief.
Only the packed binary is used at runtime.
"""
import numpy as np
from pathlib import Path
rng=np.random.default_rng(20260807)
N=512
def normalized(x):
    return (x-x.mean())/x.std()
def spectrum(n,lo,hi,decay,bias=1.0):
    f=np.fft.fftfreq(n)*n
    y,x=np.meshgrid(f,f,indexing='ij')
    r=np.hypot(x*bias,y)+.0001
    power=(r**(-decay))*np.exp(-(lo/r)**4-(r/hi)**3)
    field=np.fft.fft2(rng.standard_normal((n,n)))*power
    return field,x,y
def gradient(n,lo,hi,decay,bias):
    a,x,y=spectrum(n,lo,hi,decay,bias)
    return [normalized(np.fft.ifft2(a*c*1j).real) for c in (x,y)]
gx,gy=gradient(N,3,94,2.13,1.85)
base=normalized(np.fft.ifft2(spectrum(N,2,212,1.35,1.0)[0]).real)
M=N*4
sx,sy=gradient(M,6,21,2.1,1.02)
z,x=np.mgrid[:M,:M]
u=(x/M*N+sx*5.75)%N
v=(z/M*N+sy*5.75)%N
hit=np.zeros(N*N)
for i in (0,1):
    for j in (0,1):
        a=u.astype(int)+i
        b=v.astype(int)+j
        weight=(1-np.abs(u-a))*(1-np.abs(v-b))
        hit+=np.bincount(((a%N)+(b%N)*N).ravel(),weight.ravel(),minlength=N*N)
caustic=hit.reshape(N,N)/16
data=np.stack([128+37*gx,128+37*gy,np.sqrt(caustic)*94,128+42*base],axis=-1)
print(data.mean((0,1)),data.std((0,1)))
Path('wave_field.bin').write_bytes(np.clip(data,0,255).astype('uint8').tobytes())
