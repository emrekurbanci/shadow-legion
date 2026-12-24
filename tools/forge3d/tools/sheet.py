import sys
from PIL import Image
n=int(open('/tmp/g3/n.txt').read()); cols=int(sys.argv[1]); k=float(sys.argv[2])
ims=[Image.open(f'/tmp/g3/n{i}.png').convert('RGB') for i in range(n)]; w,h=ims[0].size; rows=-(-n//cols)
o=Image.new('RGB',(w*cols,h*rows))
for i,im in enumerate(ims): o.paste(im,((i%cols)*w,(i//cols)*h))
o.resize((int(o.width*k),int(o.height*k)),Image.LANCZOS).save('/tmp/g3/o.png')
