// Run from the repository root. Supply a directory of original PDOK WMS
// responses to include the photographs in a local, offline inspection file.
import { readFileSync,writeFileSync,existsSync } from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import review from '../data/luchtfotocontrole.json' with {type:'json'}
const photos=process.argv[2]
const second=new Set([3,4,7,9,10,26,34,35,36,37,42,55,56,64,67,68,70,71,72,73,76,80,85,89,93,95,98,102,103,104,106,108,110,116,122,123,125,133,145,149,154,155,156,162,165,166,175,181,182,186,187,191,197,200,201,203,205,206])
const actions={
 bestaand:'Bestaande afhandeling behouden',
 onder:'Geen bovengronds huis op het dek',
 waterpoort:'Waterpoort met boog',
 stadspoort:'Stadspoort met vrije doorgang',
 poort:'Doorgang onder het gebouw',
 voetbrug:'Open overkapping',
 perron:'Perronkap met staanders',
 constructie:'Brugconstructie in plaats van huis',
 post:'Klein dienstgebouw langs het dek',
 rots:'Rotsen boven de waterdoorgang',
 doorgang:'Vrije fietsdoorgang onder de woningen',
 dek:'Brugvlak en overkapping',
 sluis:'Sluisgebouw naast de rijbaan',
 pand:'Gevelcontour op de brug afgestemd',
 trap:'Trap toegevoegd',
 pad:'Verhard tussenstuk toegevoegd',
 oversteek:'Oversteek aangesloten',
 eiland:'Bestaande bocht of eiland behouden',
 privé:'Gescheiden privétoegangen behouden',
 gedeeld:'Bestaande aansluiting via weg of pad',
 doorlopend:'Doorgaand fietspad behouden',
}
const labels={
 bestaand:'Bestaand', onder:'Andere hoogte', pand:'Contour',post:'Dienstgebouw',
 trap:'Trap',pad:'Verbinding',oversteek:'Oversteek',eiland:'Bocht of eiland',privé:'Privéterrein',gedeeld:'Gedeelde weg',doorlopend:'Doorlopend'
}
function url(x,z,half,year){
 const [a,b,c,d]=[52.154-(z+half)/111270,5.387+(x-half)/68430,52.154-(z-half)/111270,5.387+(x+half)/68430]
 return 'https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?service=WMS&version=1.3.0&request=GetMap&layers='+year+'_orthoHR&styles=&crs=EPSG:4326&bbox='+[a,b,c,d].join(',')+'&width=480&height=480&format=image/jpeg'
}
const count={brug:0,fiets:0}
const rows=review.map(row=>{
 const [x,z]=row.xy, bridge=!!row.buildings,mode=row.mode||row.buildings.at(-1).mode
 const changed=bridge?mode!=='bestaand':['pad','oversteek','trap'].includes(mode)
 if(changed)count[bridge?'brug':'fiets']++
 const action=Array.from(new Set(row.buildings?.map(b=>actions[b.mode])||[actions[mode]])).join(' · ')+(row.channel?' met fietsgoot':'')
 const d=bridge?28:17,coords=[(52.154-z/111270).toFixed(7),(5.387+x/68430).toFixed(7)]
 const hash='#view='+[...coords,bridge?72:47,-24,49,2,42].join(',')+'&light=day'
 const ref=(row.ways||row.buildings.map(b=>b.way)).map(id=>[id,'https://www.openstreetmap.org/way/'+id])
 for(const b of row.buildings||[])if(b.bag)ref.push(['BAG '+b.bag,'https://bagviewer.kadaster.nl/lvbag/bag-viewer/index.html#?objectId='+b.bag])
 const img=[2026,...(second.has(row.id)?[2025]:[])].map(year=>{
 const file=photos&&join(photos,'p'+year+'-'+row.id+'.jpg')
 if(photos&&(!existsSync(file)||readFileSync(file).readUInt16BE()!==0xffd8))throw Error(file)
 return {year,url:url(x,z,d,year),src:photos?'data:image/jpeg;base64,'+readFileSync(file).toString('base64'):null}
 })
 return {...row,bridge,mode,changed,action,d,coords,hash,ref,img,label:labels[mode]||'Bijzonder bouwwerk'}
})
const md=['# Luchtfotocontrole van 207 locaties','',
'De 151 brugmeldingen en 56 fietspadmeldingen komen uit de landelijke controle van Nederland3D 1.10.0. Bij de Tolbrug (91) vallen twee panden onder één melding. Naast melding 53 is ook een tweede, vergelijkbaar bouwdeel gecorrigeerd. De nummers verwijzen naar locaties, niet naar afzonderlijke objecten.','',
'De vergelijking gebruikt de [PDOK-luchtfoto van 2026](https://www.pdok.nl/-/hoge-resolutie-luchtfoto-2026-nu-beschikbaar-bij-pdok), op 58 plekken ook die van 2025, de [BAG van het Kadaster](https://api.pdok.nl/kadaster/bag/ogc/v2/collections/pand) en [OpenStreetMap](https://www.openstreetmap.org/copyright) via Geofabrik. Luchtfoto’s tonen het bovenaanzicht. Hoogtelagen, gebouwpassages en toegangsbeperkingen zijn getoetst aan de brongegevens. Gevels, torens, trappen en tunnelhoogtes zijn gestileerd.','',
'Bij '+count.brug+' brugmeldingen is de weergave aangepast. Negen meldingen hadden al een passende afhandeling. Van de '+count.fiets+' aangevulde verbindingen bij fietspaden zijn er acht een trap, twee een oversteek en één een verhard pad. Bij de overige 45 zou een extra lijn een bestaande verbinding verdubbelen of een ongewenste doorsteek maken.','',
'De online kaartlinks tonen de gepubliceerde versie. Kopieer voor de lokale versie het gedeelte vanaf #view= achter Nederland3D.html. De interactieve lokale fotoweergave opent de lokale versie direct.','',
'Herhaal de controle met `node tools/kaartcontrole.mjs --verify`. Een gewijzigde bronlijn, een afwijkend pand of een nieuw signaal vraagt opnieuw om beoordeling. De ruwe proef meet rechthoeken van bronpanden en uiteinden van fietspaden. Een beoordeelde melding betekent dat de oorzaak bekend is. De test garandeert geen volledige landelijke dekking.','',
'De poortmodellen zijn onder andere gebaseerd op de [Nobelpoort](https://www.zierikzee-monumentenstad.nl/Nobelpoort) en de [Oude Gouwsboom](https://commons.wikimedia.org/wiki/File:Oude_Gouwsboom1_Enkhuizen.jpg).']
for(const row of rows){
 if(row.id===1||row.id===152)md.push('','## '+(row.bridge?'Bruggen en gebouwen':'Fietspaden'),'','| Nr. | Kaart | Beoordeling | Actie | Luchtfoto | Gegevens |','|---:|---|---|---|---|---|')
 md.push('| '+[row.id,'['+row.coords.join(', ')+'](https://rahoebe.github.io/Nederland3D/'+row.hash+')',row.note,row.action,row.img.map(o=>'['+o.year+']('+o.url+')').join(' · '),row.ref.map(([id,url])=>'['+id+']('+url+')').join(' · ')].join(' | ')+' |')
}
writeFileSync('luchtfotocontrole.md',md.join('\n')+'\n')
if(photos){
 const tpl=readFileSync(new URL('./fotoverslag.html',import.meta.url),'utf8')
 const content=JSON.stringify({rows,map:pathToFileURL('Nederland3D.html').href}).replaceAll('<','\\u003c')
 writeFileSync('luchtfotocontrole.local.html',tpl.replace('/*DATA*/',()=>content))
}
console.log(count)
