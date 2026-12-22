# Bronnen voor de detailkaart

De landelijke geometrie komt uit [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap-bijdragers, ODbL). Voor de hoofdgebouwen van IKEA en Radio Kootwijk gebruiken we ook pandcontouren uit de [BAG van het Kadaster via PDOK](https://api.pdok.nl/kadaster/bag/ogc/v2/collections/pand). De gevels, terreininrichting, vegetatie en aantallen dieren en voertuigen zijn gestileerde simulaties.

De weergave van de boomkronen varieert per locatie. Voorbeelden van begroeiing, water en wegdek staan in [Beeld en beweging](beeld-en-beweging.md).

## De gegevens bijwerken

De gewone build leest de voorbereide bestanden. Gebruik voor een nieuwe extractie dezelfde Nederlandse PBF als voor het wegennet. Voer de scripts vanuit de projectmap uit. Geef elk script de werkmap met `nederland.pbf` als eerste argument, behalve `gebieden.py`, dat het pad naar het PBF-bestand zelf verwacht.

1. Draai `tools/gebieden.py` en `tools/herkenning.py`. Vul met `tools/landmarkbron.py` de lokale BAG-cache in `pandpunten`. Draai daarna `tools/herkenningsindex.py`.
2. Draai `tools/bospaden.py` en `tools/lokalefiets.py`, gevolgd door `tools/routeindex.py`. De telling van paden betreft lijnstukken. Mountainbike- en ruiterpaden volgen routegegevens of aanwijzingen voor het gebruik van het pad. Voor fietsverkeer op gewone wegen gebruiken we een selectie van geschikte straten.
3. Draai `tools/groen.py` voor heggen en struikgewas. Verwerk dezelfde OSM-extractie met `tools/buitenbron.py` en daarna `tools/buitenindex.py` voor de kerk- en kasteelgegevens, volkstuinen, rugbyvelden, steigers, vlonders en kustlijn in `buiten.json`. Combineer de resultaten met de bestaande `centra.json`, `voorzieningen.json` en `gewas.json` via `tools/regiokaart.py`. Dit schrijft `kaart/regio.js`.
4. Draai `tools/rijstroken.py` opnieuw bij elke wijziging in de volgorde of geometrie van `data/netwerk.json`. Het schrijft één cijfer per snelwegdeel of verbindingsweg naar `data/rijstroken.txt`. Dezelfde volgorde geldt voor `data/strookfunctie.txt` met E voor uitvoegen, M voor invoegen en een streepje voor overige wegdelen. Naast de strooktags worden ook de aansluitingen op verbindingswegen en veranderingen in het aantal rijstroken gebruikt. Controleer het aantal ontbrekende koppelingen. Bij ontbrekende informatie geldt een terugval op twee rijstroken voor de hoofdrijbaan en één voor een verbindingsweg.
5. Voer na het wijzigen van het wegennet of `kaart/streek.js` ook `python tools/viaducten.py` uit. Het koppelt de brugdekken aan de genummerde wegdelen in `data/viaducten.json`. De hoogtes en aanlopen zijn schattingen.
6. Draai `tools/vakantieparken.py` voor de functionele gebieden uit [BRT TOP10NL van Kadaster via PDOK](https://api.pdok.nl/kadaster/brt-top10nl/ogc/v1/collections/functioneel_gebied_vlak). Gebruik daarna `tools/recreatie.py` met dezelfde werkmap als voor `gebieden.jsonl` en `kamperen.jsonl`. De parkgrenzen helpen bij het herkennen van bestaande kleine panden.
7. Bouw alle varianten met `npm run build` en controleer met `npm test`.

## Referenties voor de weergave

- Voor de vogelsoorten en leefgebieden zijn [Sovon](https://cms.dierenbescherming.nl/assets/common/actueel/Weidevogels-in-Nederland-Sovon-06022025.pdf#page=4) en [Eemland](https://www.natuurmonumenten.nl/natuurgebieden/eemland) geraadpleegd. De grazers zijn geïnspireerd op [Natuurmonumenten](https://www.natuurmonumenten.nl/kuddes) en [Wandel.nl](https://www.wandel.nl/routes/wandelroutes-langs-grote-grazers-tips/). De kaart toont geen actuele waarnemingen.
- Voorbeelden van routes staan bij [MTBroutes Leusden](https://www.mtbroutes.nl/utrecht/leusden) en [Buitenrijden](https://www.buitenrijden.nl/ruiterroutes). Raadpleeg ter plaatse de toegangsregels en bewegwijzering.
- De vliegveldtypen en toestellen zijn afgestemd op onder meer [Defensie](https://www.defensie.nl/defensieonderdelen/koninklijke-luchtmacht/vliegbases-en-luchtmachtonderdelen), [Teuge](https://teuge-airport.nl/bedrijven/zweefvliegclub-teuge/) en [Terlet](https://zweefvliegenterlet.nl/over-ons/onze-vlieglocatie/).
- Voor herbestemming zijn onder meer het [Militair Hospitaal](https://militairhospitaal.nl/), het [kazerneterrein in Ede](https://www.bezoek-ede.nl/cultuur/kazerneterrein) en het [Kruisherenhotel](https://www.herbestemming.nl/projecten/kruisherenhotel-maastricht) bekeken.
- Voorbeelden voor de 3D-modellen zijn [Radio Kootwijk](https://www.staatsbosbeheer.nl/uit-in-de-natuur/locaties/radio-kootwijk/monumentaal-zendcomplex), [vuurtoren Texel](https://www.nederlandsevuurtorens.nl/texel/), [de Oosterscheldekering](https://www.rijkswaterstaat.nl/water/waterbeheer/bescherming-tegen-het-water/waterkeringen/deltawerken/oosterscheldekering) en [IKEA Amersfoort](https://www.ikea.com/nl/nl/stores/amersfoort/).
