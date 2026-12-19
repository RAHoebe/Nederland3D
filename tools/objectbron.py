"""Extract tagged public sites, runways, courses, embankments and shorelines."""
import osmium as o,json,sys
from pathlib import Path
src=Path(sys.argv[1])
factory=o.geom.GeoJSONFactory()
select={
 'historic':'fort castle bunker monument memorial city_gate defensive_wall rampart',
 'building':'bunker fort stadium mosque temple grandstand parking garage_multistorey',
 'amenity':'place_of_worship biergarten',
 'leisure':'stadium track outdoor_seating',
 'tourism':'zoo artwork aquarium',
 'man_made':'dyke dike embankment',
 'barrier':'retaining_wall',
 'embankment':'yes dyke flood_bank both left right',
 'natural':'beach sand coastline',
 'place':'square',
 'highway':'pedestrian raceway',
 'sport':'athletics running rugby rugby_union rugby_league rugby_sevens motor motorcycling karting',
 'aeroway':'runway taxiway apron taxilane parking_position holding_position aerodrome helipad',
 'parking':'multi-storey multi_storey rooftop',
 'waterway':'dam dyke',
 'zoo':'*','animal':'*','artwork_type':'*','fortification_type':'*','castle_type':'*','outdoor_seating':'*'
}
keep=set(select)|set('name name:nl alt_name height min_height building:levels religion denomination roof:shape roof:height width ref surface access bridge tunnel layer species genus species:nl animal:nl lanes location operator description material area military historic:period landuse type parking:levels tracktype'.split())
with (src.parent/'object.jsonl').open('w',encoding='utf8') as f:
 for a in (o.FileProcessor(str(src)).with_locations('sparse_mem_array').with_filter(o.filter.EntityFilter(o.osm.NODE|o.osm.WAY)).with_filter(o.filter.KeyFilter(*select))):
    t=dict(a.tags)
    if not any(k in select and (select[k]=='*' or any(m in select[k].split() for m in v.split(';'))) for k,v in t.items()):continue
    if t.get('highway')=='pedestrian' and 'name' not in t and t.get('area')!='yes':continue
    if 'barrier' in t and t.get('barrier')=='retaining_wall' and not t.get('historic'):continue
    try:g=factory.create_point(a) if a.is_node() else factory.create_linestring(a)
    except RuntimeError:continue
    print('['+json.dumps({k:v[:140] for k,v in t.items() if k in keep},ensure_ascii=False,separators=(',',':'))+','+g+']',file=f)
