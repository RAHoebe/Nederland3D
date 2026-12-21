"""Read the VBO archive inside the national PDOK BAG extract.
Only coordinates and use class are retained for offline spatial matching.
"""
from pathlib import Path
import numpy as np
from pyproj import Transformer
import zipfile,sys,re
from concurrent.futures import ProcessPoolExecutor
t=Path(sys.argv[1])
tr=Transformer.from_crs(28992,4326,always_xy=True)
def segment(i):
    with zipfile.ZipFile(t/'VBO.zip')as z:
        acc=[]
        for filename in z.namelist()[i::6]:
            for row in z.read(filename).split(b'<Objecten:Verblijfsobject>')[1:]:
                if b'<Historie:eindGeldigheid>' in row or b'<Historie:eindRegistratie>' in row or b'<Objecten:status>Verblijfsobject in gebruik' not in row:continue
                start=row.find(b'<gml:pos>')
                if start<0:continue
                x,y,*_=row[start+9:row.index(b'</gml:pos>',start)].split()
                code=1 if b'>woonfunctie<' in row else 2 if b'>winkelfunctie<' in row else 3 if b'>onderwijsfunctie<' in row else 4 if b'>overige gebruiksfunctie<' in row else 5
                acc.append((float(x),float(y),code))
    a=np.array(acc)
    u,v=tr.transform(a[:,0],a[:,1])
    a[:,0]=(u-5.387)*68430
    a[:,1]=(52.154-v)*111270
    np.save(t/f'vbo{i}.npy',a.astype('float32'))
    return len(a)
if __name__=='__main__':
    with ProcessPoolExecutor(max_workers=6) as pool:
        print(list(pool.map(segment,range(6))))
