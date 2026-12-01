from PIL import Image, ImageDraw, ImageFilter
import numpy as np, json, os, sys
dark=Image.open('dark_raw.png').convert('RGB'); lit=Image.open('lit_al.png').convert('RGB')
D=np.asarray(dark).astype(float); L=np.asarray(lit).astype(float); H,W=D.shape[:2]
Dm=D.copy()
for c in range(3): Dm[...,c]=(D[...,c]-D[...,c].mean())/D[...,c].std()*L[...,c].std()+L[...,c].mean()
diff=np.abs(Dm-L).mean(axis=2)
diff=np.asarray(Image.fromarray(np.clip(diff,0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))).astype(float)
def seam(a,b):
    cost=np.full((H,W),1e9); cost[:,a:b]=diff[:,a:b]
    acc=cost.copy(); back=np.zeros((H,W),int)
    for y in range(1,H):
        prev=acc[y-1]; l=np.r_[1e9,prev[:-1]]; r=np.r_[prev[1:],1e9]
        st=np.vstack([l,prev,r]); i=st.argmin(0); acc[y]=cost[y]+st.min(0); back[y]=i-1
    x=int(np.argmin(acc[H-1])); p=[0]*H
    for y in range(H-1,-1,-1): p[y]=int(x); x=int(x+back[y,x])
    return p
def manual_left():
    # зверху — праворуч від крана (x≈608), внизу — лівіше, щоб захопити хвіст (x≈528)
    p=[]
    for y in range(H):
        if y<282: p.append(608)
        elif y<300: p.append(int(608-(y-282)*(80/18)))
        else: p.append(528)
    return p
S={'left':manual_left(),'dm':seam(828,862),'mk':seam(1034,1062),'right':seam(1250,1300)}
def band(pa,pb,soft_l=False,soft_r=False,f=8):
    # внутрішні шви — чіткі, зовнішні краї — плавний перехід на f пікселів
    m=np.zeros((H,W),float); xs=np.arange(W)
    for y in range(H):
        a,b=pa[y],pb[y]
        row=((xs>=a)&(xs<b)).astype(float)
        if soft_l: row=np.where(xs<a+f, np.clip((xs-(a-f))/(2*f),0,1), row)*(xs<b)
        if soft_r: row=np.where(xs>=b-f, np.clip(((b+f)-xs)/(2*f),0,1), row)*(xs>=a- (f if soft_l else 0))
        m[y]=row
    return Image.fromarray((m*255).astype(np.uint8))
def rectm(x0,y0,x1,y1,f):
    m=Image.new('L',(W,H),0); ImageDraw.Draw(m).rectangle((x0,y0,x1,y1),fill=255); return m.filter(ImageFilter.GaussianBlur(f))
CENTRE=tuple(map(int,sys.argv[1:5])) if len(sys.argv)>4 else (735,238,890,404)
cm=rectm(*CENTRE,4)
# перехід між сусідами: над головами широкий (f_top), на тілах вузький
def ramp_layer(left, right, soft_outer_l=False, soft_outer_r=False, f_top=22, f_body=2, y_split=150):
    m=np.zeros((H,W),float); xs=np.arange(W)
    for y in range(H):
        f=f_top if y<y_split else f_body
        a,b=left[y],right[y]
        lo=np.clip((xs-(a-f))/(2*f),0,1)          # плавний вхід на лівому шві
        if soft_outer_l: lo=np.clip((xs-(a-8))/16,0,1)
        hi=(xs<b+f).astype(float)                 # праворуч — твердо до кінця переходу (сусід ляже зверху)
        if soft_outer_r: hi=np.clip(((b+8)-xs)/16,0,1)
        m[y]=lo*hi
    return Image.fromarray((m*255).astype(np.uint8))
REG={'dad':ramp_layer(S['left'],S['dm'],soft_outer_l=True),
     'mom':ramp_layer(S['dm'],S['mk']),
     'kid':ramp_layer(S['mk'],S['right'],soft_outer_r=True),'centre':cm}
# люди без центру (центр зверху і так перекриє, але щоб не мерехтіло)
APP={'fridge':(0,10,190,404),'boiler':(228,12,352,214),'micro':(392,180,530,282),'pump':(594,196,616,282),
 'tv':(1228,22,1424,214),'wifi':(1218,204,1328,282),'wash':(1350,246,1424,404),'light':(772,0,948,46),'shelf':(380,52,625,92)}
