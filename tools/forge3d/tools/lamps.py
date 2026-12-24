# Fener ve ates canagi (saglam + kirik) → arena/src/assets/lamps.webp; sirasi arena/src/art/atlas.ts ile ayni
import os
from PIL import Image
O=os.environ.get('OUT','/tmp/g3')+'/lamps/'; I=[Image.open(f'{O}p_{i}.png').convert('RGBA') for i in range(4)]; GAP=4
o=Image.new('RGBA',(sum(i.width+GAP for i in I),max(i.height for i in I))); x=0
for i in I: print(x,0,i.width,i.height); o.paste(i,(x,0)); x+=i.width+GAP
o.save(os.path.dirname(os.path.abspath(__file__))+'/../../../arena/src/assets/lamps.webp',quality=90,method=6)
