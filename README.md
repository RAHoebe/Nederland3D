# Nederland3D

Verken Amersfoort en de omliggende 50 kilometer in een interactieve 3D-miniatuur. Zoom uit voor de snelwegen en het spoor in heel Nederland. Klik op een voertuig om mee te reizen. Het paarse label RS34 volgt de Valleilijn.

De [eerste release v1.0.0](https://github.com/RAHoebe/Nederland3D/releases/tag/v1.0.0) bevat Amersfoort en Hoevelaken. Voor de **regiokaart** gebruik je de huidige versie op `main`. Het zelfstandige HTML-bestand is circa 62 MB. Je kunt dezelfde browserextensie vanaf versie 1.0 gebruiken.

## Wegwijs

- Kies **Verkennen** of klik bovenaan op de plaatsnaam. Zoek naar een stad, dorp, station of gebouw. Probeer bijvoorbeeld Utrecht, de Domtoren en het Rijksmuseum. Via het kaartspeldje kun je ook meteen terug naar Amersfoort Centraal.
- **Station**, **Centrum** en **Snelweg** kiezen een locatie in de buurt van het midden van het scherm. **Regio** toont de omgeving van Amersfoort en **Nederland** het landelijke netwerk. Klik op een plaatsnaam op de kaart om in te zoomen.
- De regiokaart omvat 82 steden en grotere plaatsen en daarnaast kleinere dorpen. De browser bouwt de omgeving per vierkante kilometer op. De onderliggende kaart telt ruim twee miljoen gebouwvormen, waaronder circa 60.000 uitgebreidere contouren. Een deel van de panden wordt bij het tekenen weggelaten om de wegen en het spoor vrij te houden.
- Amersfoort heeft de meeste details. Elders in de regio zijn gebouwen, groen, rijstroken, hoogteverschillen en verkeersbewegingen sterker vereenvoudigd. Buiten de straal van 50 km zie je vooral snelwegen en spoor. Met NS verbonden verschijnen actuele treinen ook op de landelijke kaart.
- De regionale buslaag gebruikt OVapi. De live verkeersdrukte van NDW beperkt zich tot de A28 bij Amersfoort. De scheeps- en vluchtgegevens zijn ook nog op Amersfoort gericht.

## Starten

Download via **Code → Download ZIP**, pak de map uit en dubbelklik op **Nederland3D.html**. Gebruik een recente browser met WebGL 2 en hardwareversnelling. Het HTML-bestand bevat de kaart, modellen, Three.js en het lettertype. De simulatie werkt offline. Een server, NAS, Blender en Node.js zijn voor gebruik overbodig.

Sleep om te verplaatsen, draai en kantel met de rechtermuisknop en zoom met het wiel. Op een aanraakscherm kun je knijpen, draaien en met twee vingers verticaal slepen. Onderin kies je een plek. Met de **cameraknop** rechts wissel je van standpunt. Bij **Station** in Amersfoort kom je zo achtereenvolgens op het stationsplein, bij de Valleilijn en tussen de sporen. In de binnenstad kun je de Koppelpoort en de gracht van dichtbij bekijken. Met de zon of maan wissel je tussen dag en nacht. Overdag is de verte lichtblauw en ’s nachts contrasteert een diepblauwe lucht met warme ramen en verlichte wijzerplaten. De snelheidsknop werkt in de simulatie. De pauzeknop stopt de animatie, de bronnen kunnen ondertussen nieuwe metingen ophalen.

## Gebouwen verkennen

Kies **Verkennen** rechtsboven (op een telefoon het kaartspeldje) en typ bijvoorbeeld `Joriskerk`, `Flint` of `Marienhof`. Je kunt de camera na de sprong zelf bewegen. Onder **Wonen en werken** staan voorbeelden van grachtenhuizen, rijwoningen en kantoren.

De inventaris telt 44 bijzondere locaties in en rond de binnenstad van Amersfoort. De Sint-Joriskerk aan de Hof, Flint, de Kamperbinnenpoort en waterpoort Monnikendam hebben een eigen uitwerking. Bij de kloosters vind je de Mariënhof, het Zusterhuis en De Observant. De overige 37 locaties zijn kerken, kapellen, voormalige gebedshuizen en verwante gebouwen. Voor deze groep gebruikt de kaart gedeelde bouwvormen, passend bij de plek en de afmetingen. Er kunnen kerken of kloosters ontbreken, vooral buiten de kaartuitsnede of als ze een andere bestemming kregen.

Onder **Stad en sport** staan plekken als het Eemhuis, de Prodentfabriek, de Langestraat, de Eemhaven en de sportvelden. Amersfoort bevat 588 grotere panden met een vereenvoudigde buitencontour uit OpenStreetMap. Voorbeelden van herbruikbare delen zijn geveldelen per wand, stalen kolommen, luifels, dakranden en entreepartijen. Onder meer het [Eemhuis](https://www.architectuur.org/bouwwerk/665/Het_Eemhuis.html) heeft aanvullende volumes. De binnenplaatsen, daken en ramen blijven een interpretatie. Op grotere afstand nemen lichtere modellen met getekende ramen het over.

De 24.038 tuinindelingen volgen uit de geschatte beschikbare ruimte rond woningen. Ze geven geen exacte perceelgrenzen aan. De 166 herkenbare sportvelden hebben lijnen, doelen of netten per sport. Dwarsliggers lopen nu ook buiten de stationszone door. Opstelsporen en wisselverbindingen zijn opgenomen. Alle rijdende modellen hebben een vereenvoudigde schaduw die elk beeld wordt verplaatst.

## Actuele treinen en de RS34

Open de schuifregelaars rechtsboven. Vul je eigen sleutel uit het [NS API-portaal](https://apiportal.ns.nl/) in en kies **Verbinden**. Gebruik een abonnement met toegang tot de voertuigposities en de aankomst- en vertrekborden. Je kunt ook **NS-sleutel uit lokaal bestand** kiezen. Gebruik een klein tekstbestand met de regel `NS_API_KEY=...` of met de sectie `[NS]` en daaronder `API key: ...`. De kaart leest het bestand lokaal en gebruikt alleen de NS-waarde. Deze eenmalige verbinding geldt voor het huidige tabblad.

**Automatisch verbinden met NS** werkt vanaf extensieversie 1.0. Herlaad bij een upgrade de uitgepakte extensie en vernieuw de kaart. Kies in **Databronnen → NS-sleutel beheren in extensie** het lokale bestand of voer alleen de NS-sleutel in. De extensie controleert de sleutel bij NS en bewaart deze in `chrome.storage.local` met toegang voor vertrouwde extensiepagina’s. Deze opslag is lokaal, zonder extra versleuteling. Gebruik alleen een vertrouwd profiel. De extensie vraagt de gegevens bij vijf vaste NS-eindpunten op. De kaart krijgt geen opgeslagen sleutel terug. **Verbinding stoppen** pauzeert de verbinding voor dit bezoek. **Sleutel wissen** in het extensiescherm verwijdert de waarde blijvend.

- De app haalt elke 20 seconden landelijke treinposities op en zoekt passend spoor aan de hand van de locatie en rijrichting. Aansluitende spoorstukken worden aan elkaar gekoppeld. In Amersfoort gebruikt de app 120 spoorpaden over wissels uit OpenStreetMap. Voor Amersfoort Centraal wordt het actuele spoor van het ritnummer gebruikt, met het geplande spoor als terugval. De zones 4a, 4b, 5a en 5b hebben ieder een eigen stopplaats. De exacte plek langs het perron, rijweg tussen wissels en ontbrekende toewijzingen blijven schattingen. De paden kun je opnieuw afleiden met `python tools/sporen.py utrecht.osm.pbf` (osmium, shapely, networkx).
- Om de twee minuten leest de app de vertrek- en aankomstborden van Amersfoort Centraal en Hoevelaken in beide richtingen. Voor RS34 koppelt hij ritnummer, vervoerder, lijn en tijd. De tijden hebben voorrang in de volgorde verwacht, gepland. De positie volgt het spoor met een schatting voor optrekken en afremmen. Bij een overeenkomende treinpositie krijgt die voorrang.
- Het overzicht in **Databronnen** toont de lopende of eerstvolgende gekoppelde RS34. Bij ontbrekende, tegenstrijdige of vervallen ritgegevens vervalt de schatting. Zowel ritten naar Ede-Wageningen via Barneveld als korte ritten naar Barneveld Zuid kunnen verschijnen. De aanvullende RS34-schatting bestrijkt alleen Amersfoort Centraal ↔ Hoevelaken. Elders geeft de kaart de gemelde posities weer als die beschikbaar zijn. De 388 regionale contouren voor perrons en overkappingen zijn visueel. De app vraagt buiten Amersfoort Centraal en Hoevelaken geen actuele spoornummers per station op.

## Bus en wegverkeer

Voor een losse momentopname kun je [OVapi voertuigposities](https://gtfs.ovapi.nl/nl/vehiclePositions.pb) of [NDW snelheden en intensiteiten](https://opendata.ndw.nu/snelheden_en_intensiteiten_meetgegevens.xml.gz) downloaden en in **Databronnen** het bijbehorende bestand openen. De verwerking gebeurt in de browser.

**Automatisch verversen in Chrome of Edge op de computer**

1. Open `chrome://extensions` of `edge://extensions` en zet **Ontwikkelaarsmodus** aan.
2. Kies **Uitgepakte extensie laden** en selecteer de map `browser-extensie` uit deze download.
3. Open de details van de extensie en sta toegang tot bestands-URL’s toe. Open **Nederland3D.html** opnieuw onder die naam.
4. Klik op de schuifregelaars en kies **Automatisch bijwerken**.

Zet desgewenst **Bij openen automatisch verbinden met OVapi en NDW** aan. In de lokale browseropslag komt alleen de voorkeur voor die verbinding. De voorkeur kan per bestandspad of browser verschillen. Met **Automatisch bijwerken stoppen** zet je ook de voorkeur uit.

Beide bronnen zijn openbaar en werken zonder sleutel. Naast de NS-verbinding ondersteunt de extensie de vier vaste openbare adressen van OVapi, NDW, Open Waters en OpenSky. De betreffende servers geven een lokaal HTML-bestand geen rechtstreekse leestoegang via CORS. De app vraagt OVapi en NDW iedere minuut op.

Controleer de tijdstempels en aantallen in **Databronnen**. Voor elke richting toont het paneel het meetpunt met de laagste snelheid waar verkeer is gemeten, de locatie in kilometers en de intensiteit in voertuigen per uur. De snelheid per meetpunt is het gemiddelde van de geldige rijstrooksnelheden gewogen naar verkeersintensiteit. De kaart schat de dichtheid aan de hand van de intensiteit en de snelheid.

De stad simuleert circa viermaal zoveel auto’s, fietsers en voetgangers als in het prototype. De wegprofielen bij Stadsring, Ringweg-Koppel, Rondweg-Oost en Hanzeboulevard voeren de voertuigen onder het spoor door. De hoogteverschillen zijn gestileerd.

De bussen volgen recente OV-posities in het kaartgebied. De ritcode bepaalt de lijnvorm. Als die code ontbreekt, zoekt de app op lijn, richting en afstand, met de dichtstbijzijnde weg als terugval. De snelheid en richting tussen metingen worden geschat met begrensde versnelling, afremming en voorspelling. De animatie kan daardoor achterlopen. Bij omleidingen of ontbrekende gegevens kan de bus een verkeerde weg volgen. Een geopend OV-bestand is een momentopname. Op de A28 verbeelden autootjes de gemeten snelheid en intensiteit bij het dichtstbijzijnde meetpunt per richting. De individuele auto's, rijstroken, verkeersdichtheid en brughoogtes zijn illustratief. Bij bronuitval toont het paneel de laatste meting. Na twee minuten voor OV en zes minuten voor NDW schakelt de betreffende laag bij de volgende mislukte update terug op simulatie. Tram en metro hebben nog geen eigen modellen of ritten.

## Op straat, op het water en in de lucht

De instellingen bevatten schakelaars voor fietsers en wandelaars, schepen, extra sloepen en vliegtuigen. Auto’s in de stad volgen de autolaag. Winkelstraten zijn drukker dan voetpaden en krijgen geen gesimuleerde auto's. Fietsers gebruiken fietspaden. Een controle op afstand en rijrichting geeft een bus voorrang. De verkeersdeelnemers zijn illustratief en volgen wegdelen, zonder volledige verkeersregeling of garantie tegen overlap. Bij het einde van een traject of in een conflict kan een model tijdelijk verdwijnen.

Zet **Actuele schepen via Open Waters** of **Actuele vluchten via OpenSky** aan in **Databronnen**. Deze twee keuzes gelden per sessie. Gebruik **Volg bus**, **Volg boot** en **Volg vlucht** om een zichtbaar voertuig te volgen. Zonder deze internetbronnen bevat de kaart een vliegtuig in simulatie, sloepen en schepen op ligplaatsen.

- [Open Waters AIS](https://openwaters.io/ais/) levert via de [vessel-API](https://openwaters.io/api/ais/) elke minuut een regionale momentopname van schepen die in het afgelopen kwartier zijn gezien. De kaart toont de door Open Waters meegestuurde bronvermeldingen in het paneel. Afgemeerde schepen kunnen naar een nabijgelegen ligplaats worden verplaatst. De casco’s zijn generiek. Een sloep of een schip op een vaste ligplaats zonder meetgegevens blijft een decoratief model.
- [The OpenSky Network](https://opensky-network.org/) levert bij ingeschakelde vluchtgegevens elke 30 seconden posities voor de omgeving. Het [anonieme quotum](https://openskynetwork.github.io/opensky-api/rest.html) is beperkt. De app rekent tussen berichten kort door op basis van koers en grondsnelheid. Het getal in de instellingen betreft de ruimere regio. Alleen een toestel boven het kaartvlak is te volgen. De getoonde hoogtemaat is die van de meting, de verticale afstand van het 3D-model is verkleind.
- Beide bronnen gebruiken de extensie zonder persoonlijke sleutel en verversen alleen als de pagina zichtbaar is. Bij uitval staat er **simulatie** bij de betreffende bron. Controleer voor ander dan persoonlijk gebruik de gebruiksvoorwaarden van de gegevensleveranciers.

## Data en ontwikkeling

De afgeleide [kaartdatabase](data/amersfoort.json) en [gebouweninventaris](data/amersfoort-gebouwen.json) zijn beschikbaar onder de [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Kaartgegevens © [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright), uit het [Geofabrik-extract Utrecht](https://download.geofabrik.de/europe/netherlands/utrecht/) van 16 december 2026. De kaart gebruikt lokale meters ten opzichte van 52,154° N en 5,387° O. Voor 35.319 van de 36.287 gebouwvormen zijn de dakhoogte en de indeling in platte en schuine daken afgeleid uit de [3D Basisvoorziening van het Kadaster](https://data.overheid.nl/dataset/80592-3d-basisvoorziening) onder [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.nl). De bron is Hoogtestatistieken gebouwen 2025 via PDOK. De koppeling is gemaakt met de kortste afstand tot de BAG-vorm en een controle op het oppervlak. Van schuine daken is de nokhoogte benaderd. De overige hoogtes zijn schattingen. De laatste twee waarden per record in `blocks` zijn hoogte in meters en, indien bepaald, daktype (0 vlak, 1 hellend, 2 hellend voor oudere panden).

De kaart is een gestileerde miniatuur. Gebouwen volgen vereenvoudigde contouren met herbruikbare gevels. Het stationsgebouw, de Onze Lieve Vrouwetoren en de Koppelpoort zijn afzonderlijk gemodelleerd. Sporen, perrons, bruggen, groen en de kleurstelling van het materieel zijn benaderingen. Het voertuigtype staat niet voor de daadwerkelijke materieelinzet op een rit.

De afgeleide regionale [kaartdelen](data/regio.bin), [perrons](data/perrons.json) en het [landelijke netwerk](data/netwerk.json) zijn eveneens beschikbaar onder de ODbL 1.0. Kaartgegevens © [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright), uit [Geofabrik Nederland](https://download.geofabrik.de/europe/netherlands.html) van 16 december 2026. De kustlijn en het IJsselmeer zijn afgeleid van [Natural Earth](https://www.naturalearthdata.com/).

## Modellen en referenties

De regio voegt [25 herkenningspunten in 19 plaatsen](src/attractions.js) toe. Kerken, paleizen en stations gebruiken gedeelde bouwdelen, aangevuld met herkenbare vormen zoals de lantaarn van de [Domtoren](https://erfgoed.utrecht.nl/verhalen/domtoren) en het golvende dak van [Utrecht Centraal](https://mijnstation.nl/nl/utrecht/over-dit-station/architectuur/). Andere referenties zijn [Raadhuis Hilversum](https://www.dudokarchitectuurcentrum.nl/architectuur/over-dudok/raadhuis-hilversum/), [Paleis Het Loo](https://mijngelderland.nl/inhoud/routes/geheugen-van-apeldoorn/paleis-het-loo), [de Eusebiuskerk](https://eusebius.nl/evenement/experience-slag-om-arnhem/), [Theater Agora](https://www.architectuur.org/bouwwerk/490/Theater_Agora.html) en [Kunstlinie in Almere](https://www.dearchitect.nl/127715/schouwburg-en-kunstencentrum-in-almere-door-sanaa).

De 44 modellen in [Nederland3D.blend](models/Nederland3D.blend) zijn bewerkbaar in Blender 5.3. De overige onderdelen van het station, de Koppelpoort en de viaducten staan in [landmarks.js](src/landmarks.js) en [world.js](src/world.js). Voor de compositie zijn onder andere de [PDOK-luchtfoto's](https://www.pdok.nl/introductie/-/article/luchtfoto-pdok), het [Stationsplein vanuit de lucht](https://www.aerophotostock.com/media/019127b4-07f0-7a1f-8d00-2865f307a820-amersfoort-station-amersfoort-centraal-luchtfoto-met-het-stati), de [Koppelpoort en Volmolen](https://www.dekatoendrukkerij.nl/volmolen), [U-OV-bussen](https://werkenbijkeolis.nl/bussen-u-ov) en de [Valleilijn](https://www.keolis.com/newsroom/communiques-de-presse/keolis-remporte-un-contrat-ferroviaire-aux-pays-bas/) bekeken. De externe foto's zijn alleen als referentie gebruikt.

Aanvullende referenties voor de binnenstad zijn de [Sint-Joriskerk](https://gildeamersfoort.nl/op-afspraak/monumenten/joriskerk/), [Theater De Flint](https://www.architectuur.org/bouwwerk/946/Theater_De_Flint.html), de [Kamperbinnenpoort](https://www.vvvamersfoort.nl/nl/locaties/1590/kamperbinnenpoort), [Monnikendam](https://www.tijdvooramersfoort.nl/nl/locaties/334923794/de-monnikendam), de [beschrijving van de binnenstad door de gemeente](https://www.amersfoort.nl/ro-online/NL.IMRO.0307.BP00071-0201/t_NL.IMRO.0307.BP00071-0201.html), het [Zusterhuis](https://zusterhuisamersfoort.nl/) en [De Observant](https://observant.nl/vergaderruimte-amersfoort/kapelzaal/).

### Hergebruik voor andere steden

- [atelier.py](models/atelier.py) en [architectuur.py](models/architectuur.py) maken onder meer zeven woningvarianten, entrees, poorten, een klokkentoren, een kerkschip en een kloostervleugel. [architecture.js](src/architecture.js) combineert de onderdelen in lokale meters.
- [world.js](src/world.js) kiest woningen en kantoren aan de hand van maat, dak en ligging. [facades.js](src/facades.js) tekent onder meer baksteenvoegen, glas en kozijnen. Voor slechts 12 gebouwvormen is een bruikbare materiaalvermelding gekoppeld. De meeste gevelmaterialen en kleuren zijn dus schattingen.
- De inventaris bevat de naam van de stad, het centrumgebied `historicCentre` (x, z, straal), voorbeelden met camerastandpunten en een lijst `places`. Een plek heeft een naam, bouwtype, middelpunt (x naar het oosten, z naar het zuiden), lengte en breedte in meters en draaihoek in radialen. Met `featured` komt een plek bovenaan. Een optionele `camera` bevat x, z, afstand, draaihoek en elevatie.
- De indices in `replace` en `surfaces` verwijzen naar de lijst `blocks` van dezelfde kaartversie. Werk deze verwijzingen bij als de kaartgegevens veranderen. Voor een volgende stad zijn ook nieuwe kaartgegevens, routes, camerastandpunten en een eigen bronselectie nodig.

[straat.py](models/straat.py) bevat de modellen voor wandelaars, fietsen, schepen en de luchtvaart. De benen bewegen tijdens het lopen en trappen. [district.js](src/district.js) bouwt de grote panden, winkels, tuinen en sportvelden. [streetlife.js](src/streetlife.js) koppelt de modellen aan de kaart en [buses.js](src/buses.js) verzorgt de beweging op buslijnen.

### Kaartlagen opnieuw opbouwen

De afgeleide [buslijnen](data/buslijnen.json) komen uit [OVapi GTFS Nederland](https://gtfs.ovapi.nl/nl/gtfs-nl.zip), versie 9778 vanaf 16 december 2026. De lijnvormen vallen onder [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), de gebruikte rit- en routevelden onder CC0 volgens het bestand met licenties van de uitgever. De bundel bevat 135 lokale lijnvarianten en 5.313 ritcodes. Voor de [regio](data/buslijnen-regio.json) zijn 3.479 lijnvarianten en 176.577 ritcodes uit dezelfde bron opgenomen. Deze koppelingen kunnen bij de volgende dienstregeling wijzigen.

Voor het bijwerken van deze lagen zijn Python 3, Shapely 2 en osmium nodig. Pak het GTFS-archief eerst uit. Gebruik voor de overige lagen de bij de basiskaart passende versie van het Utrechtse extract. Het tweede script verrijkt de bestaande kaart en verwijdert onder meer eerder gegenereerde bomen op sportvelden en sporen.

```sh
python tools/buslijnen.py /pad/naar/uitgepakte-gtfs
python tools/stadskaart.py /pad/naar/utrecht.osm.pbf
npm run build
npm test
```

Voor het opnieuw maken van de regio heb je daarnaast het volledige Nederlandse OSM-extract en een ruime tijdelijke map buiten de repository nodig. Bewaar [countries.geojson](https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson) en [de meren van Natural Earth](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_lakes.geojson) als `countries.geojson` en `ne_lakes.geojson` in die map. Voer de opdrachten vanuit de projectmap uit. De reeds meegeleverde data volstaan voor een gewone build.

```sh
python tools/regio.py /pad/naar/netherlands-latest.osm.pbf /pad/naar/tijdelijk
python tools/tiles.py /pad/naar/tijdelijk lines houses join
python tools/perrons.py /pad/naar/netherlands-latest.osm.pbf
python tools/buslijnen.py /pad/naar/uitgepakte-gtfs --regio
npm run build
npm test
```

### Wijzigingen controleren

Na wijzigingen in Blender kun je het bestand opnieuw exporteren. Bewerk de mesh in Edit Mode, houd de objectnamen en oorsprong intact en gebruik de weergavekleur van het materiaal. Het script gebruikt lokale meshcoördinaten en geen niet-toegepaste modifiers of objecttransformaties. Voer vanuit de projectmap de volgende opdrachten uit met Blender op het zoekpad.

```sh
blender --background models/Nederland3D.blend --python-exit-code 1 --python models/export.py
npm run build
```

[atelier.py](models/atelier.py) genereert de oorspronkelijke modellen vanuit Blender Python. Het uitvoeren daarvan **overschrijft** het bewerkte Blender-bestand en de geëxporteerde geometrie. Bewaar eigen wijzigingen eerst apart.

Ontwikkelen kan met Node.js 22 of nieuwer. Voer `npm ci` uit en daarna `npm run build` om het zelfstandige HTML-bestand opnieuw te maken. Voer vervolgens `npm test` uit om de koppeling met de kaart, de geometrie, gebundelde data en verkeersverwerking te controleren. De bundel bevat de licenties van Three.js, fflate en Nunito. Wijzigingen in de extensie vereisen opnieuw laden via het extensiemenu.
