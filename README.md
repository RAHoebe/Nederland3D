# Nederland3D

Een interactieve miniatuur van Amersfoort Centraal, de binnenstad, de A28 en station Hoevelaken. Klik op een voertuig om mee te reizen. Het paarse label RS34 volgt de Valleilijn.

## Starten

Download via **Code → Download ZIP**, pak de map uit en dubbelklik op **Nederland3D.html**. Gebruik een recente browser met WebGL 2 en hardwareversnelling. Het HTML-bestand bevat de kaart, modellen, Three.js en het lettertype. De simulatie werkt offline. Een server, NAS, Blender en Node.js zijn voor gebruik overbodig.

Sleep om te verplaatsen, draai en kantel met de rechtermuisknop en zoom met het wiel. Op een aanraakscherm kun je knijpen, draaien en met twee vingers verticaal slepen. Onderin kies je een plek. Met de zon wissel je tussen dag en avond. De snelheidsknop werkt in de simulatie. De pauzeknop stopt de animatie, de bronnen kunnen ondertussen nieuwe metingen ophalen.

## Actuele treinen en de RS34

Open de schuifregelaars rechtsboven. Vul je eigen sleutel uit het [NS API-portaal](https://apiportal.ns.nl/) in en kies **Verbinden**. Gebruik een abonnement met toegang tot de voertuigposities en de aankomst- en vertrekborden. Elke gebruiker voert de sleutel per sessie in. De app stuurt hem als requestheader naar NS en bewaart hem alleen in het werkgeheugen van het tabblad.

- De app haalt elke 20 seconden treinposities op en projecteert ze op een van de vier gemodelleerde routes. De positie tussen updates en de keuze van het spoor zijn benaderingen.
- Om de twee minuten leest de app de vertrek- en aankomstborden van Amersfoort Centraal en Hoevelaken in beide richtingen. Voor RS34 koppelt hij ritnummer, vervoerder, lijn en tijd. De tijden hebben voorrang in de volgorde verwacht, gepland. De positie volgt het spoor met een schatting voor optrekken en afremmen. Bij een overeenkomende treinpositie krijgt die voorrang.
- Het overzicht in **Databronnen** toont de lopende of eerstvolgende gekoppelde RS34. Bij ontbrekende, tegenstrijdige of vervallen ritgegevens vervalt de schatting. Zowel ritten naar Ede-Wageningen via Barneveld als korte ritten naar Barneveld Zuid kunnen verschijnen. De kaart eindigt net voorbij Hoevelaken.

## Bus en wegverkeer

Voor een losse momentopname kun je [OVapi voertuigposities](https://gtfs.ovapi.nl/nl/vehiclePositions.pb) of [NDW snelheden en intensiteiten](https://opendata.ndw.nu/snelheden_en_intensiteiten_meetgegevens.xml.gz) downloaden en in **Databronnen** het bijbehorende bestand openen. De verwerking gebeurt in de browser.

**Automatisch verversen in Chrome of Edge op de computer**

1. Open `chrome://extensions` of `edge://extensions` en zet **Ontwikkelaarsmodus** aan.
2. Kies **Uitgepakte extensie laden** en selecteer de map `browser-extensie` uit deze download.
3. Open de details van de extensie en sta toegang tot bestands-URL’s toe. Open **Nederland3D.html** opnieuw onder die naam.
4. Klik op de schuifregelaars en kies **Automatisch bijwerken**.

De JavaScript-extensie haalt uitsluitend de twee openbare bestanden op. De betreffende servers geven een lokaal HTML-bestand geen rechtstreekse leestoegang via CORS. OVapi wordt elke 30 seconden bijgewerkt en NDW iedere minuut. De NS-sleutel loopt buiten de extensie om.

De bussen volgen recente OV-posities in het kaartgebied, met een benadering tussen metingen. Op de A28 verbeelden autootjes de gemeten snelheid en intensiteit bij het dichtstbijzijnde meetpunt per richting. De individuele auto's, rijstroken, verkeersdichtheid en brughoogtes zijn illustratief. Bij bronuitval toont het paneel de laatste meting. Na twee minuten voor OV en zes minuten voor NDW schakelt de betreffende laag bij de volgende mislukte update terug op simulatie. Tram en metro vallen buiten het kaartgebied.

## Data en ontwikkeling

De afgeleide kaartdatabase [data/amersfoort.json](data/amersfoort.json) is beschikbaar onder de [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Kaartgegevens © [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright), uit het [Geofabrik-extract Utrecht](https://download.geofabrik.de/europe/netherlands/utrecht/) van 16 december 2026. De kaart gebruikt lokale meters ten opzichte van 52,154° N en 5,387° O. Gebouwen zijn vereenvoudigde volumes. Beplanting en details van stations en monumenten zijn stileringen.

Ontwikkelen kan met Node.js 22 of nieuwer. Voer `npm ci` uit en daarna `npm run build` om het zelfstandige HTML-bestand opnieuw te maken. De bundel bevat de licenties van Three.js, fflate en Nunito. Wijzigingen in de extensie vereisen opnieuw laden via het extensiemenu.