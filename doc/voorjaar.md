# Sport, water en bloemen in Nederland3D

De gewone build leest de lokale JSON-bestanden in data. Voor het verversen van de bronnen zijn Python, osmium, requests en shapely nodig. Houd de bronbestanden en de cache buiten Git.

De [visuele controles](beeld-en-beweging.md) laten onder meer het vangen bij korfbal en het kielzog van pleziervaart zien.

## Bronnen en verwerking

- Gebruik voor `vrijetijd.py` en `corsoroutes.py` het [Nederlandse OSM-extract van Geofabrik](https://download.geofabrik.de/europe/netherlands.html). De gebruikte opname is van 19 december 2026. De geodata zijn © [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright), ODbL. De kaart gebruikt een lokale projectie in meters rond Amersfoort.
- `strandopgangen.py` zoekt uiteinden van wegen en paden die naar de kust lopen. Dit zijn geschatte opgangen. De kaart gebruikt de afstand tot de dichtstbijzijnde opgang, ook over tegelgrenzen. De grens voor de drukke strandzone is 1.000 meter.
- `bloementuin.py` gebruikt [de omtrek van de Keukenhof](https://www.openstreetmap.org/way/24463630) en de paden, gebouwen en waterpartijen in het park. De perken zijn een ontwerp op basis van deze geometrie. De actuele aanplant wisselt per jaar. De corsowagens rijden op drie geselecteerde wegdelen in de Bollenstreek. De kaart simuleert geen officiële dienstregeling of actuele wegafsluitingen.
- De gewasgroep voor bloembollen komt uit BRP 2025. De kleuren zijn reproduceerbaar per perceel. Het gewastype specificeert geen cultivar.
- `kanowater.py` vult bij vijf verhuurpunten de geometrie aan met lokale uitsneden uit OpenStreetMap. [Leusden Natuurlijk](https://leusdennatuurlijk.nl/alle-locaties/kanoroutes/) beschrijft de overstap bij Stuw Asschat. De animaties zijn geen vaaradvies.
- `clubkleuren.py` gebruikt de infoboxen van de [Nederlandstalige Wikipedia](https://nl.wikipedia.org/) via de MediaWiki-API. De laatste naam in elk record verwijst naar de paginatitel van de club. Alleen kleurwaarden, een eventueel streepaccent en de locatie blijven bewaard. De positie komt uit een coördinaat of een unieke naamovereenkomst met een sportpark. Deze methode kan zich vergissen bij gedeelde accommodaties. Zie ook het [tenue van RODA ’46](https://www.roda46.nl/club/over-roda46/profiel/). De kaart kiest de dichtstbijzijnde club van dezelfde sport tot 280 meter en gebruikt anders een stabiele vervangkleur. De tegenstander krijgt een contrasterend tenue.
- Huis Stoutenburg is een gestileerd model naar de [historische buitenplaats](https://www.routesinutrecht.nl/locaties/3319731424/kasteel-stoutenburg-2). Voor andere kastelen en buitenplaatsen gebruikt de kaart de beschikbare contouren en afmetingen.
- Een pont met expliciete autotoegang krijgt een autodek. Bij ontbrekende gegevens gebruikt de kaart de naam en bij grotere lijnen de vervoerder en het type dienst. Visserskotters worden herkend aan AIS-type 30 of een visserijregistratie. Drogen van netten en bewegingen op sportvelden zijn gesimuleerd.

## Verversen

Voer de opdrachten uit in de hoofdmap met een bestaande tijdelijke map voor de broncache. Sla de [OSM-uitsnede van de Keukenhof](https://api.openstreetmap.org/api/0.6/map.json?bbox=4.534,52.264,4.557,52.278) op als keukenhof.json in die map.

```powershell
python tools/vrijetijd.py $bron/nl.osm.pbf > data/vrijetijd.json
python tools/strandopgangen.py
python tools/bloementuin.py $bron/keukenhof.json
python tools/corsoroutes.py $bron/nl.osm.pbf
python tools/kanowater.py $bron
python tools/clubkleuren.py $bron
node tools/watercontrole.mjs
npm run build
npm test
```

Gebruik voor de uitvoeromleiding PowerShell 7 met UTF-8. Met `--offline` leest de clubimport alleen de bestaande cache. Controleer bij het vernieuwen of alle categorieën zijn opgehaald. De watercontrole beoordeelt iedere vermelding apart. De weergave kan verhuurpunten dicht bij elkaar combineren en slaat onbruikbare geometrie over.
