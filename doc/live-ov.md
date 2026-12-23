# Live OV in Nederland3D

Open de lokale kaart met extensie 1.6.5 of hoger en schakel de gewenste bronnen in onder **Instellingen → Livebronnen**. Klik op een voertuig of ritlabel om mee te reizen. In het informatiepaneel staat de bron. In het landelijke overzicht blijven treinpunten zichtbaar als de tekstlabels uitstaan. Bij grote drukte toont de kaart een selectie van de namen.

## Hoe de kaart een rit volgt

De kaart houdt de gekozen rit vast aan de hand van de ritcode of het treinnummer. Na een nieuwe melding zoekt de kaart eerst de vorige getekende positie op het actuele traject. Daarna werkt ze de afstand langs het traject bij. Dit voorkomt dat de camera bij een nieuw lijnstuk meteen naar het begin ervan springt. De getoonde positie kan hierdoor achterlopen. Ook bij herhaalde meldingen stopt de voorspelling na korte tijd.

- **Trein**. Een gemelde NS-positie krijgt voorrang. De kaart rekent maximaal 20 seconden vooruit. Ontbreekt het nummer in de volgende meting, dan blijft de laatste positie maximaal 60 seconden beschikbaar. Een stationsbord kan een ontbrekende trein bij het perron plaatsen.
- **Regionale trein**. Sommige vervoerders leveren ook voertuigposities aan OVapi. De kaart controleert het ritnummer en de tijd, een afstand van maximaal 55 meter tot de lijn en maximaal 5 kilometer tot de verwachte plek langs de route. De meting mag hoogstens 90 seconden oud zijn.
- **≈ bij een trein**. Voor een rit zonder bruikbare meting kan de kaart de positie schatten uit de aankomst- en vertrektijden van OVapi en de landelijke lijnvorm. Deze schatting vereist twee passende stations, de juiste dienstdag en een bericht jonger dan drie minuten. Een nieuwere GPS-meting kan de schatting corrigeren. Dezelfde rit verschijnt maar één keer.
- **Bus, tram en metro**. De kaart zoekt een bijpassende GTFS-rit of lijnvariant. Ze voorspelt de beweging maximaal tot de volgende bekende halte. Bij een ontbrekend voertuig of een onbruikbare meting bewaart ze de rit nog maximaal 75 seconden.
- **Onderbreking**. Valt de gevolgde rit daarna weg, dan wacht de camera nog maximaal twee minuten op de laatst getoonde plek. Je kunt zelf eerder stoppen of een andere rit kiezen. Bij een ritnummerwisseling moet je de nieuwe rit selecteren.

Voor alle plaatsen gelden dezelfde regels. Bij inzoomen vraagt de kaart het dichtstbijzijnde stationsbord op als er toegang tot NS is. De beschikbare perrongegevens, vervoerders en lijnvormen verschillen per locatie. De simulatie gebruikt een representatieve middag uit de meegeleverde dienstregeling en een selectie van bus-, tram- en metrolijnen.

## Treinsamenstelling

Met toegang tot de NS-materieeldienst controleert de kaart het type en aantal bakken per treinstel. Bij gekoppelde stellen zie je ook de tussenliggende cabines. De gemelde lengte in meters krijgt voorrang. Anders gebruikt de kaart de nominale lengte van de serie en het aantal bakken. Bij onbekende afmetingen staat er **ca.** Bij ontbrekende of tegenstrijdige aantallen staat er **Samenstelling geschat**. De modellen zijn gestileerd. Kleur, ramen en deuren kunnen verschillen van het werkelijke voertuig.

De maattabel gebruikt de NS-materieelbladen voor [VIRM](https://www.ns.nl/binaries/_ht_1502695324931/content/assets/ns-en/about-ns/2017/virm.pdf), [DDZ](https://www.ns.nl/binaries/_ht_1502695331160/content/assets/ns-en/about-ns/2017/ddz.pdf), [ICM](https://www.ns.nl/binaries/_ht_1533730717772/content/assets/ns-nl/overig/posters/poster-intercity-icmm.pdf), [SLT](https://www.ns.nl/binaries/_ht_1502695322484/content/assets/ns-en/about-ns/2017/slt.pdf), [SNG](https://www.ns.nl/binaries/_ht_1502695323503/content/assets/ns-en/about-ns/2017/sprinter-sng.pdf) en [FLIRT](https://www.ns.nl/binaries/_ht_1502695330220/content/assets/ns-en/about-ns/2017/flirt.pdf), en de [ICNG-gegevens van Treinenweb](https://www.treinenweb.nl/materieel/ICNG/ns-intercity-nieuwe-generatie-icng.html).

## Controle van de dekking

Twee momentopnamen uit de [landelijke OVapi-feeds](https://gtfs.ovapi.nl/nl/) van 22 december 2026 zijn lokaal verwerkt met de kaartcode. De tijden hieronder zijn Nederlandse tijd.

| Bestand | Tijd | Resultaat vóór de zichtselectie op de kaart |
| --- | --- | --- |
| `trainUpdates.pb` | 14.09.35 | 395 ritmeldingen rond hun actieve tijd. Voor 349 unieke ritten kon de kaart een positie langs een passende lijn berekenen. |
| `vehiclePositions.pb` | 14.11.35 | 3.309 voertuigmeldingen. Na controle van positie, code en ouderdom bleven er 3.217 over. Daarvan koppelde de kaart er 3.123 aan een route, verdeeld over 2.788 bussen, 308 trams en 27 metro’s. |

De 46 overige treinmeldingen zijn apart nagelopen. Bij 34 lag het meetmoment vóór het eerste of na het laatste gekoppelde station van de rit. Voor acht andere waren er minder dan twee herkenbare Nederlandse stations. De vier resterende ritnummers ontbraken in de lokale dienstregeling. Alleen de laatste cijfers van zo’n nummer gebruiken kan een andere trein opleveren.

Bij het vergelijken van de twee bestanden pasten 21 regionale voertuigposities bij een treinrit. Deze kunnen overlappen met NS. De twee bestanden zijn op verschillende momenten gemaakt. De aantallen geven dus geen totaal van alle rijdende voertuigen. Onder meer bij grensritten kan het actieve deel van het traject buiten de gekoppelde stations vallen. Ook een afwijkend ritnummer, een omleiding, een verlopen dienstregeling of een aanvraaglimiet kan een rit onzichtbaar maken.

De verwerking volgt de [OVapi-velden voor ritten en haltes](https://gtfs.ovapi.nl/nl/gtfs-realtime-OVapi.proto). De [GTFS-RT-aanbevelingen](https://gtfs.org/documentation/realtime/realtime-best-practices/) beschrijven vaste identifiers en de ouderdom van metingen. De wachttijden van de camera zijn keuzes van Nederland3D.

De regressietests in `tests/live-ov.mjs` controleren onder meer ongeldige posities, terugkeer na uitval, gekoppelde stellen en tegenliggers. In Chrome is de openbare meetreeks opnieuw afgespeeld. De controle van NS-uitval en een gekoppelde VIRM van tien bakken gebruikte nagebootste NS-antwoorden. Deze proef meet de verwerking in de kaart. Ze geeft geen garantie over de actuele beschikbaarheid van een vervoerder.
