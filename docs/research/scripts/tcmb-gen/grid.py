import sys,glob
from PIL import Image, ImageDraw
d,out,cols,*ids=sys.argv[1:]
cols=int(cols);cells=[]
for i in ids:
    fr=sorted(glob.glob(f'{d}/{i}-t*-front.png'))
    if not fr: continue
    f=fr[0];a=Image.open(f);b=Image.open(f.replace('-front','-mine'))
    w=a.width//3;h=a.height//3
    c=Image.new('RGB',(w*2,h+14),'white');c.paste(a.resize((w,h)),(0,14));c.paste(b.resize((w,h)),(w,14));ImageDraw.Draw(c).text((2,0),i,fill='black');cells.append(c)
cw=cells[0].width;ch=cells[0].height;rows=(len(cells)+cols-1)//cols
s=Image.new('RGB',(cw*cols,ch*rows),'white')
for k,c in enumerate(cells): s.paste(c,((k%cols)*cw,(k//cols)*ch))
s.save(out);print(out,s.size)
