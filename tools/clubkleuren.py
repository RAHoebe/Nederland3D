"""Link Dutch Wikipedia kit facts to OSM sports centres. No article text is retained."""
import requests,re,json,sys,time,unicodedata
from pathlib import Path
from collections import Counter
s=requests.Session()
s.headers['User-Agent']='Nederland3D/1.9.0 (github.com/RAHoebe/Nederland3D)'
cache=Path(sys.argv[1])
def norm(t):
    return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',t.lower()))
parks={}
for rows in json.loads(Path('data/vrijetijd.json').read_text()).values():
    for k,x,z,*args in rows:
        if k=='club':parks.setdefault(norm(args[0]),[]).append((x,z))
items={}
def process(pages,sport):
    for a in pages.values():
        raw=a.get('revisions',[{'*':''}])[0]['*']
        def field(k):
            m=re.search(r'(?im)\|\s*(?:'+k+r')[ \t]*=[ \t]*([^\n}]*)',raw)
            return m[1].strip() if m else ''
        def color(k):
            v=field(k).lstrip('#')[:6]
            return int(v,16) if re.fullmatch('[a-fA-F0-9]{6}',v) else None
        shirt=color('body1|body_1|body')
        if shirt is None or field('opgeheven'):continue
        arm=color('leftarm1|leftarm_1')
        if shirt==0xffffff and arm and field('pattern_b1'):shirt=arm
        pants=color('shorts1|shorts_1')
        pos=a.get('coordinates',[{}])[0]
        if pos and 50.72<pos['lat']<53.58 and 3.3<pos['lon']<7.3:
            x,z=round((pos['lon']-5.387)*68430),round((52.154-pos['lat'])*111270)
        else:
            keys=[a['title'],field('naam|clubnaam'),field('complex|sportpark|stadion|accommodatie')]
            matches=[parks[norm(t)][0] for t in keys if len(norm(t))>4 and len(parks.get(norm(t),[]))==1]
            if not matches:continue
            x,z=matches[0]
        pattern=field('pattern_b1').lower()
        colors={'black':0x161921,'blue':0x1446bf,'white':0xffffff,'green':0x12833f,'red':0xe31c24,'yellow':0xffdb14,'orange':0xff791c}
        stripe=next((v for k,v in colors.items() if k in pattern and v!=shirt),None) if re.search('strip|hoop|half|band|vert',pattern) else None
        items[sport,a['pageid']]=[sport,x,z,shirt,pants,a['title'],stripe]

def category(sport,cat):
    params=dict(generator='categorymembers',gcmtitle='Categorie:'+cat,gcmnamespace=0,gcmlimit=50,prop='revisions|coordinates',rvprop='content',colimit=50)
    for i in range(15):
        fn=cache/(norm(cat)+str(i)+'.json')
        if fn.exists():
            a=json.loads(fn.read_bytes())
        else:
            if '--offline' in sys.argv: break
            time.sleep(6)
            r=s.get('https://nl.wikipedia.org/w/api.php',params=dict(action='query',format='json',**params),timeout=45)
            if r.status_code==429:
                time.sleep(max(60,int(r.headers.get('Retry-After','60'))))
                r=s.get('https://nl.wikipedia.org/w/api.php',params=dict(action='query',format='json',**params),timeout=45)
            if not r.ok:print(r.status_code,flush=True);return
            a=r.json()
            fn.write_bytes(r.content)
        if 'error' in a: print(a['error']);return
        process(a.get('query',{}).get('pages',{}),sport)
        if 'continue' not in a:break
        params.update(a['continue'])
    print(cat,len(items),flush=True)
provs=['Utrecht (provincie)','Gelderland','Zuid-Holland','Noord-Holland','Noord-Brabant','Overijssel','Friesland','Groningen (provincie)','Drenthe','Flevoland','Zeeland','Limburg (Nederland)']
for spt,cat in [('korfball','Nederlandse korfbalvereniging'),('rugby','Nederlandse rugbyclub'),('handball','Nederlandse handbalclub'),('baseball','Nederlandse honkbalclub'),('basketball','Nederlandse basketbalclub'),('volleyball','Nederlandse volleybalclub')]:
    category(spt,cat)
for p in provs:category('field_hockey','Hockeyclub in '+p)
for p in provs:category('soccer','Amateurvoetbalclub in '+p)
print(Counter(v[0] for v in items.values()))
dest=Path('data/clubkleuren.json') if '--preview' not in sys.argv else cache/'tenues.json'
dest.write_text(json.dumps(list(items.values()),separators=(',',':')))
