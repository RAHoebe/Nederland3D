# Controle van Nederland3D

Deze controle betreft versie 1.14.0. De aantallen zijn een momentopname.

Voor een nieuwe computer beschrijft [de overdracht](verder-werken.md) hoe je de broncode opent en met een nieuwe chat begint.

## Welke kaartmappen horen bij elkaar?

| Map | Bestanden | Functie | In Git |
| --- | ---: | --- | --- |
| `kaart/` | 194 | Landelijke bronpakketten van 20 bij 20 km die de build verder opdeelt | Ja |
| `live-kaart/` | 3.570 | Lokale kaart met ondersteuning voor de browserextensie, naast `Nederland3D.html` | Ja |
| `sim-kaart/` | 3.568 | Zelfstandige simulatie voor de lokale simversie, de download en GitHub Pages | Nee |

De aantallen gaan uit van een schone bouw. Elke uitvoermap bevat 1.651 tuinbestanden en de drie historische lagen `peiljaren.js`, `grondtoen.js` en `wegentoen.js`. De liveversie heeft ook `feeds.js` en `meters.js`. De applicatiecode en de stijl verschillen. Bij een release bouwt GitHub de simulatie in een lege map.

## Controles vanuit de projectmap

- `npm run build` bouwt de vier startbestanden en maakt het lokale rapport `doc/kaartcontrole.md`. De controle vond 39.339 kaartcellen, 104.363 brugdelen, 12.618 tunneldelen en 324.060 fietspaden. Alle 207 eerder beoordeelde locaties werden herkend. Geen van de ingestelde regels leverde een nieuw open signaal op.
- Alle 430 tests van `npm test` slaagden. De controles voor [beeld en beweging](beeld-en-beweging.md) toetsen onder meer de treinrichting, het loopritme, de vangst tussen beide handen, fietsmodellen, draaiende wielen, oeverafstanden, kroonvormen en wegdek.
- De vier lokale startbestanden zijn in Chrome geopend. De controles bekeken onder meer het versienummer, de instellingentabs, de zoekfunctie van Statistieken in het verleden en nu, het laden van de tijdlagen en WebGL 2. De simulaties deden hierbij geen externe netwerkverzoeken.
- De [landelijke tijdcontrole](tijdreis.md#lokale-controle) verwerkt per jaar 40.771 tegels, inclusief historische aanvullingen. De statistiektests bestrijken alle 194 historische jaren.
- De lokale voorbeeldpagina’s staan in `doc/`. De bijbehorende screenshots staan in `screenshots/`. Bestanden met `.local.` in hun naam blijven buiten Git. De [vaste proefvluchten](proefvluchten.md) gebruiken de map [screenshots/referentie](../screenshots/referentie/).

De automatische controles kunnen niet bepalen of elk gebouw en ieder pad er in werkelijkheid precies zo uitziet.

## Stationspassages

De landelijke controle vergelijkt de 397 stationslocaties met de OpenStreetMap-gegevens binnen 330 meter. Bij 245 stations zijn gelijkvloerse oversteekplaatsen in de omgeving gevonden, bij 70 bruggen voor voetgangers of fietsers en bij 152 ondergrondse verbindingen of lager gelegen paden in de buurt van spoor. De groepen overlappen. Na uitsluiting van open pleinen zonder expliciete tunnelmarkering bevat de kaart voor 151 stations gegevens om ondergrondse passages af te schermen. Dit is een automatische controle van de kaartgeometrie. De entrees in Utrecht Overvecht zijn afzonderlijk gemodelleerd.

## Bronbestanden voor stations, sportvelden, gebouwen en schoolpleinen verversen

Voor de gewone build volstaan de gegevens in de repository. Gebruik voor een nieuwe extractie een lege werkmap buiten de repository, een Nederlands OpenStreetMap-bestand in PBF-formaat en het uitgepakte deelarchief `VBO.zip` uit de landelijke BAG in die werkmap. De [handleiding](handleiding.md#schooldag-tuinspel-en-sneeuw) vermeldt bronnen en beperkingen. De Python-scripts gebruiken osmium, NumPy, Shapely 2, pyproj en requests. Start vanuit de projectmap met de juiste paden voor `nl.osm.pbf` en `werkmap`.

```text
python tools/parkvelden.py nl.osm.pbf
python tools/stationspassages.py nl.osm.pbf
python tools/overwegen.py nl.osm.pbf werkmap
python tools/schoolbron.py nl.osm.pbf werkmap
python tools/schoolroutes.py nl.osm.pbf werkmap
python tools/pleinen.py werkmap
python tools/lunchroutes.py werkmap
python tools/gebruiksdoelen.py werkmap
python tools/panddoelen.py werkmap
npm run build
npm test
```

Controleer daarna de wijzigingen in `data/parkvelden.json`, `data/schoolpleinen.json` en `data/panddoelen.json`. De bronbestanden en tijdelijke tussenresultaten zijn niet nodig in de repository.
