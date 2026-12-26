import cv2, numpy as np, json
im=cv2.imread('src.png'); H,W=im.shape[:2]; cw,ch=W//4,H//2
dirs=[0,315,270,225,180,135,90,45]
items=[]
for i in range(8):
    r,c=divmod(i,4); cell=im[r*ch:(r+1)*ch,c*cw:(c+1)*cw].copy()
    a=cv2.imread(f'a_{i}.png',0)
    k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(31,31))
    core=cv2.morphologyEx(a,cv2.MORPH_OPEN,k)
    n,lab,st,_=cv2.connectedComponentsWithStats(core); j=1+np.argmax(st[1:,cv2.CC_STAT_AREA]); core=np.where(lab==j,255,0).astype(np.uint8)
    cnts,_=cv2.findContours(core,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    (cx,cy),R=cv2.minEnclosingCircle(max(cnts,key=cv2.contourArea))
    circ=np.zeros_like(a); cv2.circle(circ,(int(cx),int(cy)),int(R*0.985),255,-1)
    m=cv2.bitwise_and(cv2.bitwise_or(core,cv2.bitwise_and(a,cv2.dilate(core,np.ones((3,3),np.uint8),iterations=14))),circ)
    yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]]
    far=(np.hypot(xx-cx,yy-cy)>R*0.80)
    f=cell.astype(np.int32); lum=(f[:,:,0]+f[:,:,1]+f[:,:,2])//3; sat=f[:,:,2]-f[:,:,0]
    grey=(lum<192)&(lum>115)&(sat<32)&far
    m=np.where(grey,0,m).astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))
    n,lab,st,_=cv2.connectedComponentsWithStats(m); j=1+np.argmax(st[1:,cv2.CC_STAT_AREA]); m=np.where(lab==j,255,0).astype(np.uint8)
    cn,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); m=np.zeros_like(m); cv2.drawContours(m,cn,-1,255,-1)
    # на 1px внутрь, чтобы не было светлой каймы фона, и мягкий край
    m=cv2.erode(m,np.ones((3,3),np.uint8),iterations=1)
    al=cv2.GaussianBlur(m,(0,0),1.0)
    items.append((cell,al,cx,cy,R))
Rm=float(np.median([t[4] for t in items])); print('R',[round(t[4]) for t in items],'median',Rm)
S=512; body_r=190.0
sc=body_r/Rm
import os; os.makedirs('out',exist_ok=True)
tiles=[]
for i,(cell,al,cx,cy,R) in enumerate(items):
    rgba=np.dstack([cell,al])
    M=np.float32([[sc,0,S/2-cx*sc],[0,sc,S/2-cy*sc]])
    o=cv2.warpAffine(rgba,M,(S,S),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_CONSTANT,borderValue=(0,0,0,0))
    # убрать цвет фона из полупрозрачных краёв: взять цвет с внутренней стороны
    a=o[:,:,3]
    cv2.imwrite(f'out/ocean-captain-d{dirs[i]//45*0 + (dirs[i]//45)}.png',o)
    bg=np.zeros((S,S,3),np.uint8); bg[:]=(70,110,70); af=(a/255.0)[:,:,None]
    tiles.append((o[:,:,:3]*af+bg*(1-af)).astype(np.uint8))
cv2.imwrite('final_check.png',np.vstack([np.hstack(tiles[:4]),np.hstack(tiles[4:])]))
# оценка запаса: радиус непрозрачного контента от центра
for i in range(8):
    o=cv2.imread(f'out/ocean-captain-d{dirs[i]//45}.png',cv2.IMREAD_UNCHANGED); ys,xs=np.where(o[:,:,3]>40)
    print(dirs[i],'max radius',round(float(np.max(np.hypot(xs-S/2,ys-S/2)))))
