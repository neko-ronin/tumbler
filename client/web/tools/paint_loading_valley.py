"""The loading journal's watercolour of the valley (art/loading/journal-valley-v1.jpg), on white: the page multiplies it over its paper.

Painted from one view of the game itself, REFERENCE. Needs numpy and ffmpeg; run only if that view changes, then run
trace_loading_valley.py for the pencil and the brush:  python3 client/web/tools/paint_loading_valley.py
"""
import subprocess
from pathlib import Path
import numpy as np
REPO=Path(__file__).resolve().parents[3]
REFERENCE=REPO/'docs/reviews/loading-valley-2026-12-28/reference.png';ART=REPO/'client/web/art/loading'
W,H,X,Y=1920,800,0,24
def load(p,vf):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-vf',vf,'-pix_fmt','rgb24','-f','rawvideo','-'],check=True,capture_output=True).stdout,np.uint8).reshape(H,W,3)/255.
def save(a,p,q=2):subprocess.run(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{a.shape[1]}x{a.shape[0]}','-i','-','-q:v',str(q),p],input=(np.clip(a,0,1)*255+.5).astype(np.uint8).tobytes(),check=True)
def box(a,r):
    for ax in (0,1):
        n=a.shape[ax];p=[(0,0)]*a.ndim;p[ax]=(r+1,r);c=np.cumsum(np.pad(a,p,'edge'),ax);a=(np.take(c,np.arange(2*r+1,n+2*r+1),ax)-np.take(c,np.arange(0,n),ax))/(2*r+1)
    return a
def blur(a,r):
    for _ in range(3):a=box(a,max(1,int(r)))
    return a
def lum(a):return a @ np.array([.3,.59,.11])
def kuwahara(a,r):
    m=box(a,r//2);v=box((a*a).sum(2),r//2)-(m*m).sum(2);best=np.full(v.shape,9.);out=m.copy()
    for dy in (-1,0,1):
        for dx in (-1,0,1):
            s=np.roll(v,(dy*r//2,dx*r//2),(0,1));k=s<best;best=np.where(k,s,best);out[k]=np.roll(m,(dy*r//2,dx*r//2),(0,1))[k]
    return out
def noise(rng,r):n=blur(rng.normal(size=(H,W)),r);return n/n.std()
def regions(a):
    """What each pixel is, from its colour: 0 sky, 1 rock, 2 green land, 3 water."""
    s=blur(a,3);r,g,b=s[...,0],s[...,1],s[...,2];y,x=np.mgrid[0:H,0:W]
    line=np.interp(np.arange(W),[0,680,760,900,1010,1090,1150,1300,1480,1700,1920],[0,0,14,40,96,84,106,140,160,196,232])
    sky=(y<line+16)&(b>r*.97)|(y<line-26)
    water=(g>r*1.07)&(b>r*.86)&(y>395);water&=~((x<640)&(y<520));water|=(y>404)&(y<530)&(x>1150)&(g>r*.99)&(b>r*.84)&(lum(s)>.36)
    # The open lake is all water, whatever clouds it mirrors; the island is the only land in it.
    lake=np.array([(860,562),(1010,552),(1160,524),(1240,522),(1290,566),(1300,640),(1250,712),(1150,768),(1000,812),(560,860),(400,860),(560,790),(700,690),(830,640),(860,600)],float);inside=np.zeros((H,W),bool);px,py=lake.T
    for i in range(len(lake)):
        j=i-1;c=(py[i]>y)!=(py[j]>y);inside^=c&(x<(px[j]-px[i])*(y-py[i])/(py[j]-py[i]+1e-9)+px[i])
    river=np.array([(1376,500),(1440,508),(1510,512),(1600,500),(1720,512),(1808,502),(1770,488),(1660,482),(1612,470),(1700,462),(1840,476),(1900,468)],float)
    for (ax,ay),(bx,by) in zip(river[:-1],river[1:]):
        t=np.clip(((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2),0,1);inside|=((x-ax-t*(bx-ax))/1.5)**2+(y-ay-t*(by-ay))**2<np.interp(y,[455,515],[3.2,6.5])**2
    isle=((x-808)/40)**2+((y-668)/15)**2<1
    water=blur(((water|inside)&~isle).astype(float),3)>.5
    rock=~water&~sky&(lum(s)>.27)&(b>g*.62)&(y<560)|(y<np.interp(np.arange(W),[0,300,420,800,1000,1400,1920],[330,330,370,360,330,350,330]))&~sky&(lum(s)>.24)
    return np.where(sky,0,np.where(water,3,np.where(rock,1,2)))
# The moored wind blimps: x, y, length, and where the line meets the ground (the reference's own pixels, below the crop).
BLIMPS=[(884,340,56,790,585),(1368,320,32,1330,450),(1470,618,28,1406,815),(1102,752,38,1040,800),(1772,584,22,1712,810),(1592,448,14,1568,520),(1810,440,13,1795,500),(1578,382,11,1570,430),(1520,506,14,1500,560)]
def trees(a,k,rng):
    """Where the real conifers stand: the darkest upright marks of the green land, nearer ones larger. [x, foot y, height]"""
    L=lum(a);size=lambda y:np.interp(y,[250,330,400,560,800],[13,16,22,38,58])
    d=blur(L,9)-blur(L,2);ok=blur((k==2).astype(float),2)>.8;ok[:250]=False
    ys,xs=np.nonzero(ok&(d>np.interp(np.mgrid[0:H,0:W][0],[250,420,560,800],[.003,.004,.011,.013])));o=np.argsort(-(d[ys,xs]+rng.random(len(ys))*.012));used=np.zeros((H,W),bool);out=[]
    for i in o:
        x,y=xs[i],ys[i]
        if used[y,x]:continue
        h=size(y)*rng.uniform(.75,1.25);foot=min(H-6,int(y+h*.45))
        if k[foot,x]!=2 or k[max(0,int(foot-h*.2)),x]!=2:continue
        out.append((x,foot,h));r=h*.36;used[max(0,int(y-r*1.0)):int(y+r*1.0),max(0,int(x-r)):int(x+r)]=True
    # None in front of a blimp.
    return np.array([t for t in sorted(out,key=lambda t:t[1]) if all(abs(t[0]-b[0])>b[2]*.6 or not(-b[2]*.4<t[1]-b[1]<b[2]*.35+t[2]) for b in BLIMPS)])
def grown(ts,rng):
    """Each tree as a soft dark cone of paint."""
    m=np.zeros((H,W))
    for x,f,h in ts:
        for yy in range(max(0,int(f-h)),int(f)):
            u=(yy-(f-h))/h;w=h*.21*u*(.75+.25*np.cos(u*22))+.6;m[yy,max(0,int(x-w)):min(W,int(x+w)+1)]=max(.35,.8-.25*u)*rng.uniform(.85,1)
    return blur(m,1)
if __name__=='__main__':
    a=load(str(REFERENCE),f'crop={W}:{H}:{X}:{Y}');rng=np.random.default_rng(4);k=regions(a)
    soft=lambda c,r=4:blur((k==c).astype(float),r)[...,None]
    sky,rock,green,water=(soft(c) for c in range(4));t=sky+rock+green+water
    wash,mid,fine=kuwahara(kuwahara(a,24),16),kuwahara(a,8),kuwahara(a,4)
    q=wash*.25+mid*.4+fine*.35;L=lum(q)[...,None]
    ramp=lambda v,lo,hi,*cs:np.stack([np.interp(np.clip((v[...,0]-lo)/(hi-lo),0,1),np.linspace(0,1,len(cs)),[c[i] for c in cs]) for i in range(3)],-1)
    # Each thing in its own few pigments, dark to light, keeping some of its own colour.
    S=ramp(L,.38,.78,(.50,.60,.78),(.66,.78,.90),(.80,.88,.94),(.99,.985,.97))
    R=ramp(L,.16,.72,(.36,.35,.44),(.60,.56,.58),(.84,.76,.66),(.965,.905,.80),(1,.98,.93))
    G=ramp(L,.05,.40,(.13,.24,.17),(.25,.38,.20),(.47,.57,.26),(.70,.73,.38),(.86,.82,.55))
    B=ramp(L,.17,.55,(.10,.36,.44),(.16,.52,.57),(.33,.70,.70),(.66,.87,.83))
    own=np.clip(q*1.55,0,1);p=(S*sky+(R*.8+own*.2)*rock+(G*.85+own*.15)*green+B*water)/t
    ts=trees(a,k,rng);tr=grown(ts,rng)[...,None];p=p*(1-tr*.72)+np.array([.10,.22,.16])*tr*.72
    # White things left as bare paper: the blimps and the falls.
    yy,xx=np.mgrid[0:H,0:W];falls=(np.abs(xx-805)<45)&(np.abs(yy-510)<60)
    p=p+(1-p)*blur(np.clip((fine.min(2)-.60)*7,0,1)*falls,1)[...,None]
    for bx,by,n,_,_ in BLIMPS:
        e=blur((((xx-bx)/(n*.5))**4+((yy-by)/(n*.29))**4<1).astype(float),1)[...,None];shade=np.clip((yy-by)/(n*.3),0,1)[...,None]*.16;p=p*(1-e)+(np.array([.99,.97,.93])-shade*np.array([.8,.9,.7]))*e
    # Paint dries darker at the rim of each wash, and settles in the paper's grain.
    v=lum(mid);edge=np.clip((blur(v,5)-blur(v,1))*3.2,0,.3)+np.clip(np.abs(np.gradient(blur(k.astype(float),1))[0])+np.abs(np.gradient(blur(k.astype(float),1))[1]),0,.5)*.22
    p*=1-edge[...,None]*np.array([.75,.6,.5]);grain=.03*noise(rng,1)+.05*noise(rng,14)+.06*noise(rng,48);p=1-(1-p)*np.clip(1+1.6*grain[...,None],.45,1.5)
    y,x=np.mgrid[0:H,0:W];wob=20*noise(rng,60)+9*noise(rng,20)
    e=np.minimum(np.minimum(x,W-x)*.8,np.minimum(y*1.5+34,(H-y)*1.15))+wob
    m=np.clip((e-18)/62,0,1);m=m*m*(3-2*m);p=1-(1-p)*m[...,None]
    save(p,str(ART/'journal-valley-v1.jpg'),4)