KETTLE=(522,188,596,272)
bg=np.ones((H,W),bool); bg[:,520:1300]=False
def feats(X):
    r,g,b=[X[...,i]/255 for i in range(3)]
    return np.stack([np.ones_like(r),r,g,b,r*r,g*g,b*b,r*g,r*b,g*b],-1)
def fit(src,ref):
    F=feats(src)[bg][::7]; T=ref[bg][::7]
    coef,*_=np.linalg.lstsq(F,T,rcond=None); return coef
CDL=fit(D,L); CLD=fit(L,D)
def match(src,ref,m,local=True):
    coef=CDL if src is D else CLD
    simple=src*(ref[bg].mean()/src[bg].mean())
    g=np.clip(0.55*(feats(src)@coef)+0.45*simple,0,255)
    if not local: return g
    # місцева корекція тону: низькочастотна різниця між кадрами
    corr=np.zeros_like(g)
    for c in range(3):
        d8=Image.fromarray(np.clip((ref[...,c]-g[...,c])/2+128,0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(28))
        corr[...,c]=(np.asarray(d8).astype(float)-128)*2
    return np.clip(g+corr,0,255)
os.makedirs('out',exist_ok=True); meta={}
def box(m,pad=4):
    a=np.asarray(m); ys,xs=np.where(a>2)
    return [int(max(0,xs.min()-pad)),int(max(0,ys.min()-pad)),int(min(W,xs.max()+pad)),int(min(H,ys.max()+pad))]
def save(name,arr,m,pad=4,with_alpha=False):
    b=box(m,pad)
    if with_alpha:
        Image.fromarray(np.dstack([arr.astype(np.uint8),np.asarray(m)]).astype(np.uint8),'RGBA').crop(b).save(f'out/{name}.webp','WEBP',quality=80,method=6)
    else:
        Image.fromarray(arr.astype(np.uint8)).crop(b).save(f'out/{name}.webp','WEBP',quality=80,method=6)
    return b
def save_mask(name,m,pad=4):
    b=box(m,pad); a=np.asarray(m)
    rgba=np.zeros((H,W,4),np.uint8); rgba[...,3]=a
    Image.fromarray(rgba,'RGBA').crop(b).save(f'out/{name}-m.png',optimize=True)
dd=np.asarray(Image.fromarray(np.clip(diff,0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))).astype(float)
PEOPLE=Image.fromarray(((dd>np.percentile(dd[:,520:1300],50))*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(4))
P=np.asarray(PEOPLE).astype(float)[...,None]/255
def silm(k): return P
for k,m in REG.items():
    Sm=silm(k)
    sad_l=Sm*match(D,L,m)+(1-Sm)*L      # людина з темного кадру, стіна зі світлого
    hap_d=Sm*match(L,D,m)+(1-Sm)*D      # людина зі світлого кадру, стіна з темного
    meta[k]=save(f'{k}-0d',D,m); save(f'{k}-0l',sad_l,m); save(f'{k}-1l',L,m); save(f'{k}-1d',hap_d,m); save_mask(k,m)
for k,r in APP.items(): meta['a-'+k]=save('a-'+k,L,rectm(*r,4 if k in ('micro','pump') else 10),with_alpha=True)
dark.save('out/dark.webp','WEBP',quality=78,method=6)
# світлий фон з вимкненими приладами: їхні зони беремо з темного кадру, перефарбованого під світло
Lb=L.copy(); GD=match(D,L,None,local=False)
for k in ['tv','boiler','micro','light','shelf','pump','kettle']:
    x0,y0,x1,y1=APP[k] if k!='kettle' else KETTLE
    ring=np.zeros((H,W),bool); ring[y0:y1,x0:x1]=True; ring[y0+8:y1-8,x0+8:x1-8]=False
    delta=(L[ring]-GD[ring]).mean(0)                     # підгонка тону під стіну на краях вставки
    mk=np.asarray(rectm(x0,y0,x1,y1,6)).astype(float)[...,None]/255
    Lb=mk*np.clip(GD+delta,0,255)+(1-mk)*Lb
Image.fromarray(Lb.astype(np.uint8)).save('out/lit.webp','WEBP',quality=78,method=6)
json.dump(meta,open('out/meta.json','w')); print(meta)
