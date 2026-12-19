"""Local OVapi GTFS. Match train numbers, calendar, stops and full track geometry."""
from vrijebasis import *
import csv
def rows(name):
    with (root/('gtfs-'+name+'.csv')).open(encoding='utf-8-sig',newline='') as f:
        yield from csv.DictReader(f)
def pos(y,x):
    return [round((float(x)-5.387)*68430),round((52.154-float(y))*111270)]
def at(s):
    h,m,*_=s.split(':')
    return int(h)*60+int(m)
lines={r['route_id'] for r in rows('routes') if r['route_type']=='2'}
trips={r['trip_id']:r for r in rows('trips') if r['route_id'] in lines and r['trip_short_name'].isdigit()}
shapes={t['shape_id']:[] for t in trips.values() if t['shape_id']}
stops={r['stop_id']:[r['stop_name'],*pos(r['stop_lat'],r['stop_lon']),r['platform_code']] for r in rows('stops') if r['stop_lat'] and r['stop_lon']}
cal={r['service_id']:[] for r in trips.values()}
for r in rows('calendar_dates'):
    if r['service_id'] in cal and r['exception_type']=='1':cal[r['service_id']].append(int(r['date']))
for r in rows('shapes'):
    if r['shape_id'] in shapes:shapes[r['shape_id']].append(pos(r['shape_pt_lat'],r['shape_pt_lon']))
shapes={k:[list(p) for p in sh.LineString(v).simplify(3).coords] for k,v in shapes.items() if len(v)>1}
print(len(trips),len(shapes),flush=True)
used={}; calls=collections.defaultdict(list)
with (root/'gtfs-stop_times.csv').open(encoding='utf-8-sig',newline='') as f:
    for row in csv.reader(f):
        if row[0] in trips and row[2] in stops and row[4] and row[5] and row[6:8]!=['1','1']:
            used[row[2]]=stops[row[2]]
            calls[row[0]].append((int(row[1]),row[2],at(row[4]),at(row[5])))
out=collections.defaultdict(list)
for i,seq in calls.items():
    t=trips[i]
    if len(seq)>1:out[str(int(t['trip_short_name']))].append([t['service_id'],t['shape_id'],[r[1:] for r in sorted(seq)]])
print(len(out),len(used))
with gzip.open('data/treinritten.gz','wt',encoding='utf8') as f:json.dump(dict(lines=out,cal=cal,stops=used,shapes=shapes),f,separators=(',',':'),ensure_ascii=False)
