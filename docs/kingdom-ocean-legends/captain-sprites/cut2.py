import cv2, numpy as np
im=cv2.imread('src.png'); H,W=im.shape[:2]; cw,ch=W//4,H//2
def seg(cell,th,dil):
    g=cv2.cvtColor(cell,cv2.COLOR_BGR2GRAY).astype(np.float32)
    g=cv2.GaussianBlur(g,(0,0),1.2)
    gx=cv2.Sobel(g,cv2.CV_32F,1,0);gy=cv2.Sobel(g,cv2.CV_32F,0,1)
    e=(np.hypot(gx,gy)>th).astype(np.uint8)*255
    e=cv2.dilate(e,np.ones((3,3),np.uint8),iterations=dil)
    inv=255-e
    h,w=inv.shape
    ff=inv.copy(); mask=np.zeros((h+2,w+2),np.uint8)
    cv2.floodFill(ff,mask,(2,2),128)
    cv2.floodFill(ff,mask,(w-3,2),128); cv2.floodFill(ff,mask,(2,h-3),128); cv2.floodFill(ff,mask,(w-3,h-3),128)
    a=np.where(ff==128,0,255).astype(np.uint8)
    a=cv2.erode(a,np.ones((3,3),np.uint8),iterations=dil)
    n,lab,st,_=cv2.connectedComponentsWithStats(a)
    k=1+np.argmax(st[1:,cv2.CC_STAT_AREA]); a=np.where(lab==k,255,0).astype(np.uint8)
    cnts,_=cv2.findContours(a,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
    a=np.zeros_like(a); cv2.drawContours(a,cnts,-1,255,-1)
    return a
import sys
th=float(sys.argv[1]);dil=int(sys.argv[2])
tiles=[]
for i in range(8):
    r,c=divmod(i,4); cell=im[r*ch:(r+1)*ch,c*cw:(c+1)*cw].copy()
    a=seg(cell,th,dil); cv2.imwrite(f'a_{i}.png',a)
    bg=np.zeros_like(cell); bg[:]=(70,110,70); al=(a/255.0)[:,:,None]
    tiles.append((cell*al+bg*(1-al)).astype(np.uint8))
cv2.imwrite('check2.png',np.vstack([np.hstack(tiles[:4]),np.hstack(tiles[4:])]))
