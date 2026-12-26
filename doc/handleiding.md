# Nederland3D · Handleiding

## Bestanden openen

Pak de zip voor een snelle start volledig uit. Open `Nederland3D.html` naast `live-kaart/` of `Nederland3D-sim.html` naast `sim-kaart/`. Beide werken lokaal zonder server. Na een clone kun je `Nederland3D.html` meteen openen. Om de vier versies opnieuw te bouwen gebruik je `npm ci` en `npm run build`.

De twee bestanden met `-offline.html` bevatten alle kaartgegevens. Alleen de versies zonder `-sim` kunnen met de extensie verbinding maken. Livegegevens ophalen vereist internet.

Wil je ook de kaart aanpassen? Open de [overdracht voor een nieuwe computer](verder-werken.md) en de [bouwinstructies](build.md). Gebruik daarvoor de volledige projectmap, inclusief `src/` en `package.json`.

## Tijdreis

Open de kalender naast **Verkennen**. Onder **Tijdreis** kies je elk jaar vanaf **1832** tot **Nu** (2026). Sleep de schuif voor een grote sprong. Gebruik de min- en plusknop of de pijltjestoetsen op de schuif voor één jaar verschil. Klik op het jaar boven de schuif om direct een jaartal te kiezen. De vier knoppen op de tijdlijn springen naar 1832, 1900, 1950 of Nu. De camera blijft op dezelfde plek. Met de knop naast de plaatsnaam ga je direct terug naar nu. De eerste keer dat je een ouder jaar kiest, laden de snelle versies de drie tijdlagen.

Bekijk [Amersfoort in 1832](https://rahoebe.github.io/Nederland3D/#view=52.1538592,5.3867155,1896.844,-23.7,39.899,3,42&light=day&season=summer&year=1832) of de andere [voorbeelden op de kaart](tijdreis.md#voorbeelden-op-de-kaart). De oudste jaren zijn schattingen op basis van bouwjaren, historische kaarten en het ontstaan van buurten. De gegevens zijn niet voor alle straten en panden even nauwkeurig.

Open de [Afsluitdijk in 1931](https://rahoebe.github.io/Nederland3D/#view=53.0152,5.197,1180,-38,55,3,42&light=day&season=summer&year=1931) in de online simulatie. Ga met twee losse stappen naar 1932 en 1933 om de sluiting en de eerste weg te vergelijken. In [Rotterdam in 1939](https://rahoebe.github.io/Nederland3D/#view=51.92153,4.48545,365,-42,38,3,42&light=day&season=summer&year=1939) kun je wisselen naar 1940, 1946 en 1956. Voor een lokale vergelijking plak je het deel vanaf `#view=` achter de naam van het geopende HTML-bestand.

Probeer het bij Schipluiden. Zet achter de bestandsnaam in de adresbalk `#view=51.960956,4.345995,562,-20,52,3,42&light=day&season=summer&year=1996`. Wissel naar 2016 om de A4 door Midden-Delfland te zien. Je kunt ook een eigen camerastand delen. De link neemt het gekozen kaartjaar mee.

Probeer ook `#view=52.372,5.219,1360,0,50,3,42&light=day&season=summer&year=1966`. Bekijk achtereenvolgens het water bij het huidige Almere Stad in 1966, de polder in 1976 en de bebouwing in 1986 en 2016. De plaatsnaam bovenaan helpt je oriënteren op de huidige kaart.

De kaart gebruikt bouwjaren en bekende openingsjaren. Voor het landschap en veel wegen zijn er alleen gegevens uit bepaalde jaren. Twee opeenvolgende jaren kunnen er dus hetzelfde uitzien. Vooral vóór 1960 zijn de oude huizenrijen en wegen benaderingen. Sommige huidige wegen en bijzondere gebouwen blijven staan. Ook verdwenen panden kunnen ontbreken. De aparte weerkalender regelt daglicht, weer en seizoen.

In een ouder jaar rijdt het OV met gesimuleerde posities op de huidige routes. De kleding, fietsen, auto’s, bussen en treinen zijn gestileerde voorbeelden uit die periode. Voor de oudste jaren zijn de huidige schepen en vliegtuigen weggelaten. Garmin en de livebronnen worden weer beschikbaar zodra je naar **Nu** teruggaat.

Lees de [toelichting op de historische reconstructie en haar beperkingen](tijdreis.md) en de [bronnen, DOI’s en licenties](licenties.md). Voor de oudere landschappen gebruikt Nederland3D HGN 1900 en 1960–1990 en [LGN5](https://doi.org/10.4121/eeeecfeb-dc78-4831-823a-d857ff7bab89) van Wageningen Environmental Research onder [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.nl).

### Statistieken per kaartjaar

Kies een jaar en open **Instellingen → Statistieken**. Bovenaan staat bijvoorbeeld **Nederland in 1903**. Je ziet hoeveel huidige panden al bestonden volgens hun bouwjaar, hoeveel stations geregistreerd waren en hoeveel kilometer spoor in gebruik was volgens de bron. Gesloopte gebouwen ontbreken in de pandtelling.

Zoek op *tram* of kies **Land en water**. Vanaf 1900 kun je ook zoeken op *bos* of **Grondgebruik** kiezen. Bij oppervlaktes en waterwegen staat het gebruikte meetjaar. Zo staat bij bos in 1903 het peiljaar 1900. Voor een onderwerp zonder historische cijfers, zoals lantaarnpalen, keer je terug naar **Nu**. Zie [telwijze en dekking](kastelen-en-kaartcijfers.md#historische-statistieken).

## Beeld en beweging

Bekijk de [voorbeelden met vaste camerastanden](beeld-en-beweging.md). Bij dichtbij inzoomen verschijnen gezichten, kledingdetails en schaduwen onder de voeten. Velgen, pedalen en spaken bewegen met het voertuig. Op grotere afstand schakelt de kaart over op eenvoudiger modellen. Daken en muren tonen extra structuur, terwijl de wegtextuur de rijrichting volgt.

Op het korfbalveld blijft de bal bij het vangen tussen de handen. De ontvanger draait op de plaats voordat de bal vertrekt. Voor spel zonder vaste datum kies je overdag een vrij seizoen met **Fietsers en wandelaars** ingeschakeld. Voor boeggolven kies je **Scheepvaart** en **Pleziervaart** en zoom je in op een varende boot.

Via **Instellingen → Statistieken** zoek je in alle rubrieken, ook offline. Zie [kastelen, visvijvers en kaartcijfers](kastelen-en-kaartcijfers.md) voor de telwijze.

## WebGL en actuele wegmeldingen

Kies **Instellingen → Beeld en licht → WebGL en scherpte**. Standaard vraagt de kaart anti-aliasing aan. De browser bepaalt hoeveel samples beschikbaar zijn. De statusregel toont de werkelijke resolutie en de actieve randverzachting. Bevestig een wijziging van anti-aliasing met **Kaart herladen en toepassen**. De kaart bewaart het huidige uitzicht. De renderschaal en de schaduwen veranderen direct. Begin bij 100% en automatische schaduwen. Probeer 75% of 1024 px bij haperingen, of 125% voor scherpere details. Bij grote schermen begrenst de kaart de resolutie.

Voor **Instellingen → Livebronnen → Wegwerk en incidenten** heb je versie 1.6.4 of hoger van de Nederland3D-extensie nodig. Herlaad een bestaande uitgepakte extensie op `chrome://extensions` en vernieuw het lokale kaartvenster. Met de afzonderlijke keuze voor wegmeldingen kun je ook alleen deze laag inschakelen.

De extensie vraagt tijdens gebruik ongeveer één keer per minuut het [actuele beeld van NDW](https://opendata.ndw.nu/actueel_beeld.xml.gz) op. Kies de dichtstbijzijnde melding per categorie in de instellingen. De kaart blijft vrij van meldingslabels. De tijd bij de bron is de publicatietijd van de meting. Bij uitval blijft de laatste meting maximaal vier minuten na publicatie geldig. De kaart gebruikt de actuele tijd voor deze meldingen, ook als je de seizoenskalender verzet.

De camera gaat naar het gemelde punt of het begin van het wegvak. Bij voldoende zekerheid over de ligging van de rijbaan toont de kaart van dichtbij een illustratie met bijvoorbeeld verkeerskegels, een afzethek, een bewegende graafmachine of een hulpvoertuig. De afgebeelde voertuigen, personen en keuze van de rijstrook zijn gesimuleerd. Gesimuleerde auto's en motoren zoeken een beschikbare rijstrook of kiezen bij een splitsing een open weg. Op een geblokkeerde aanrijroute zonder uitweg kan een wachtrij ontstaan. De kaart kent de lokale verkeerssituatie bij benadering en geeft geen routeadvies. Live OV volgt de gemelde posities. Gesimuleerde bussen op snelwegen zijn beperkt tot een selectie van langere lijnen met verder uit elkaar liggende haltes. Ze rijden er met het vrachtverkeer mee. De bron omvat niet alle lokale werkzaamheden. Gebruik de kaart niet voor navigatie of veiligheidsbeslissingen.

## Wegwijs

Klik op een bus, tram of metro om de volgende haltes te zien. Klik op een halte voor de geplande vertrektijden. Het informatiepaneel staat rechts onder **Verkennen** en toont ook treinen, veren en aangeklikte kaartobjecten. Met de pijl klap je de informatie dicht terwijl je blijft meereizen. Met het kruis sluit je de selectie. Bij een kort gemist bericht houdt de kaart een bus tot 75 seconden vast. De vermelding **Laatste positie** geeft dat aan. Selecteren en volgen laat de kaart vrij van extra OV-lijnen en haltepunten. De lijnen van je eigen Garmin-activiteiten blijven beschikbaar.

### Weer en kalender

Open het kalenderpictogram naast de seizoensknop. Met **Vandaag** neem je de huidige Nederlandse datum en tijd over. Kies zelf een datum en tijd om de zon, schaduwen, daglengte en drukte te veranderen. De zon volgt een benadering met de huidige Nederlandse zomertijdregels. **Los seizoen** gaat terug naar de vaste seizoenen.

**Een jaar in Nederland** laat op de huidige plek in twee minuten een kalenderjaar voorbijgaan. Pauzeer, sleep de schuif naar een dag en druk op afspelen om verder te gaan. Het slot van het jaar gaat over in de avond en eindigt met vuurwerk. Sluit de balk met het kruis of Escape om de gekozen datum te behouden.

Zoek in **Verkennen** op **Jaar** voor voorbeelden, waaronder het speelkwartier, een lunchwandeling, de trampoline, voetstappen in de sneeuw, zonnebloemen, een bietenwagen, ochtendmist en de kerstmarkt. Kies in de kalender een feestdag en klik daarna op de locatieknop om de Hof in Amersfoort of het bloemencorso bij Keukenhof te bekijken. Zoom in voor de kleinste details en laat **Fietsers en wandelaars** aan voor de deelnemers.

| Seizoen | Bij het inzoomen |
| --- | --- |
| Lente | Bloesemblaadjes, voorjaarsbloemen, tuiniers met grasmaaiers, jonge dieren, eendjes, nestbouw, zaaien en poten |
| Zomer | Picknicks, barbecue, spelende kinderen op campings, ijskarren, zwemmers, suppers, zeilbootjes, festivals, graanoogst en luchtballonnen bij laagstaande zon |
| Herfst | Vallend blad, paddenstoelen, bladblazers, veegwagens, trekvogels, bietenwagens, pompoenen en nevel |
| Winter | Rookpluimen, ademwolkjes, sneeuwpoppen, sneeuwballen, voederhuisjes, sporen, besneeuwde bermen en ijs op kleine wateren |

De kalender gebruikt [schoolvakanties van de Rijksoverheid](https://www.rijksoverheid.nl/service/open-data/open-data-schoolvakanties) voor de schooljaren 2024–2025 t/m 2029–2030. De regio is bij benadering bepaald. Buiten deze periode vervalt de vakantiedrukte. Activiteiten, bloei, feestmarkten en optochten zijn illustratief. De datumkeuze verandert de dienstregeling en live voertuigposities niet.

**Weer** werkt ook zonder internet met helder weer, bewolking, regen, mist, sneeuw, storm en onweer. Bij handmatige sneeuw wordt het landschap geleidelijk wit. Met verminderde beweging op het apparaat blijft de bliksemflits uit. De twee versies zonder `-sim` hebben daarnaast **Actueel weer**. Die keuze vraagt bij [Open-Meteo](https://open-meteo.com/en/docs) het huidige weer op rond het kaartmidden, afgerond op twee decimalen, onafhankelijk van de gekozen kalenderdatum. Bij uitval gebruikt de kaart tijdelijk gesimuleerd weer. Een gedeelde link bewaart het seizoen, een eventueel gekozen datum en tijd en de handmatige weerskeuze. De ontvanger moet actueel weer zelf inschakelen.

### Schooldag, tuinspel en sneeuw

Zoek in **Verkennen** op een schoolnaam, **Kinderopvang**, **Supermarkt** of **Lunchroute**. De voorbeelden onder **Jaar** stellen ook de tijd in. Laat **Fietsers en wandelaars** aan en zoom in. Op schooldagen zie je kinderen buitenspelen en leerlingen in groepjes pauzeren. Rond lunchtijd lopen bij een deel van de middelbare scholen groepjes naar een supermarkt. Na schooltijd, in vakanties en in het weekend zijn er in sommige tuinen balspelletjes, zandbakken en trampolines. Bij slecht weer en in het donker neemt de activiteit af.

De locaties combineren de schooladressen van DUO voor [basisonderwijs](https://duo.nl/open_onderwijsdata/images/02.-alle-schoolvestigingen-basisonderwijs.csv) en [voortgezet onderwijs](https://duo.nl/open_onderwijsdata/images/02.-alle-vestigingen-vo.csv) met voorzieningen en loopverbindingen uit [OpenStreetMap](https://www.openstreetmap.org/copyright). De kaart schat de speelruimte, ingang en looproute. De scènes zijn fictief. Ze laten geen werkelijke kinderen of hun verplaatsingen zien. De dekking van kinderopvang en winkels hangt af van wat in OpenStreetMap is opgenomen.

Bij kleine gebouwen helpen de gebruiksdoelen uit de [BAG van het Kadaster](https://service.pdok.nl/kadaster/bag/atom/bag.xml) en de functies uit OpenStreetMap om woonhuizen, winkels, kiosken en bergingen te onderscheiden. Bij ontbrekende gegevens gebruikt de kaart onder meer de omgeving en de verhouding tot het hoofdgebouw.

In de winter blijven voetpaden en bospaden herkenbaar door de aangedrukte sneeuw. Van dichtbij zie je afwisselend linker- en rechtervoetstappen. Op pleinen kruisen meerdere sporen elkaar. Fietspaden, rijbanen en spoor blijven vrij.

### Spoorwegovergangen

Zoek via **Verkennen** op **Spoorwegovergang** voor de overweg bij Baarn. Van de 9.888 onderzochte overwegpunten in OpenStreetMap konden 4.510 punten met geregistreerde bomen of verlichting aan een weg én spoor worden gekoppeld. Na samenvoeging van sporen op dezelfde weg of hetzelfde pad zijn er 2.619 groepen met slagbomen en 134 met alleen geregistreerde lichtsignalen. Eén overweg kan aparte groepen voor auto's, fietsers en voetgangers hebben.

Bij een naderende trein knipperen de rode lichten waar ze in de bron vermeld staan. De slagbomen dalen, blijven dicht tot de laatste wagon voorbij is en wachten ook op een volgende trein. De aansturing volgt de kaartanimatie. De werkelijke stand van de overwegbomen is niet beschikbaar.

### Stationspassages

Bij [Utrecht Overvecht](https://rahoebe.github.io/Nederland3D/#view=52.1100311,5.1256496,161.99,-70.43,21.199,3,42&light=day&season=summer) zie je twee ingangen van de voetgangerstunnel. De vorm is een vereenvoudiging van het station zoals beschreven door [Spoorbeeld](https://www.spoorbeeld.nl/databank/utrecht-overvecht) en [UITagenda Utrecht](https://www.uitagendautrecht.nl/artikelen/het-gebouw-station-overvecht/). De kaart houdt bij stations rekening met ondergrondse passages uit OpenStreetMap. Op een gewone overweg kunnen wel voetgangers te zien zijn.

### Oversteken en verkeerslichten

Zoek in **Verkennen** op **Verkeerslichten · Stadsring Amersfoort**. Zoom in voor de rood-geel-groene lichten, stopstrepen, oversteeklichten en wachtende voetgangers. Bij een zebra zonder licht geven gesimuleerde bestuurders voorrang aan overstekende voetgangers. Op kruispunten gaan de twee rijrichtingen om de beurt op groen. Daartussen zit ontruimingstijd en er is een afzonderlijke oversteekfase. Ook de gesimuleerde stadsbussen houden rekening met de stopstrepen.

De locaties en wegassen komen uit [OpenStreetMap](https://www.openstreetmap.org/copyright) via [Geofabrik](https://download.geofabrik.de/europe/netherlands.html). Ze zijn vereenvoudigd voor de kaart. De lichten, wachttijden, rijstrookkeuze en overstekende personen zijn een lokale simulatie. De bewegende voertuigen met een livepositie blijven de binnenkomende waarnemingen volgen. De kaart gebruikt geen live verkeerslichtstanden. [NDW beschrijft V-Log](https://docs.ndw.nu/producten/VLOG/) en [afname via DEXTER](https://docs.ndw.nu/data-uitwisseling/afnemers/afnemen-VLOG/). De kaart is geen hulpmiddel voor verkeersbeslissingen.

Bij het plaatsen van verkeerslichten en lantaarnpalen controleert de kaart ook zijwegen en vrijliggende paden op aangrenzende kaarttegels. Lantaarns mogen op de buitenrand van de stoep staan. Past een paal nergens binnen acht meter, dan blijft die achterwege. De stopstreep en de verkeersregeling blijven op dezelfde plek.

### Honkbal, spel en parkeerdekken

- **Honkbal Amersfoort · hoofdveld** en **Softbal Amersfoort · sportpark** tonen het slagperk, de werpplaat, honken, foutlijnen, dug-outs, achtervang en het buitenveld. Kies een middag in mei. De afstanden volgen de [KNBSB](https://www.knbsb.nl/onze-sporten/spelregels/) waar het veld groot genoeg is. Voor kleinere terreinen zijn de afstanden aangepast.
- Speeltuinen hebben één tot drie toestellen. Waar de kaartbron de toestellen kent, krijgen die voorrang. Elders bepaalt de beschikbare ruimte mede de inrichting. De keuze blijft per plek gelijk bij opnieuw inzoomen.
- **Speeltuin en basketbal · Elisabeth Groen** toont hoe bomen ruimte maken voor het veld en de speeltoestellen. Bij **Winter · sneeuwballengevecht Amersfoort** spelen twee groepen van drie. Dit tafereel verschijnt overdag op een deel van de vrije plekken in parken.
- **Parkeergarage Flintplein · Amersfoort** heeft een L-vormig dek met een open hof. De kaart gebruikt bij parkeergarages de beschikbare gebouwcontour. Een losse ingang krijgt een P-bord, zonder daaruit een volledig gebouw af te leiden. De verdiepingen, geparkeerde auto’s en inrichting zijn gestileerd. De [PDOK-luchtfoto](https://www.pdok.nl/introductie/-/article/luchtfoto-pdok) is gebruikt voor de controle in Amersfoort.
- De landelijke geometriecontrole met `python tools/parkeergarages.py` controleert de kaartregistraties op geldige contouren, overlap, losse ingangen en gebouwen binnen de oude rechthoek maar buiten het pand. `node tools/speelruimte.mjs` maakt de uitsluitingsgebieden voor de vroege kaartlagen. `python tools/oversteken.py nederland.osm.pbf werkmap` genereert de oversteekgegevens uit een Nederlands OpenStreetMap-bestand. Gebruik een lege werkmap bij een nieuwe extractie.

### Sport en verlichting

Zoek op **Padel** voor een dubbelspel in Amersfoort. De simulatie gebruikt de [basisregels van padel](https://www.padelclubnederland.nl/over-ons/padelregels/) voor de vier spelers, de stuit en het gebruik van de glazen achterwand. In parken spelen teams zonder scheidsrechter of automatisch geplaatste veldlampen. De kaart gebruikt de terreingrenzen van parken, speelplaatsen en sportcomplexen uit OpenStreetMap. Een sportclub in de buurt maakt een openbaar trapveldje nog geen clubveld. Picknickplekken houden ook afstand van ongebruikte sportvelden.

Met **Weer en kalender** kies je de dag en tijd voor de buitensport. Zonder kalenderdatum wordt bij daglicht op ongeveer de helft van de sportvelden gespeeld, ook als je los een seizoen kiest. De nacht blijft rustig. Met een gekozen datum volgt de kaart de sportkalender. De periodes zijn een benadering voor heel Nederland. Plaatselijke trainingsroosters, wedstrijden en afgelastingen kunnen afwijken. Tijdens het zaalseizoen blijft het buitenveld leeg. Binnenwedstrijden zijn niet zichtbaar.

- De kalender houdt rekening met de winterstop in het [voetbal](https://www.knvb.nl/downloads/bestand/29193/bestuursbesluitavspeeldagenkalendersveldvoetbalseizoen202526) en het [rugbyseizoen](https://rugby.nl/spelvormen/). [Korfbal](https://www.knkv.nl/kennisbank/planning/), [handbal](https://handbal.nl/app/uploads/2024/11/Wedstrijdkalender_Landelijk_2024-2025.pdf) en [hockey](https://www.knhb.nl/app/uploads/2025/04/Concept-Speeldagenkalender-MN-2025-2026-senioren.pdf) hebben aparte veldperiodes.
- [Honkbal en softbal](https://www.knbsb.nl/kenniscentrum/wedstrijdzaken/speelkalenders/), [cricket](https://kncb.nl/en/page-what-is-cricket) en [beachvolleybal](https://www.nevobo.nl/kenniscentrum/beachvolleybal-aanbod/) zijn zomersporten. Ook tennis, padel, American football, golf, atletiek, basketbal, jeu de boules, tafeltennis, schaatsen en andere buitenactiviteiten hebben een eigen speelperiode of weersbeperking.
- Bij schemering en in de vroege avond gaan de lichtmasten van actieve sportvelden aan. In de losse nachtstand en vanaf 22 uur op de kalender stopt de sport. In het donker zijn er minder voetgangers en fietsers. De verdeling over alleen lopen, duo’s en gezinnen is gesimuleerd. De beschikbare ruimte op het pad bepaalt of iedereen kan meelopen.
- Zoek **Atletiekbaan Soest** of **Atletiekbaan Papendrecht** en kies bijvoorbeeld mei om de lopers te zien. De banen zijn vergeleken met [PDOK-luchtfoto’s](https://www.pdok.nl/introductie/-/article/luchtfoto-pdok). Voor de rondbanen is rekening gehouden met de [standaardgeometrie van World Athletics](https://worldathletics.org/download/download?filename=77c027b0-46b8-405d-9ffd-889fa28e3f6e.pdf&urlslug=iaaf%2520track%2520and%2520field%2520facilities%2520), de [baan in Soest](https://www.avpijnenburg.nl/av-pijnenburg/) en de [Atletiekunie](https://www.atletiekunie.nl/kenniscentrum/accommodatiezaken/inspectie/accommodaties-en-inspectietermijnen-outdoor/papendrecht-steenwijk/). De belijning, aantallen lanen en spring- en werpvoorzieningen zijn gestileerd.
- De straatverlichting gebruikt ruim 2,18 miljoen [BGT-lichtmasten via PDOK](https://api.pdok.nl/kadaster/bgt/ogc/v1/collections/paal). In Utrecht en Gelderland zijn posities aangevuld met [OpenStreetMap](https://www.openstreetmap.org/copyright) via Geofabrik. In gebieden met weinig gegevens zijn ook masten geschat langs bebouwde straten en pleinen. Dicht bij de camera zijn de masten en lichtvlekken zichtbaar. In winkelstraten met kerstverlichting blijven de gewone lampen bij de snoeren uit.
- Bekijk in de nacht de Onze Lieve Vrouwetoren, Domtoren, Martinitoren en het Rijksmuseum. Referenties zijn onder meer [Jans Lighting Design](https://www.jeroenjans.com/portfolio/lichtontwerp-onze-lieve-vrouwe-toren-amersfoort), [de Domtoren bij nacht](https://shop.tuxphotography.com/product/utrecht-by-night-oudegracht-en-domtoren-6/), [Groningen bij nacht](https://www.fotovangroningen.nl/product/binnenstad-3-gezusters/), [Volendam](https://zoom.nl/foto/straat/2909782/het-doolhof-volendam-by-night) en [het ontwerp voor het Rijksmuseum](https://petrahulst.com/portfolio-item/rijksmuseum/). De lichtbundels zijn een visuele simulatie.

Bij **Instellingen** vind je **Beeld en licht**, **Kaartlagen**, **Statistieken** en **Uitleg**. De versies met liveverbindingen hebben ook **Livebronnen** en **Garmin en NS**. Na het bijwerken van de lokale extensie kun je haar in Chrome bij **Extensies beheren** opnieuw laden. Vernieuw daarna ook de kaart. De instellingen en het koppelingenvenster volgen de dag- en nachtstand.

### Seizoenen, verkeer en dagelijks leven

Met de knop naast dag/nacht wissel je tussen zomer, herfst, winter en lente. Bij **Instellingen → Beeld en licht** kun je ook het seizoen rechtstreeks kiezen. De lente toont bloesem, de herfst warme bladkleuren en de winter besneeuwde daken en sneeuwvlokken dichtbij de camera.

In de winter zijn de plantsoenen, parken, tuinen en de overzichtskaart besneeuwd. Wegen, fietspaden en spoor blijven zichtbaar. Loofbomen verliezen hun blad. Ongeveer één op de tien tuinen krijgt een kerstboom. Bij schemering en in de nacht gaan de lampjes in de bomen en boven winkelstraten aan. Met **Fietsers en wandelaars** schakel je ook de schaatsers en sleeën in of uit. De sneeuwschuivers rijden mee met de auto's. Een gekopieerd uitzicht bewaart ook het gekozen seizoen.

Zoek in **Verkennen** op **Winter** om naar de speelheuvel van Elisabeth Groen, de Amersfoortse winkelstraat of de ijsbaan in Randenbroek te gaan. Deze drie uitzichten kiezen automatisch winter en passend licht. De heuvel is gebaseerd op het [AHN-hoogtemodel via PDOK](https://service.pdok.nl/rws/ahn/wcs/v1_0?service=WCS&request=GetCapabilities). De sleeën volgen de noordhelling zoals beschreven door [Elisabeth Groen](https://www.elisabethgroen.nl/in-en-rond-het-park/). Op andere hellingen in parken zoekt de simulatie een vrije strook waar voldoende hoogteverschil is.

In Bospark Ede blijven de percelen open. De vier vijvers gebruiken de kaartcontouren, met verfijnde oevers bij het chalet en de naastgelegen vijver. De luchtfoto van PDOK en [OpenStreetMap](https://www.openstreetmap.org/way/75465135) dienden als referentie.

**Drukte en weekmarkt** staat standaard op zaterdag. Dag, schemering en nacht gebruiken 12, 19 en 23 uur. Kies **Lokale tijd** om de computerklok te volgen. Markten volgen eenvoudige openingsuren uit OpenStreetMap. Waar tijden ontbreken, is zaterdag overdag een simulatie. De aantallen bezoekers op terrassen en in winkelstraten zijn geschat.

Probeer in **Verkennen** de volgende voorbeelden.

- **Markt · Hof Amersfoort** en **Winkelstraat · Langestraat Amersfoort**. Vergelijk overdag met de avond.
- **Brug · Kwekersweg** en **Magere Brug · Amsterdam**. Alle bruggen blijven dicht. Je ziet een doorlopend dek zonder slagbomen. Wegverkeer hoeft niet meer op een brugopening te wachten. **Schutsluis · Laaksluis Vathorst** en **Eemnessersluis** tonen deuren, peilverandering en een boot die met het water meebeweegt.
- **Containerkranen · Maasvlakte** en **Containeroverslag · Utrecht**. De kraan pakt containers op en laadt ze op een vrachtwagen.
- **Brandweer · Leusden**, **Politie · Leusden** en **Ambulance · Amersfoort West**. De ritten en incidenten zijn fictief. De voertuigen volgen verbonden straten binnen de lokale kaartcel. Klik op een voertuig om het te volgen.
- **Rijstroken** geeft vier voorbeelden van verbredingen en versmallingen op de A1, A27 en A28.

De ligging volgt de [Nederlandse OpenStreetMap-gegevens via Geofabrik](https://download.geofabrik.de/europe/netherlands.html). Constructies, bewegingen en bedieningstijden zijn gestileerd. De kaart is geen bron voor vaartijden, echte incidenten of navigatie.

### Nieuwe plekken om te bekijken

- Zoek naar **Onze Lieve Vrouwetoren**, **OLV-toren**, **Stationsplein** of **Piet Mondriaanplein**. De [toren](https://www.onzelievevrouwetoren.nl/de-toren) heeft een open lantaarn, vier uurwerken en een kroon. Het stationsgebied is een gestileerde uitwerking met beide entrees, traverse en het plein. Zie ook de [plannen voor het stationsgebied](https://www.amersfoort.nl/stationsgebied-amersfoort-centraal).
- Zoek **Erasmusbrug**, **Willemsbrug**, **Van Brienenoordbrug**, **De Oversteek**, **Waalbrug**, **John Frostbrug**, **Martinus Nijhoffbrug**, **Merwedebrug**, **Oude IJsselbrug**, **Prins Willem-Alexanderbrug** of **Tacitusbrug**. De bovenbouw volgt de richting van de oversteek. Pylonen, bogen, tuien en hoogtes zijn benaderingen op het bestaande wegdek.
- Probeer **Golfclub Hoogland**, **Zeilschool De Randmeren**, **Stoutenburgerpad** of **Informatiebord · Barneveldse Beek**. Klik een bord aan voor de vastgelegde beschrijving, beheerder en bron. Vaak is alleen een naam of een korte samenvatting bekend. De wandelaars volgen bestaande routegeometrie, ook over boerenland. Controleer de [actuele routes](https://klompenpaden.nl/) voor vertrek.
- Bij **Jaap Eden IJsbaan** zie je schaatsers op de openluchtkunstijsbaan. Zoek **Flevonice · historische ijsbaan** voor de vroegere baan en lange ronde op het huidige terrein. Kies **Flevo Nice · huidig terrein** om die laag te verlaten. Volgens [Flevo Nice](https://flevonice.nl/historie/) is het schaatsbedrijf in 2020 gestopt. De historische reconstructie gebruikt de [oude baancontour](https://www.openstreetmap.org/relation/1976845/history) en toont geen actuele openstelling. Op de ingetekende natuurijsbanen verschijnen alleen in de winterstand schaatsers en feestverlichting. De kaart simuleert winterse omstandigheden en geeft geen informatie over de werkelijke ijsdikte of openstelling.
- Bekijk **Achtbaan Python · instappen**, **Baron 1898**, **Joris en de Draak**, **Goliath**, **Troy**, **Fēnix** en **Skatepark Leusden**. Het baanprofiel en de stations zijn gesimuleerd. De treinen remmen af, de beugels openen en de passagiers wisselen.
- [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright) leverden via [Geofabrik](https://download.geofabrik.de/europe/netherlands.html) de geografische basis. Bij kleine bijgebouwen gaat de geregistreerde functie voor. Bij ontbrekende gegevens worden de ligging in een park en de verhouding tot andere panden op hetzelfde perceel gebruikt.


- **Expeditie-rivier** in DierenPark Amersfoort, de bootsafari in de Beekse Bergen en de safari in Emmen hebben gesimuleerde ritten. De kaart combineert bestaande hekken en muren uit de [BGT van PDOK](https://api.pdok.nl/lv/bgt/ogc/v1/collections/scheiding_lijn) met OpenStreetMap. Er zijn ook speelplekken ingetekend. Ontbrekende grenzen blijven open. De plaats van de dieren en de uitvoering van de speeltoestellen zijn benaderingen.
- **De Hoge Veluwe · heide** heeft een rustig kleurverloop en verspreid struikgewas. In **Pinetum Birkhoven**, **Pinetum de Dennenhorst** en andere bomentuinen variëren de boomvormen. De kaart bevat 44 gekarteerde tuinvlakken of geschatte gebieden. De soorten en de locatie per boom zijn een illustratie.
- **Meander Medisch Centrum Amersfoort** en andere ziekenhuizen gebruiken dakvlakken op verschillende hoogtes. Voor 113 gebouwen zijn aanvullende delen uit [3DBAG](https://3dbag.nl/) gekoppeld. De gevels zijn gestileerd.
- **Grebbelinie Liniedijk** volgt bijna zes kilometer aan paden langs het Valleikanaal bij Leusden. De extra hoogte van 3,2 meter en de breedte van de taluds zijn geschat. **Legakkers bij Breukelen** toont kleine huisjes met één bouwlaag. De ligging tussen twee oevers en de afmetingen bepalen welke gebouwen hiervoor in aanmerking komen. Recreatief gebruik is daarmee niet per pand vastgesteld.

De kaart opent hoog boven Amersfoort in de 3D-weergave. **Verkennen** bevat ook **Naarden · vestingpaden**, **Grebbeberg · lage blik**, **Julianatoren · attracties**, **Fietsenrekken Vrijthof**, **Tankpark Pernis**, **Chemelot Geleen** en **Hoogovens IJmuiden**.

Sleep om te verplaatsen, draai en kantel met de rechtermuisknop en zoom met het wiel. Op een aanraakscherm kun je knijpen, draaien en met twee vingers verticaal slepen. Klik op een plaatsnaam of zoek met **Verkennen**. De camera rechts biedt andere standpunten. De zon of maan wisselt dag en nacht. Klik op een voertuig om mee te reizen.

### Miniatuur en geluid

Met **Miniatuur** boven Cartoon regel je het [miniatuureffect](https://en.wikipedia.org/wiki/Miniature_faking). Houd het onderwerp midden in beeld en bekijk de kaart schuin van boven. De voorgrond en achtergrond worden geleidelijk onscherp. Op 0% blijft de hele kaart scherp.

Klik linksonder op **Geluid** of verschuif de volumeregelaar. Het geluid staat de eerste keer uit. Klik nogmaals op de luidspreker om te dempen of het vorige volume te herstellen. Na herladen kan de browser wachten op een klik of toetsaanslag. De kaart bewaart de instellingen in deze browser.

Zoom in op een plein, een spoorlijn, een speeltuin of de waterkant. Vanaf een camera-afstand van 350 meter komt het geluid geleidelijk op. Binnen 85 meter hoor je het op de ingestelde sterkte. De mix volgt de plek in het midden van het beeld en de kijkrichting. Bij uitzoomen of wisselen van tabblad wordt het stil. Het geluid is ook op de livekaart gesimuleerd. De kaart gebruikt hiervoor 41 lokaal opgeslagen geluiden, gemaakt met OpenAI Sound en bewerkt tot korte lussen. De compacte kaarten laden ze pas bij gebruik. Beide zelfstandige bestanden bevatten de geluiden.

**Sport en publiek.** Zoek onder **Verkennen** naar **Tenniswedstrijd**, **Voetbalwedstrijd** of **Supporters in de Johan Cruijff ArenA**. Bij een actieve wedstrijd hoor je de sport tot aan de zijlijn. Gesprekken van voorbijgangers klinken dan zachter. Het gejuich komt van de bezette tribunes. Naast de stadions en de circuittribunes zijn 183 clubtribunes aan een speelveld gekoppeld. Verwante sporten delen soms een geluid, zoals volleybal en beachvolleybal.

**Optredens en attracties.** Kies zomer en daglicht, zet mensen aan en zoek bijvoorbeeld naar **Openluchttheater Vondelpark**, **Festival op Megaland Landgraaf**, **Festivalterrein Lowlands**, **Circus op het Malieveld** of **Kermis op het Plein van Europa**. De kaart simuleert voorstellingen op 74 buitenpodia en verdeelt 10 festivals, 11 kermissen en 6 circussen over geschikte terreinen. Met een datum en tijd gelden indicatieve speelperioden, vooral van vrijdag tot en met zondag. Actuele boekingen, artiesten en evenementendata worden niet opgehaald. Bij nacht, onweer of storm blijven de optredens stil.

De locaties zijn afgeleid van [OpenStreetMap](https://www.openstreetmap.org/copyright) en vergeleken met informatie van [Openluchttheaters Nederland](https://www.openluchttheaters.nl/theaters/), [het Vondelpark](https://www.openluchttheater.nl/), [Pinkpop](https://www.pinkpop.nl/festivalterrein/), [het Malieveld](https://malieveld.nl/evenementen/) en [het Haags Kerstcircus](https://www.kerstcircusdenhaag.nl/). Bij Lowlands is de [locatie bij de Alpha](https://commons.wikimedia.org/wiki/File:Lowlands_2019_Alpha.jpg) als referentie gebruikt. Bij de Zwarte Cross zijn dat de [terreinplattegrond](https://www.zwartecross.nl/wp-content/uploads/sites/3/2025/06/Plattegrond_algemeen_ZC25_PDF.pdf) en een [locatie op het terrein](https://netherlands.worldplaces.me/nl/places-in-lichtenvoorde/14519883-zwarte-cross.html). De podia en opstellingen zijn gestileerd. De generator [tools/podia.py](../tools/podia.py) controleert de beschikbare ruimte en bepaalt per clubtribune de richting van het veld.

Met **Reliëf** linksonder versterk je het hoogteverschil van het landschap van 1× tot 4×. Probeer **Grebbeberg Rhenen** met een lage camerahoek. De stand blijft lokaal bewaard. **Cartoon** werkt onafhankelijk op bewegende figuren. Verder uitzoomen vergroot het openbaar vervoer en vliegtuigen niet meer. Onder **Instellingen → Kaartlagen → Voertuiglabels** schakel je de aanduidingen voor treinen en voor bus, tram en metro onafhankelijk in. Beide staan bij het openen uit. Overlappende labels worden beperkt.

**Verkennen** toont de huidige plaats en suggesties in de buurt. Zoom uit voor het landelijke overzicht. **Cartoon** en **Reliëf** staan samen linksonder. Ook bij het openen van een eerder opgeslagen favoriet blijven de verkeerslagen ingeschakeld.

Zoeken werkt landelijk, ook zonder internet. Probeer **Utrecht Neude bushalte**, **Domplein Utrecht**, **chalet aan de vijver**, **binnentuinen**, **Bisschopsweg**, een A-weg of coördinaten. De lokale index bevat ruim 570.000 namen uit OpenStreetMap, naast de locaties en haltes van de kaart. Huisnummers en postcodes kun je aanvullend opzoeken met **Zoek adres of postcode online bij PDOK**. Alleen die knop stuurt je zoekterm naar de [PDOK Locatieserver](https://www.pdok.nl/pdok-locatieserver).

### Voorzieningen en herkenningspunten

Voorzieningen verschijnen automatisch op de lokale 3D-kaart, zonder tekstbordjes of losse laagkeuze. Klik op een herkenbaar object, bijvoorbeeld een bank, boom, zwemplek, kerk, theater of school. Het infovenster toont het type, de locatie en waar bekend de naam en de geschatte omvang. Met **Van dichtbij bekijken** verplaats je de camera. Via **Verkennen** kun je ook zoeken naar benoemde voorzieningen. De categorieën zijn geïnspireerd op [LeefRadar](https://github.com/RAHoebe/LeefRadar/blob/main/src/leefradar/static/layer_menu.js).

Winkels hebben glazen puien met dubbele schuifdeuren. Zoom in voor de kledingrekken, boekenkasten en andere uitstallingen achter het glas. De winkelsoort en de keten komen waar mogelijk uit OpenStreetMap. De etalages zijn illustratief. De kaart koppelt een winkelpunt aan een nabije gevel en geeft de voorkeur aan de straatkant. Bij meerdere huurders in één pand kan een pui ontbreken.

Voor het bijwerken van de winkelsoorten en speeltoestellen maakt `python tools/winkelbron.py nederland.pbf` het bestand `data/etalages.json`. Supermarkten gebruiken de al ingemeten ingangen.

### Autoterreinen en buitenleven

Zoek in **Verkennen** op **Pon Leusden** voor het overzicht of op **Voorraadterrein Pon** voor de afzonderlijke auto's. Bekijk ook **BCA Barneveld**, **Koopman Car Terminal**, **Koopman Born**, **Autosloperij Kooy**, **Autodemontage De Liede**, **De Ooyevaar Blokker** en **Van der Ven Roosendaal**. De zoekterm **autoterrein** geeft meer bedrijven.

- Bij Pon staan in het model 5.505 auto's in dubbele rijen. De vakken volgen de open delen van het terrein. De generator spaart de ingetekende wegen en gebouwen uit. Bij autodemontage staan ook gestapelde auto's en carrosserieën. In totaal gebruikt de kaart vier grote opslaglocaties, vijftien demontagelocaties en 97 kleinere parkeerterreinen die aan een autobedrijf zijn gekoppeld. De bezetting is gesimuleerd.
- De indeling is afgeleid uit OpenStreetMap en gecontroleerd aan de hand van [PDOK-luchtfoto's](https://www.pdok.nl/introductie/-/article/luchtfoto-pdok) op de grote terreinen. Referenties zijn onder meer [Pon Logistics](https://www.ponlogistics.nl/onze-diensten/losplaats/), [Koopman](https://www.koopman.nl/automotive/opslag), [De Ooyevaar](https://www.deooyevaar.nl/nl/over-ons) en [Van der Ven](https://www.venauto.nl/contact/). Een winkelpunt zonder betrouwbare terreincontour is onvoldoende om een volledig terrein met auto's te vullen.

Met **Cartoon** linksonder kies je 1× tot 4×. De kaart onthoudt de instelling. De figuren groeien vanaf hun contactpunt met de ondergrond. Voor een smalle rijstrook, een spoor, een speelveld of een zitplaats begrenst de kaart de afmetingen.

- Zoek **Speeltuin Leusden**, **Huis van de Vijf Zintuigen**, **Achtbaan Python**, **Wildwaterbaan**, **Schommelschip**, **Reuzenrad** of **Vrije val Walibi**. De kaart bevat 331 attractievermeldingen en 11 ingangen. Waar de baan is ingetekend, volgt het model het horizontale traject. Hoogteprofielen, ritten, zitplaatsen en wachtrijen zijn vereenvoudigd. Voorbeelden zijn de [Efteling-entree](https://www.efteling.com/nl/blog/backstage/20220303-onderhoud-aan-het-huis-van-de-vijf-zintuigen), [Piraña](https://www.efteling.com/nl/park/attracties/pirana), [Space Shot](https://www.walibi.nl/nl/park/attracties/space-shot) en [Skydiver](https://www.walibi.nl/nl/park/attracties/skydiver).
- Op het water kun je **Giethoorn met bootjes**, **Kano in de Biesbosch**, **Zeilen op het IJsselmeer** en **Vissen bij Leusden** opzoeken. De bootjes met passagiers, kano's en zeilboten zijn animaties. De kaart maakt daarvoor gebruik van vaarwegen en ruimte tussen oevers. De voorbeelden sluiten aan bij [Giethoorn](https://www.visitweerribbenwieden.com/routes-0/2348/vaarroute-geel-giethoorn-zuid/) en de [Biesbosch](https://www.beleefdebiesbosch.nl/zien-doen/kanoen).
- **Koeien bij Leusden**, **Weideschapen**, **Paardenwei** en **Hooglanders Veluwezoom** tonen grazers. Zoek ook **Schaapskudde Ginkelse Heide** en **Schaapskooi Ermelo**. Er zijn veertien combinaties van een schaapskooi en heide in de buurt. Van de omheiningen zijn alleen beschikbare kaartlijnen gebruikt. De groepen lopen op geschikte plekken binnen de leefgebieden, hun precieze positie is een simulatie. Zie [Veluwezoom](https://www.natuurmonumenten.nl/bezoekerscentrum-veluwezoom/bezienswaardigheden/grazers-van-de-veluwezoom), [Planken Wambuis](https://www.natuurmonumenten.nl/natuurgebieden/planken-wambuis), [wisenten](https://www.pwn.nl/natuur/wisenten), [Dwingelderveld](https://www.natuurmonumenten.nl/bezoekerscentrum-dwingelderveld/tip/kom-schapen-kijken) en [Balloërveld](https://www.dehondsrug.nl/locatie/schaapskooi-balloerveld/).
- Zoek **Tractor op de akker**, **Tractor op de landweg**, **Poldersloten bij Nijkerk**, **Stal bij De Glind** en **Landpad bij Leusden**. Landbouwgebouwen krijgen een laag dak en brede deuren. Bij ontbrekende gebruiksgegevens wordt het type geschat op basis van formaat, bebouwing en grondgebruik in de buurt.
- Bij **Honkbal in Leusden**, **Veldhandbal**, **Rugbyveld**, **Atletiekbaan** en **Skatepark Amersfoort** kun je sporters in beweging bekijken. De nieuwe laag voegt 2.269 sportlocaties toe aan de basislaag. Op 1.139 daarvan bewegen sporters. Zie ook [KNBSB](https://www.knbsb.nl/onze-sporten/spelregels/), [Rugby Nederland](https://rugby.nl/vindjeclub/) en het [Nederlands Handbal Verbond](https://handbal.nl/).

### Favorieten en meerijden

- In **Verkennen → Mijn favorieten** bewaar je de positie, kijkrichting, zoom, zichtbare lagen, verlichting en het seizoen. Met ★ maak je één favoriet je startbeeld. Dit staat alleen in de lokale browseropslag.
- Klik op een blauw-geel bord of zoek **Utrecht Neude bushalte** of **Veer Den Helder**. Kies een gepland vertrek om de route en de volgende haltes te bekijken. Met **Rijd mee** of **Vaar mee** begint de simulatie bij de gekozen halte. Het vertrekbord gebruikt Nederlandse tijd en de meegeleverde dienstregeling. Vertraging en rituitval zitten niet in deze tijden.
- Klik op een voertuig om het te volgen. De kaart licht de bekende route uit. Voor een trein gebruikt de kaart de hele rit waar een passende lijnvorm bekend is. Anders zie je het bekende deeltraject.
- In de instellingen vind je **Schemering**, **Winter met sneeuw**, bewegend water, draaiende windturbines, veerdiensten en **Vertraging op de snelweg**. Seizoenen, golven en draaisnelheid zijn visuele effecten.

### Tuinen, bruggen en leven op de kaart

- Zoek naar **Perceeltuinen Giethoorn**. Voor 6.425.983 potentiële huispercelen zijn vereenvoudigde vormen uit de [Kadastrale kaart van het Kadaster via PDOK](https://www.pdok.nl/introductie/-/article/kadastrale-kaart) lokaal beschikbaar. De kaart koppelt een huis via het middelpunt aan het perceel. Bij een gedeeld perceel komt er één groen vlak. Zonder passende vorm schat de kaart de vrije tuinruimte. Een perceel kan ook een pad, erf of sloot omvatten. De tuinindeling en erfafscheiding zijn illustratief.
- Zoek naar **Rijnbrug Rhenen** of **Kasteel Warmelo**. Verkeer volgt de hoogte en helling van het brugdek. Het bestand bevat ruim 96.000 afzonderlijke bruglijnen op basis van [OpenStreetMap](https://www.openstreetmap.org/copyright). Dit aantal omvat ook parallelle rijbanen en fietspaden. Een klein aantal verbindingen naar bebouwde eilandjes is afgeleid uit de oever en de dichtstbijzijnde toegangsweg. De doorvaarthoogten zijn schattingen.
- Vergelijk **Betoncentrale Ulft**, **Steenfabriek Spijk** en **DHL Amersfoort**. Voor deze voorbeelden zijn [luchtfoto’s van PDOK](https://www.pdok.nl/-/hoge-resolutie-luchtfoto-2026-nu-beschikbaar-bij-pdok) bekeken. De bedrijvigheid is afgeleid uit bijna 7.000 lokale bedrijfsvermeldingen. Op onbekende erven kiest de kaart een inrichting die bij een bedrijventerrein past. Vrachtwagens, stapels materialen, werknemers en heftrucks zijn simulaties.
- Bezoek **Attractiepark Efteling**, **Paleis Symbolica**, **Fata Morgana** en **Walibi Holland**. De gebouwen combineren plaatselijke gegevens met gestileerde gevels, kappen, torens en koepels. Voor een aantal Eftelinggebouwen zijn aparte keuzes gemaakt, zoals voor [Symbolica](https://www.efteling.com/nl/park/attracties/symbolica). Groepjes bezoekers lopen, pauzeren of zitten op een bankje. Ook buiten de parken verschijnen af en toe gezinnen.
- **Giethoorn met bootjes**, **Bovenwijde Giethoorn**, **Zeilen op de Loosdrechtse Plassen**, **Randmeren**, **Zeilboten IJsselmeer** en **Vecht bij Breukelen** tonen de pleziervaart. Op brede wateren zijn 42.975 lokale vaarrondjes ingepast, waarvan 32.535 voor zeilboten. Op smallere wateren volgen sloepen ingetekende vaarwegen. De kaart tekent alleen de nabije boten en verbergt ze vanaf 2.800 meter camera-afstand. Met **Pleziervaart** schakel je deze simulatie uit. De bestaande AIS-laag werkt onafhankelijk.

### Wegen controleren

Draai `node tools/wegcontrole.mjs --verify --report` vanuit de hoofdmap om de actuele weergave te controleren en [het verslag](wegcontrole.md) met locaties te vernieuwen. De controle gebruikt de posities uit dezelfde functies als het verkeer en het wegdek. Bij een gewone versmalling verdwijnt doorgaans links een strook. Een aparte invoeg- of uitvoegstrook krijgt rechts blokmarkering. Zie het [CROW-kader voor een links afvallende strook](https://kennisbank.crow.nl/public/WOBU/Kader_verkeersborden_autosnelwegen/Afvallende_rijstrook%2C_links/116150) en de [CROW-richtlijn voor invoegstroken](https://kennisbank.crow.nl/public/WOBI/Richtlijnen_voor_de_bebakening_en_markering_van_wegen_2024/6.2.2_Invoegstrook_autosnelwegen/11122). De exacte lengte en kant van een overgang zijn in de kaart een benadering.

Zonder `--verify` onderzoekt het script de bronlijnen. Gebruik `--write` om de lokale correctietabel opnieuw te maken. Het programma verbindt alleen ondubbelzinnige, tegenover elkaar gelegen wegeinden van hetzelfde type op een tegelgrens en aansluitingen die in `data/doorlopendewegen.json` met een doorlopende bronweg zijn bevestigd. Bij nieuwe brondata kan `tools/wegbron.py` de signalen uit `node tools/wegcontrole.mjs --report` opnieuw met OpenStreetMap vergelijken. Geef als argument een bestaande cachemap buiten Git mee. Bouw daarna de kaart opnieuw.

In [de beoordeling van 64 korte onderbrekingen](../data/wegbeoordeling.json) staat per locatie welke bronwegen en eventuele barrières de beslissing onderbouwen. De kaart laat de wegeinden op hun eigen plaats en voegt alleen de bevestigde, ontbrekende verbindingen toe. Een voetgangersverbinding of afgesloten doorgang wordt zo geen doorgaande autoroute.

Met `node tools/wegcontrole.mjs --lanes` controleer je alleen het rijstrooknetwerk. De volledige controle met `--verify --report` neemt ook de overige wegen mee. Bij splitsingen en samenvoegingen test het programma alle tien keuzevarianten per inkomende rijstrook, de bereikbaarheid van de takken en de aansluiting van het wegdek. Bij meerdere inkomende én uitgaande takken volgt het bovendien de rijlijn door de bocht. Deze tests meten de continuïteit van de simulatie. Ze toetsen de bewegwijzering en wegmarkering ter plaatse niet.

### Bruggen, gebouwen en terrein

Bij lokale viaducten boven snelwegen volgt de kaart de aansluitende wegen en paden tot maximaal 120 meter aan elke zijde. De helling eindigt uiterlijk bij een kruising of rotonde, zoals aan de Stoutenburgerlaan bij station Hoevelaken. De wegvorm komt uit OpenStreetMap. De hoogte van het dek is een schatting. Voor het vernieuwen van `data/lokaleviaducten.json` gebruikt `python tools/lokaleviaducten.py nederland.pbf` hetzelfde kaartbestand als de bruggen in `kaart/streek.js`.

[Het verslag van de luchtfotocontrole](luchtfotocontrole.md) geeft per locatie de beoordeling, de aanpassing en links naar de kaart en de brongegevens. Voer in een clone `node tools/kaartcontrole.mjs --verify` uit om nieuwe signalen of gewijzigde locaties op te sporen. Met `node tools/fotoverslag.mjs` maak je het verslag opnieuw vanuit `data/luchtfotocontrole.json`.

[De 19 voorbeeldlocaties](kaartlocaties.md) tonen de verbeteringen in versie 1.10.0. Voer `node tools/terreintoets.mjs` uit om de dwarsprofielen van de grote bruggen en het risico van de vroegere hoogteselectie te controleren. Het aantal risicovakken betreft de oude methode bij 1,5× reliëf. `node tools/kaartcontrole.mjs` controleert ook mogelijke overlappingen bij bruggen en korte onderbrekingen van fietspaden. Een signaal vraagt om beoordeling en betekent niet automatisch dat de verbinding ontbreekt.

De extra gegevens staan onder `data/`. De build heeft geen gegevensdownload nodig. Voor een nieuwe extractie gebruik je `python tools/detailbron.py nederland.osm.pbf CACHEMAP` met een bestaande werkmap buiten Git en daarna `python tools/kaartdetails.py CACHEMAP`. Hiervoor zijn Python, osmium, Shapely 2 en requests nodig. De tweede stap leest de BAG voor de drie onderzochte terreinen via PDOK en bewaart de antwoorden in de werkmap. De handmatig gecontroleerde spooraansluitingen en drie singelbruggen staan apart in `data/spoordijken.json` en `data/singelbruggen.json` met OpenStreetMap-wegnummer.

## Extensie en databronnen

1. Open in Chrome `chrome://extensions` of in Edge `edge://extensions`. Zet de ontwikkelaarsmodus aan en kies **Uitgepakte extensie laden**. Selecteer de map `browser-extensie`. Bij een bestaande installatie uit dezelfde map volstaat **Opnieuw laden** bij Nederland3D. Controleer of je minimaal extensieversie 1.6.5 gebruikt. Vernieuw daarna de geopende kaart met **Ctrl+R**. Bij volgende updates kun je hiervoor ook **Kaart vernieuwen** kiezen op de kaart. Laat de extensie geïnstalleerd om je lokale instellingen en Garmin-cache te behouden.
2. Sta bij de details toegang tot bestands-URL’s toe. Open de lokale HTML opnieuw. De bestandsnaam moet beginnen met `Nederland3D` en eindigen op `.html`.
3. Open **Instellingen → Livebronnen** rechtsboven. Vink de gewenste bronnen aan. De knop **Volg aangevinkte bronnen** start de verbinding. Tijdens het volgen heet de knop **Simuleer alles**. De browser onthoudt deze voorkeur per bestand waar lokale opslag beschikbaar is. Bij de eerste start met extensie zijn OVapi, NDW, Open Waters en NS geselecteerd.
4. Voor NS heb je een eigen sleutel uit het [NS API-portaal](https://apiportal.ns.nl/) nodig met toegang tot voertuigposities en Reisinformatie (ritten en stationsborden). Open **Instellingen → Garmin en NS** en scroll naar **Treinen**. Vul de sleutel in of kies een lokaal tekstbestand met `NS_API_KEY=...`. De extensie controleert de waarde en bewaart alleen de NS-sleutel in `chrome.storage.local`, afgeschermd voor contentscripts, zonder extra versleuteling. Gebruik een vertrouwd profiel. Verwijder de sleutel met **Sleutel wissen**. Bewaar sleutelbestanden buiten de repository. De kaart ontvangt geen sleutel.

De andere verbindingen gebruiken openbare gegevens. De kaart toont per bron de status, het aantal meldingen en waar mogelijk de meettijd. Aantallen zijn totalen uit de bron. Alleen bruikbare posities binnen het zicht worden getekend.

Bij een storing blijft de laatste bruikbare meting kort beschikbaar, gemarkeerd als **verouderd**. De kaart bewaart per bron één verwerkte meting in het geheugen en, waar toegestaan, in de lokale browseropslag (IndexedDB). De grenzen zijn 2 minuten voor NS, 3½ minuut voor OVapi, 6 minuten voor NDW, 65 seconden voor OpenSky en 15 minuten voor Open Waters. Daarna schakelt de laag waar mogelijk over op simulatie. Zolang NS met een sleutel actief is, wacht de kaart bij uitval op nieuwe posities. Andere bronnen kunnen blijven werken. De kaart probeert het automatisch opnieuw en wacht bij herhaalde storingen van OVapi geleidelijk langer. **Simuleer alles** stopt de liveverbindingen.

De extensie deelt recente OVapi-metingen tussen tabbladen tijdens een browsersessie. De kaart wacht minstens 68 seconden tussen normale aanvragen en houdt rekening met de door de server gevraagde wachttijd bij een aanvraaglimiet. Een fout van de externe bron kan nog steeds een tijdelijke onderbreking veroorzaken.

### Garmin Connect

1. Klik bij **Track density** op het tandwiel, of open rechtsboven **Instellingen → Garmin en NS**. Controleer het volledige bestandspad. Alleen het gekozen lokale bestand mag na een klik de beschikbare routes opvragen. Vertrouw alleen een kaart waarvan je de herkomst kent.
2. Kies je lokale sleutelbestand of voer de [persoonlijke Garmin-sleutel](https://developer.garmin.com/gc-developer-program/personal/personal-api/) in. Een eerder bewaarde sleutel kun je laten staan. Kies onder **Aantal activiteiten → Alle activiteiten**, laat **Vanaf** leeg en klik op **Bewaren en bijwerken**. De standaardkeuze bij een nieuw profiel is 100. Alleen de extensie communiceert met Garmin.
3. De optie **Alle activiteiten** doorloopt de beschikbare geschiedenis zonder aantallimiet. De app bewaart bruikbare gps-tracks. Bij een grote collectie kan de eerste verwerking uren duren, met minstens drie seconden tussen aanvragen. Houd de browser open. De extensie bewaart tussentijds resultaten en probeert na een tijdelijke blokkade opnieuw. Gebruik **Ophalen stoppen** om te onderbreken. **Bewaren en bijwerken** gebruikt de lokale cache opnieuw. Bijwerken om de zes uur is optioneel.
4. Klik op **Garmin** voor de laatste tien tracks of op het vergrootglas om in het hele opgehaalde archief te zoeken. Combineer woorden uit de titel, datum of datumbereik en activiteitstype. Selecteer een resultaat en klik op **Volg**. Kies 1×, 3×, 6×, 12×, 16× of 20×. Je kunt tijdens het volgen in- en uitzoomen, de kijkhoogte veranderen door verticaal te slepen met de rechtermuisknop, pauzeren of met **Stop** de hele route bekijken.
5. De afspeelsnelheid volgt het type activiteit en is een simulatie. Wandelen en fietsen gebruiken een vereenvoudigde, vloeiende weergave langs nabije paden, rechts op de weg en over ingetekende bruggen. Bij onduidelijke of ontbrekende kaartgegevens volgt de figuur de gps-lijn zo goed mogelijk. De opgeslagen track blijft ongewijzigd. De kaart is bedoeld voor visuele verkenning.
6. Met **Track density** zie je de spreiding van je opgeslagen routes. Elke activiteit telt per vak van tien meter één keer mee. De logaritmische kleurverdeling en de vier paletten volgen LeefRadar. De standaardkleur is oranje. Stel de breedte en kleur in bij **Garmin en NS**.

De extensie bewaart de persoonlijke sleutel, titels, datums, typen en vereenvoudigde routes lokaal in een eigen IndexedDB met AES-GCM. De decryptiesleutel blijft in dit profiel. Gebruik dus een vertrouwd apparaat. De gekozen kaart krijgt na een klik de lijst met titels, datums en activiteitstypen, en vraagt routepunten naar behoefte op. Oorspronkelijke bestanden, hartslaggegevens en sleutels gaan niet naar de kaart. Buitenlandse routes kunnen buiten de kaart vallen. De lokale opslagcapaciteit en beschikbare Garmin-gegevens bepalen hoeveel tracks verwerkt kunnen worden. De cache staat buiten Git. **Garmin ontkoppelen en tracks wissen** verwijdert de gegevens in dit profiel. Na het verplaatsen van het kaartbestand moet je de nieuwe locatie in de instellingen kiezen.

### Veerponten en detaillering

- De grote veren varen volgens de lokale OV-dienstregeling in Nederlandse tijd, tot en met 11 december 2027. Hun posities zijn berekend. Controleer bijzondere afvaarten en wijzigingen bij [TESO](https://www.teso.nl/afvaarttijden/), [Rederij Doeksen](https://www.rederij-doeksen.nl/dienstregeling/extra-informatie) of [Wagenborg](https://www.wpd.nl/ameland/dienstregeling). Op 322 korte kaarttrajecten pendelt een gesimuleerde pont met wachttijd aan de oever. Zoek bijvoorbeeld **Pont Wijk bij Duurstede**.
- De lokale kaartlaag bevat 6.661 bestrate vlakken en 26.798 buitenstallingen. Bezetting, voertuigtypen en activiteiten op kazerneterreinen zijn illustratief. Bij procesindustrie combineert de kaart getekende opslagvaten en leidingtracés met schematische installaties en leidingbruggen.
- Bij [Julianatoren](https://www.julianatoren.nl/nieuws/top-5-attracties-julianatoren-apeldoorn-beste-pretpark-tips/) verschillen de modellen per attractietype. De rondgang en aansluitingen naar wachtrijen zijn benaderingen. Bij Naarden zijn de paden opnieuw ingelezen en enkele ontbrekende stukjes op het bastion aangevuld. De kaart is bedoeld voor visuele verkenning.

### Spoor en openbaar vervoer

Klik op een rit voor het nummer en, indien beschikbaar, snelheid, bestemming, volgende stations, aankomsttijd, vertraging en spoor. De extensie vraagt de NS-ritinformatie van de geselecteerde trein op. Als deze ontbreekt, staat er **dienstregeling** bij de lokale tijden. De landelijke feed kan vervoerders en treinen missen. Tussen twee metingen wordt de positie kort langs het spoor doorberekend. Een geschat spoor bij een gemelde positie geeft aan dat de precieze spoorstaaf of het perron onbekend is.

De extensie haalt elke 20 seconden landelijke treinposities op en vraagt bij inzoomen de borden bij het dichtstbijzijnde station op. Ze beperkt het aantal aanvragen en hergebruikt borden ongeveer 105 seconden. De lijst met 397 Nederlandse stations en de stopposities komen uit de NS-stationslijst en GTFS. Een actueel spoor gaat vóór het geplande. De kaart gebruikt waar beschikbaar ook deel a of b. Bij ontbrekende posities kan een rit tussen aankomst en vertrek als schatting op het perron verschijnen.

Van de 1.230 aan kaartsporen gekoppelde stopplaatsen hebben 237 ook een overeenkomend spoornummer in OpenStreetMap. Voor de overige gebruikt de kaart de ligging van de halte ten opzichte van de sporen. Zonder passende koppeling gebruikt zij de oorspronkelijke halte of een schatting. De borden kunnen onvolledig zijn. Stopplaats en wisselkeuze blijven benaderingen. Alle stations gebruiken dezelfde regels.

Met extensie **1.6.5** kan de kaart ook zonder NS-sleutel treinritten tonen op basis van [actuele OVapi-rittijden](https://gtfs.ovapi.nl/nl/). Het teken **≈** bij het ritnummer duidt op een geschatte positie uit die tijden. Met toegang tot de NS-materieelgegevens zie je bij een klik ook het type, het aantal bakken en de lengte van de trein. Bij ontbrekende gegevens staat er **Samenstelling geschat**. Lees meer over de [landelijke dekking, het volgen en de meetproef](live-ov.md).

[OVapi voertuigposities](https://gtfs.ovapi.nl/nl/vehiclePositions.pb) worden normaal iedere 68 seconden opgevraagd. De kaart gebruikt de GTFS-ritcode of een lijnvariant met passende richting en ligging. Ontbrekende vormgegevens, omleidingen en de tijd tussen twee metingen kunnen afwijkingen veroorzaken. Tram en metro gebruiken eigen routes en vereenvoudigde modellen op basis van het treinmaterieel.

Op straatniveau volgen bussen de rijbaan in de passende richting. Als de rijbaan onzeker is, volgt de bus de lijnroute. Bij een onderbreking houdt de camera de laatst bekende plek tijdelijk vast. Op een voldoende lang, recht en vrij weggedeelte kan een auto een stilstaande of zeer langzaam rijdende bus inhalen. Bij tegenliggers wacht de auto. Op grotere afstand gebruikt de kaart de lijnvorm. Blauw-gele halteborden verschijnen bij inzoomen als de buslaag aanstaat. Een gemelde stilstand wordt waar mogelijk aan de halte van de rit gekoppeld. In simulatie volgen bussen geselecteerde lijnvarianten en staan ze per halte acht seconden stil. Het tempo en aantal ritten zijn illustratief.

### Verkeer, landschap en bebouwing

De [snelheden en intensiteiten van NDW](https://opendata.ndw.nu/snelheden_en_intensiteiten_meetgegevens.xml.gz) worden iedere minuut bijgewerkt. De [meetlocaties](https://opendata.ndw.nu/snelheden_en_intensiteiten_configuratie_meetlocaties.xml.gz) zijn op rijrichting, afstand en wegnummer gekoppeld aan 45 A-wegen. Het paneel toont metingen in de buurt. De overzichtskaart houdt een neutrale wegkleur. Bij inzoomen beïnvloeden metingen het gesimuleerde aantal voertuigen en hun snelheid. Afstandscontrole binnen de rijstrook en een controle op overlappende voertuigen beperken botsingen. De snelheid per meetpunt is het gemiddelde van de geldige rijstrooksnelheden gewogen naar [verkeersintensiteit](https://docs.ndw.nu/handleidingen/DEXTER/intensiteiten-en-snelheden/). De autootjes verbeelden snelheid en drukte. Op aansluitende wegdelen rijden ze door, ook bij het invoegen. Bij ontbrekende metingen wordt gesimuleerd. Het wegennet kan bij een overgang naar een lokale weg ophouden.

De 143 regionale kaartbestanden bevatten samen 39.339 vakken met 7.800.731 gebouwvormen, plus onder meer wegen, parken, velden, parkeerterreinen en bos. Dichtbij komen gevels, bomen en tuinen in beeld. De kaart gebruikt waar beschikbaar perceelvormen voor tuinen. Daarbuiten schat ze de ruimte tot aan buurpanden en wegen. De groene invulling van woonblokken is gestileerd. Op bekende parkeerterreinen passen vakken binnen de contour. Gemiddeld is de helft bezet. Bij uitzoomen blijven vereenvoudigde gebouwen zichtbaar tot de landelijke overzichtsschaal het overneemt.

Daarnaast staan in [kaart/bouw.js](../kaart/bouw.js) ruim 85.000 koppelingen met grote gebouwen in 75 stadsgebieden, waaronder scholen, bibliotheken, stadhuizen, ziekenhuizen en zwembaden. De laag is afgeleid van [3DBAG LoD1.3](https://docs.3dbag.nl/nl/delivery/webservices/) van de 3D geoinformation research group en 3DGI ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.nl)). De gebouwvormen zijn per kaartvak gekoppeld, vereenvoudigd en afgerond. Het model behoudt meerdere dakhoogten, uitsparingen en binnenplaatsen waar deze in de bron staan. Los gemodelleerde herkenningspunten krijgen voorrang. Functies volgen uit kaartgegevens en kunnen ook op een deel van een gebouw slaan. Entrees, gevelmaterialen en dakdetails zijn een artistieke invulling. Probeer **2e Daltonschool**, **Bibliotheek Hoograven** en **Zwembad de Krommerijn**.

[Recreatieterreinen](../data/recreatie.gz) gebruiken de huisjes van Bospark Ede op de plek van kleine gebouwen binnen vakantieparken. Het bijzondere chalet aan de vijver in Ede houdt zijn eigen model. Op campings staan campers, caravans en tenten. Bij voldoende ingetekende kampeerplekken gebruikt de kaart die als uitgangspunt. Elders bepaalt de simulatie de indeling aan de hand van de terreingrens en de vrije ruimte. Die invulling zegt niets over de werkelijke bezetting of beschikbaarheid. Zoek bijvoorbeeld op **Landal Rabbit Hill**, **Landal Coldenhove**, **Camping De Wildhoeve** of **Kampeerplek**.

De erfgoedlijst bevat 4.571 locaties uit kaartgegevens, waaronder 49 kazernelocaties. Kastelen, landhuizen, musea, kerken, molens en kazernes gebruiken herbruikbare bouwdelen. De selectie en de herkenning van bouwtypen zijn deels automatisch. Lokale details zijn onder meer gebaseerd op [de parkplattegrond van Bospark Ede](https://www.topparken.nl/vakantieparken/bospark-ede/plattegrond), de [BAG](https://api.pdok.nl/kadaster/bag/ogc/v2/), [BRK](https://api.pdok.nl/kadaster/brk-kadastrale-kaart/ogc/v1/) en luchtfoto’s via PDOK, [Park Randenbroek](https://monumentenregister.cultureelerfgoed.nl/complexen/529188) en [de gemeente Amersfoort](https://www.amersfoort.nl/ro-online/NL.IMRO.0307.BP00081-0201/t_NL.IMRO.0307.BP00081-0201.html). De gevels, tuinmeubels, beplanting en andere details zijn artistieke invullingen. De luchtfoto’s zelf zitten niet in de bundel.

### Reliëf, water en oude steden

Het maaiveld is afgeleid van [AHN4 DTM](https://www.ahn.nl/dataroom) via de openbare WCS. De kaart gebruikt een vereenvoudigd raster van 80 meter en in geselecteerde duinvakken 20 meter. Zoek **Duinen bij Castricum**, **Strand en duinen**, **Binnenduin Schoorl**, **Veluwe Posbank**, **Utrechtse Heuvelrug** of **Zuid-Limburg**. Het detail zit in de 3D-weergave. De laagste gebieden, de aparte kernkaart van Amersfoort en het zwembadterrein zijn afgevlakt. De kaart is ongeschikt voor hoogte- of waterstandsmetingen.

De OSM-wateroppervlakken volgen de ingetekende oevers en sparen eilanden uit. Voor ontbrekende vlakken gebruikt de kaart breedtegegevens of schattingen uit naam en soort waterweg. Het landelijke overzicht blijft vereenvoudigd. Vergelijk **Barneveldsche Beek**, **Amsterdam-Rijnkanaal Tiel** en **Waal Tiel**. De kaart bevat tevens 3.182 turbineposities uit OSM.

[Beschermde stads- en dorpsgezichten](https://services.rce.geovoorziening.nl/rce/wfs?service=WFS&request=GetCapabilities) van de Rijksdienst voor het Cultureel Erfgoed, aangevuld met plaatselijke zones, bepalen de bouwstijl. Voor 23 vestingplaatsen zijn delen van de wallen afgeleid van de oevers. De hoogte en het profiel van die wallen zijn gestileerd. Voorbeelden zijn **Naarden**, **Bourtange** en **Heusden**. Zie ook [Oude Hollandse Waterlinie](https://oudehollandsewaterlinie.nl/steden/). De landelijke gebouwselectie gebruikt onder andere bouwjaar, gebruik en dakvorm voor zover bekend. De meeste panden komen uit herbruikbare modellen en zijn niet afzonderlijk gereconstrueerd.

Probeer **Herengracht Amsterdam**, **De Dam Amsterdam**, **Beurs van Berlage**, **Thorn**, **Giethoorn** en **Zaanse Schans**. Lokale modellen zijn onder meer geïnspireerd op [het Paleis op de Dam](https://www.paleisamsterdam.nl/dakrenovatie/), Street View aan de [Stadsring](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=52.152336,5.387221&heading=194&pitch=9&fov=100) en [bij Initium](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=52.155747,5.396766&heading=129&pitch=9&fov=100), de [faciliteiten van Bospark Ede](https://www.topparken.nl/vakantieparken/bospark-ede/faciliteiten) en de officiële plattegrond. Je vindt de aangepaste locaties onder **Stadsring 167**, **Initium**, **Bospark Ede restaurant** en **Bospark Ede zwembad**.

### Nationale parken, dieren en de stad

De laag `omgeving.gz` bevat onder meer beschermde gebieden, campings, metrolijnen en de rietvelden, moerassen en waterpartijen bij de [Oostvaardersplassen](https://www.staatsbosbeheer.nl/uit-in-de-natuur/locaties/oostvaardersplassen). De parkgrens bepaalt per kaartvak de vegetatiedichtheid. Dieren lopen rond en rusten of grazen af en toe. Vogels vliegen in kleine groepen boven moerasland en cirkelen boven bos en heide. De locaties en aantallen zijn gesimuleerd. Er zijn geen waarnemingen van individuele dieren gebruikt. De kaart kiest plekken in geschikte vegetatie en op als weiland gekarteerde percelen. Meestal is onbekend welke dieren op een specifiek perceel lopen. Op rustige wegen en parkpaden zie je extra fietsers en wandelaars.

Zoek in **Verkennen** op **Vogels Oostvaardersplassen**, **Edelherten**, **Wolf De Hoge Veluwe**, **Wild zwijn**, **Vos De Hoge Veluwe**, **Reeën**, **Koeienweide**, **Schapenweide** of **Paardenweide**. Voor Amsterdam zijn er onder meer **Damrak Amsterdam**, **IJ Amsterdam Centraal** en **Amsterdam UMC**. De Bijenkorf en de vleugels van het AMC gebruiken lokale afmetingen uit OpenStreetMap. Gevels, het dak en de entree zijn interpretaties in miniatuurstijl. De locatie en de omgeving zijn vergeleken met de luchtfoto van PDOK.

De volgende haltes staan in het informatiepaneel. Metro's worden alleen getoond bij een overeenkomst met een bovengronds spoor. Bij ontbrekende kaartgegevens of bij een tunnelmond kan het voertuig daardoor even uit beeld blijven.

## Op straat, op het water en in de lucht

De instellingen bevatten schakelaars voor fietsers en wandelaars, schepen, pleziervaart en vliegtuigen. Treinen, bus, tram, metro en auto’s staan altijd aan. De zichtbaarheid van individuele voertuigen hangt af van zoomniveau, dienstregeling en beschikbare gegevens. Winkelstraten zijn drukker dan voetpaden en krijgen geen gesimuleerde auto's. Fietsers gebruiken fietspaden. Een controle op afstand en rijrichting geeft een bus voorrang. De verkeersdeelnemers zijn illustratief en volgen wegdelen, zonder volledige verkeersregeling of garantie tegen overlap. Bij korte bruggen zoekt de kaart aan weerszijden een aansluitende weg en verplaatst zo het begin en einde van de rit. Aan een route-einde of bij een conflict kan een model nog tijdelijk verdwijnen.

- [Open Waters AIS](https://openwaters.io/ais/) levert via de [vessel-API](https://openwaters.io/api/ais/) elke minuut een momentopname van de schepen die in het afgelopen kwartier in en rond Nederland zijn gezien. Vink **Schepen in Nederland** aan en zoek bijvoorbeeld **IJ Amsterdam Centraal** of **Waal Tiel**. Bij een camera-afstand van 2.800 meter verdwijnen schepen. De modellen gebruiken 90% van de bruikbare AIS-maten, met een schatting bij ontbrekende of onwaarschijnlijke waarden. Buiten het lokale Eemgebied toetst de kaart de romp aan de beschikbare watervlakken en kiest zo mogelijk een ligplaats parallel aan de oever. Bij ontbrekende oeverdata kunnen schepen wegvallen. Niet ieder vaartuig zendt AIS uit en de ontvangst verschilt per gebied. De kaart toont de door Open Waters meegestuurde bronvermeldingen in het paneel. Afgemeerde schepen kunnen naar een nabijgelegen ligplaats worden verplaatst. De casco’s zijn generiek. Een sloep of een schip op een vaste ligplaats zonder meetgegevens blijft een decoratief model.
- [The OpenSky Network](https://opensky-network.org/) levert bij ingeschakelde vluchtgegevens elke 30 seconden posities voor de omgeving. Het [anonieme quotum](https://openskynetwork.github.io/opensky-api/rest.html) is beperkt. De app rekent tussen berichten kort door op basis van koers en grondsnelheid. Het getal in de instellingen betreft de ruimere regio. Alleen een toestel boven het kaartvlak is te volgen. De getoonde hoogtemaat is die van de meting, de verticale afstand van het 3D-model is verkleind.
- Beide bronnen gebruiken de extensie zonder persoonlijke sleutel en verversen alleen als de pagina zichtbaar is. Controleer voor ander dan persoonlijk gebruik de gebruiksvoorwaarden van de gegevensleveranciers.

## Data en ontwikkeling

De afgeleide [kaartdatabase](../data/amersfoort.json) en [gebouweninventaris](../data/amersfoort-gebouwen.json) zijn beschikbaar onder de [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Kaartgegevens © [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright), uit het [Geofabrik-extract Utrecht](https://download.geofabrik.de/europe/netherlands/utrecht/) van 16 december 2026. De kaart gebruikt lokale meters ten opzichte van 52,154° N en 5,387° O. Voor 35.319 van de 36.287 gebouwvormen zijn de dakhoogte en de indeling in platte en schuine daken afgeleid uit de [3D Basisvoorziening van het Kadaster](https://data.overheid.nl/dataset/80592-3d-basisvoorziening) onder [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.nl). De bron is Hoogtestatistieken gebouwen 2025 via PDOK. De koppeling is gemaakt met de kortste afstand tot de BAG-vorm en een controle op het oppervlak. Van schuine daken is de nokhoogte benaderd. De overige hoogtes zijn schattingen. De laatste twee waarden per record in `blocks` zijn hoogte in meters en, indien bepaald, daktype (0 vlak, 1 hellend, 2 hellend voor oudere panden).

De kaart is een gestileerde miniatuur. Gebouwen volgen vereenvoudigde contouren met herbruikbare gevels. Het stationsgebouw, de Onze Lieve Vrouwetoren en de Koppelpoort zijn afzonderlijk gemodelleerd. Sporen, perrons, bruggen, groen en de kleurstelling van het materieel zijn benaderingen. Het voertuigtype staat niet voor de daadwerkelijke materieelinzet op een rit.

De afgeleide landelijke [kaartdelen](../kaart/), [perrons](../data/perrons.json) en het [landelijke netwerk](../data/netwerk.json) zijn eveneens beschikbaar onder de ODbL 1.0. Kaartgegevens © [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright), uit [Geofabrik Nederland](https://download.geofabrik.de/europe/netherlands.html) van 16 december 2026. Ook de aanvullende OSM-lagen voor oevers, waterbreedtes, bos, duinen, gebouwen en turbines vallen onder ODbL 1.0. De kustlijn komt uit OpenStreetMap. Landgrenzen en het IJsselmeer zijn afgeleid van [Natural Earth](https://www.naturalearthdata.com/).

## Modellen en referenties

De kaart voegt [31 afzonderlijk uitgewerkte herkenningspunten](../src/attractions.js) toe. Kerken, paleizen en stations gebruiken gedeelde bouwdelen, aangevuld met herkenbare vormen zoals de lantaarn van de [Domtoren](https://erfgoed.utrecht.nl/verhalen/domtoren) en het golvende dak van [Utrecht Centraal](https://mijnstation.nl/nl/utrecht/over-dit-station/architectuur/). Andere referenties zijn [Raadhuis Hilversum](https://www.dudokarchitectuurcentrum.nl/architectuur/over-dudok/raadhuis-hilversum/), [Paleis Het Loo](https://mijngelderland.nl/inhoud/routes/geheugen-van-apeldoorn/paleis-het-loo), [de Eusebiuskerk](https://eusebius.nl/evenement/experience-slag-om-arnhem/), [Theater Agora](https://www.architectuur.org/bouwwerk/490/Theater_Agora.html) en [Kunstlinie in Almere](https://www.dearchitect.nl/127715/schouwburg-en-kunstencentrum-in-almere-door-sanaa).

De 44 modellen in [Nederland3D.blend](../models/Nederland3D.blend) zijn bewerkbaar in Blender 5.3. De overige onderdelen van het station, de Koppelpoort en de viaducten staan in [landmarks.js](../src/landmarks.js) en [world.js](../src/world.js). Voor de compositie zijn onder andere de [PDOK-luchtfoto's](https://www.pdok.nl/introductie/-/article/luchtfoto-pdok), het [Stationsplein vanuit de lucht](https://www.aerophotostock.com/media/019127b4-07f0-7a1f-8d00-2865f307a820-amersfoort-station-amersfoort-centraal-luchtfoto-met-het-stati), de [Koppelpoort en Volmolen](https://www.dekatoendrukkerij.nl/volmolen), [U-OV-bussen](https://werkenbijkeolis.nl/bussen-u-ov) en de [Valleilijn](https://www.keolis.com/newsroom/communiques-de-presse/keolis-remporte-un-contrat-ferroviaire-aux-pays-bas/) bekeken. De externe foto's zijn alleen als referentie gebruikt.

Aanvullende referenties voor de binnenstad zijn de [Sint-Joriskerk](https://gildeamersfoort.nl/op-afspraak/monumenten/joriskerk/), [Theater De Flint](https://www.architectuur.org/bouwwerk/946/Theater_De_Flint.html), de [Kamperbinnenpoort](https://www.vvvamersfoort.nl/nl/locaties/1590/kamperbinnenpoort), [Monnikendam](https://www.tijdvooramersfoort.nl/nl/locaties/334923794/de-monnikendam), de [beschrijving van de binnenstad door de gemeente](https://www.amersfoort.nl/ro-online/NL.IMRO.0307.BP00071-0201/t_NL.IMRO.0307.BP00071-0201.html), het [Zusterhuis](https://zusterhuisamersfoort.nl/) en [De Observant](https://observant.nl/vergaderruimte-amersfoort/kapelzaal/).

### Hergebruik voor andere steden

- [atelier.py](../models/atelier.py) en [architectuur.py](../models/architectuur.py) maken onder meer zeven woningvarianten, entrees, poorten, een klokkentoren, een kerkschip en een kloostervleugel. [architecture.js](../src/architecture.js) combineert de onderdelen in lokale meters.
- [world.js](../src/world.js) kiest woningen en kantoren aan de hand van maat, dak en ligging. [facades.js](../src/facades.js) tekent onder meer baksteenvoegen, glas en kozijnen. Voor slechts 12 gebouwvormen is een bruikbare materiaalvermelding gekoppeld. De meeste gevelmaterialen en kleuren zijn dus schattingen.
- De inventaris bevat de naam van de stad, het centrumgebied `historicCentre` (x, z, straal), voorbeelden met camerastandpunten en een lijst `places`. Een plek heeft een naam, bouwtype, middelpunt (x naar het oosten, z naar het zuiden), lengte en breedte in meters en draaihoek in radialen. Met `featured` komt een plek bovenaan. Een optionele `camera` bevat x, z, afstand, draaihoek en elevatie.
- De indices in `replace` en `surfaces` verwijzen naar de lijst `blocks` van dezelfde kaartversie. Werk deze verwijzingen bij als de kaartgegevens veranderen. Voor een volgende stad zijn ook nieuwe kaartgegevens, routes, camerastandpunten en een eigen bronselectie nodig.

[straat.py](../models/straat.py) bevat de modellen voor wandelaars, fietsen, schepen en de luchtvaart. De benen bewegen tijdens het lopen en trappen. [district.js](../src/district.js) bouwt de grote panden, winkels, tuinen en sportvelden. [streetlife.js](../src/streetlife.js) koppelt de modellen aan de kaart en [buses.js](../src/buses.js) verzorgt de beweging op buslijnen.

### Kaartlagen opnieuw opbouwen

De bronbestanden voor het bijwerken van de lokale kaart zijn alleen nodig voor de ontwikkelaar. De toepassing gebruikt de meegeleverde compacte pakketten. De percelen in `kaart/tuin` zijn per vierkant van 40 km opgeslagen. De browser pakt per bekeken vierkante kilometer de geometrie uit. De mapversie bewaart maximaal acht geladen perceelpakketten en 64 uitgepakte perceelvakken in het geheugen.

Voor nieuwe perceelvormen zijn Python 3, requests, NumPy, Shapely 2 en pyproj nodig. Voer `python tools/kadaster.py /pad/naar/tijdelijk/perceel.deflate --download` uit met een bestaande tijdelijke map. Laat `--download` weg om de lokale bron opnieuw te verwerken. Het script selecteert enkelvoudige percelen van 42 tot 4.500 m², vereenvoudigt de contour en rondt coördinaten af op 12,5 cm. Neem de gegenereerde map `tuin` met index over in `kaart` en voer de build opnieuw uit. De pakketten bevatten uitsluitend geometrie. Voor `tools/buurt.py` zijn de kaartbestanden `blocks.bin` en `cells.json` in de tijdelijke map of de submap `nl2` nodig, plus de eerder gemaakte oeverlaag.

De afgeleide [buslijnen](../data/buslijnen.json) komen uit [OVapi GTFS Nederland](https://gtfs.ovapi.nl/nl/gtfs-nl.zip), versie 9778 vanaf 16 december 2026. De lijnvormen vallen onder [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), de gebruikte rit- en routevelden onder CC0 volgens het bestand met licenties van de uitgever. De bundel bevat 135 lokale lijnvarianten en 5.313 ritcodes. Voor [Nederland](../data/ov.json.gz) zijn 10.901 lijnvarianten en 432.980 ritcodes uit dezelfde bron opgenomen. Voor 8.300 busvarianten zijn er 148.174 verwijzingen naar 42.061 halteposities uit dezelfde dienstregeling. Deze koppelingen kunnen bij de volgende dienstregeling wijzigen.

Voor het bijwerken van deze lagen zijn Python 3, Shapely 2, requests, SciPy en osmium nodig. Pak het GTFS-archief eerst uit. Gebruik voor de overige lagen de bij de basiskaart passende versie van het Utrechtse extract. Het tweede script verrijkt de bestaande kaart en verwijdert onder meer eerder gegenereerde bomen op sportvelden en sporen.

```sh
python tools/buslijnen.py /pad/naar/uitgepakte-gtfs
python tools/stadskaart.py /pad/naar/utrecht.osm.pbf
npm run build
npm test
```

De aanvullende gebouwscripts gebruiken ook pyproj, NumPy, Shapely 2.1, requests en osmium. Zet voor de recreatie- en voorzieningenlagen hetzelfde Nederlandse PBF-bestand als `nederland.pbf` in de tijdelijke map. Bewaar daar ook `blocks.bin`, `houses.ndjson` en `features.ndjson`. Voer de scripts in volgorde uit. `fauna.py` vult de natuurlaag aan en `centrum.py` voegt gecontroleerde contouren toe aan `kaart/leven.js`.

Het bestand `kaart/objecten.js` bevat per kilometertegel gecomprimeerde OpenStreetMap-gegevens, waaronder pleinen, dierenverblijven, forten, dijken, atletiekbanen en vliegvelden. De landelijke treinbundel `data/treinritten.gz` gebruikt dezelfde OVapi GTFS-bron als de buslijnen, met 7.852 ritnummers en 421 lijnvormen in deze versie. Dienstregeling en lijnvoering zijn momentopnamen. Gebruik voor `tools/treinritten.py` de uitgepakte GTFS-bestanden routes, trips, stops, calendar_dates, stop_times en shapes in de tijdelijke map met namen zoals `gtfs-routes.csv` en `gtfs-stop_times.csv`. De extra kaartgenerator gebruikt ook NetworkX.

Voor de schetsmatige buurlanden gebruikt `tools/grensland.py` ook `ne_urban_areas.geojson`, `ne_roads.geojson` en `ne_rivers_lake_centerlines.geojson` in de tijdelijke map. Gebruik de gelijknamige bestanden met prefix `ne_10m_` uit [Natural Earth Vector](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson) en vervang bij het opslaan dat voorvoegsel door `ne_`. De scripts `verrijkbron.py` en `verrijk.py` maken het lokale pakket `kaart/buurt.js` met aanvullende OpenStreetMap-objecten, parken en verkeersregels.

Voor het opnieuw maken van de landelijke kaart heb je daarnaast het volledige Nederlandse OSM-extract en een ruime tijdelijke map buiten de repository nodig. Bewaar [countries.geojson](https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson) en [de meren van Natural Earth](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_lakes.geojson) als `countries.geojson` en `ne_lakes.geojson` in die map. Voer de opdrachten vanuit de projectmap uit. De meegeleverde data volstaan voor een gewone build. Maak de tijdelijke map vooraf aan. Bewaar hierin ook de uitgepakte lijst uit het veld `payload` van NS `/reisinformatie-api/api/v2/stations` als `stations.json` en de gecomprimeerde NDW-meetlocaties als `meetlocaties.xml.gz`. Gebruik voor deze generatie dezelfde bronversies en controleer bij updates de verwijzingen naar plaatselijke gebouwen.

```sh
python tools/regio.py /pad/naar/netherlands-latest.osm.pbf /pad/naar/tijdelijk
python tools/tiles.py /pad/naar/tijdelijk lines houses join
python tools/perrons.py /pad/naar/netherlands-latest.osm.pbf
python tools/buslijnen.py /pad/naar/uitgepakte-gtfs --nl
python tools/bushaltes.py /pad/naar/uitgepakte-gtfs
python tools/buswegen.py /pad/naar/tijdelijk/features.ndjson
python tools/zoekindex.py /pad/naar/netherlands-latest.osm.pbf
python tools/haltes.py /pad/naar/uitgepakte-gtfs/stops.txt /pad/naar/tijdelijk/stations.json
python tools/stationsporen.py /pad/naar/tijdelijk/details.ndjson
python tools/meters.py /pad/naar/tijdelijk/meetlocaties.xml.gz
python tools/erfgoed.py /pad/naar/tijdelijk
python tools/gebieden.py /pad/naar/tijdelijk/nederland.pbf
python tools/weides.py /pad/naar/tijdelijk
python tools/natuur.py /pad/naar/tijdelijk
python tools/kampeerdata.py /pad/naar/tijdelijk/nederland.pbf
python tools/recreatie.py /pad/naar/tijdelijk
python tools/voorzieningen.py /pad/naar/tijdelijk/nederland.pbf
python tools/verrijkbron.py /pad/naar/tijdelijk/nederland.pbf
python tools/verrijk.py /pad/naar/tijdelijk
python tools/grensland.py /pad/naar/tijdelijk
python tools/stadsdaken.py /pad/naar/tijdelijk
python tools/stadspanden.py /pad/naar/tijdelijk
python tools/bouwlagen.py /pad/naar/tijdelijk
python tools/fauna.py /pad/naar/tijdelijk
python tools/landleven.py /pad/naar/tijdelijk/nederland.pbf
python tools/schoolgebouwen.py /pad/naar/tijdelijk
python tools/voorzieningenkaart.py /pad/naar/tijdelijk
python tools/centrum.py /pad/naar/tijdelijk
python tools/parken.py /pad/naar/utrecht.osm.pbf
python tools/horizon.py /pad/naar/tijdelijk
npm run build
npm test
```

De uitbreiding gebruikt dezelfde GTFS-uitgave voor de vertrekpatronen van bussen en veren. De bootposities op basis van deze tijden zijn schattingen. De kaart houdt deze apart van AIS-metingen. Voor de volgende stappen heb je ook numpy, pyproj en tifffile nodig. Bewaar het landelijke extract als `nederland.pbf` in dezelfde tijdelijke map als `places-nl.json` en bewaar de [RCE-gegevens in WGS84](https://services.rce.geovoorziening.nl/rce/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=rce:Townscapes&srsName=EPSG:4326&outputFormat=application/json) als `rce.json`. De hoogtescripts bewaren de gedownloade rasterdelen in de tijdelijke map. Controleer bij andere bronversies of de landgrens, gebouwindices en routeverwijzingen nog aansluiten.

```sh
python tools/dienstregeling.py /pad/naar/uitgepakte-gtfs
python tools/panden.py /pad/naar/tijdelijk/nederland.pbf
python tools/vestingbron.py /pad/naar/tijdelijk
python tools/stadskernen.py /pad/naar/tijdelijk
python tools/turbines.py /pad/naar/tijdelijk/nederland.pbf
python tools/bos.py /pad/naar/tijdelijk/nederland.pbf
python tools/waterlopen.py /pad/naar/tijdelijk/nederland.pbf
python tools/oevers.py /pad/naar/tijdelijk/nederland.pbf
python tools/oeverkaart.py /pad/naar/tijdelijk/oevers.jsonl
python tools/relief.py /pad/naar/tijdelijk
python tools/kust.py /pad/naar/tijdelijk/nederland.pbf
python tools/duinen.py /pad/naar/tijdelijk
python tools/duinhoogte.py /pad/naar/tijdelijk
python tools/vrijetijdbron.py /pad/naar/tijdelijk/nederland.pbf
python tools/ervenbron.py /pad/naar/tijdelijk/nederland.pbf
python tools/padennet.py /pad/naar/tijdelijk
python tools/weideleven.py /pad/naar/tijdelijk
python tools/stallen.py /pad/naar/tijdelijk
python tools/autoterreinen.py /pad/naar/tijdelijk
python tools/attracties.py /pad/naar/tijdelijk
python tools/buitensport.py /pad/naar/tijdelijk
python tools/waterpret.py /pad/naar/tijdelijk
python tools/buiten.py /pad/naar/tijdelijk
python tools/streekbron.py /pad/naar/tijdelijk/nederland.pbf
python tools/omgevingsbron.py /pad/naar/tijdelijk/nederland.pbf
python tools/streek.py /pad/naar/tijdelijk
python tools/buurt.py /pad/naar/tijdelijk
python tools/objectbron.py /pad/naar/tijdelijk/nederland.pbf
python tools/verblijvenbron.py /pad/naar/tijdelijk/nederland.pbf
python tools/objecten.py /pad/naar/tijdelijk
python tools/parkbron.py /pad/naar/tijdelijk/nederland.pbf
python tools/zorgbron.py /pad/naar/tijdelijk
python tools/parkmetingen.py /pad/naar/tijdelijk
python tools/parkdetails.py /pad/naar/tijdelijk
python tools/treinritten.py /pad/naar/tijdelijk
npm run build
npm test
```

[De buitenlaag](../kaart/buiten.js) gebruikt dezelfde kilometertegels als de basiskaart. Voer de scripts uit vanuit de hoofdmap. Voor het samenvoegen zijn ook de eerder opgebouwde bestanden `blocks.bin`, `cells.json`, `landleven.jsonl`, `data/omgeving.gz` en `data/oevers.gz` nodig. Het hulpscript `ingangen.py` verzamelt desgewenst ingangspunten voor handmatige controle van de parkentrees.

### Wijzigingen controleren

Na wijzigingen in Blender kun je het bestand opnieuw exporteren. Bewerk de mesh in Edit Mode, houd de objectnamen en oorsprong intact en gebruik de weergavekleur van het materiaal. Het script gebruikt lokale meshcoördinaten en geen niet-toegepaste modifiers of objecttransformaties. Voer vanuit de projectmap de volgende opdrachten uit met Blender op het zoekpad.

```sh
blender --background models/Nederland3D.blend --python-exit-code 1 --python models/export.py
npm run build
```

[atelier.py](../models/atelier.py) genereert de oorspronkelijke modellen vanuit Blender Python. Het uitvoeren daarvan **overschrijft** het bewerkte Blender-bestand en de geëxporteerde geometrie. Bewaar eigen wijzigingen eerst apart.

Gebruik voor ontwikkeling Node.js 24 met npm. Voer `npm ci` uit en daarna `npm run build` om de vier HTML-bestanden en de mappen `live-kaart` en `sim-kaart` te maken. Voer vervolgens `npm test` uit om de koppeling met de kaart, de geometrie, gebundelde data en verkeersverwerking te controleren. De bundel bevat de licenties van Three.js, fflate en Nunito. Wijzigingen in de extensie vereisen opnieuw laden via het extensiemenu.

### Uitzichtpunten en watertorens

Open **Verkennen** en zoek bijvoorbeeld op `Watertoren Amersfoort`, `De Kaap` of `Uitkijktoren Woldberg`. De hoogte in de naam van een zoekresultaat is de hoogte boven het plaatselijke maaiveld. **ca.** geeft een schatting aan. Het uitkijkplatform kan lager liggen dan de top. De modellen zijn gestileerd. Een uitzichtpunt zonder toren krijgt waar ruimte is een lage balustrade met een panoramatafel op terreinhoogte. De kaart geeft geen informatie over toegankelijkheid.

De positie en beschikbare afmetingen komen van [OpenStreetMap-bijdragers](https://www.openstreetmap.org/copyright). Aanvullende bronnen zijn [Uitkijktorens.nl](https://uitkijktorens.nl/uitkijktorens/), de [lijst van watertorens in Nederland](https://nl.wikipedia.org/wiki/Lijst_van_watertorens_in_Nederland) en [3DBAG van TU Delft en 3DGI](https://docs.3dbag.nl/nl/schema/attributes/). Voor 3DBAG trekt de generator het maaiveld af van de maximale dakhoogte. Zonder bronhoogte gebruikt hij het type en waar beschikbaar de breedte van de toren.

Bij een aantal locaties is de hoogte apart gecontroleerd. De [Poldertoren in Emmeloord](https://zoek.officielebekendmakingen.nl/blg-216282.pdf#page=239) is 65,3 meter hoog. Het model heeft een open klokkenverdieping en een [verguld scheepje als windwijzer](https://www.flevolanderfgoed.nl/home/windwijzers/noordoostpolder-6/emmeloord-5/windwijzer.html). De toren op de stuifwal van [Herperduin](https://www.exploremaashorst.nl/locaties-overzicht/2554395139/uitkijktoren-herperduin) is zelf 24 meter hoog en de [Belvedère in Bakkeveen](https://www.friesland.nl/nl/locaties/1559039886/uitkijktoren-bakkeveen) 23 meter. Voor de watertorens zijn onder meer gegevens gebruikt van het [Rijksmonumentenregister over Tuk](https://monumentenregister.cultureelerfgoed.nl/monumenten/508646), [Open Monumentendag over Werkhoven](https://waterliniemuseum.nl/wp-content/uploads/2018/08/Boekje-OMD-Kromme-Rijnstreek-2018.pdf#page=6), [Proef Wageningen](https://www.proefwageningen.nl/nl/locaties/1663933559/watertoren), [Visit Twente over Olst](https://www.visittwente.nl/routes-Twente/882/sallandroute/), [Wandelen in Oosterbeek](https://www.wandeleninoosterbeek.nl/wandelroutes/wandeling__wandeling_hoog_en_laag) en [Wikimedia Commons over Hoorn op Terschelling](https://commons.wikimedia.org/wiki/File:Watertoren_Hoorn,_Terschelling.jpg).

### Verkeer en dieren op het platteland

Auto’s en fietsen hebben afzonderlijke rijrichtingen. De simulatie gebruikt de gekoppelde eenrichtingsregels en fietsuitzonderingen uit OpenStreetMap. Op een weg in twee richtingen vertrekken bij twee of meer deelnemers de eerste twee in tegengestelde richting. De onderlinge afstanden verschillen en blijven bij herladen van dezelfde tegel herkenbaar. Doodlopende zijtakken trekken minder verkeer aan. Een weg die op een tegelrand eindigt kan op de volgende tegel doorlopen.

In bos en op de hei verschijnen kleine groepen dieren. De kaart gebruikt de terreintypen en [Natura 2000-grenzen van de RVO](https://api.pdok.nl/rvo/natura2000/ogc/v1/collections/natura2000). Voorbeelden zijn [reeën](https://www.natuurmonumenten.nl/dieren/ree) in bosranden, edelherten op de Veluwe en in de Oostvaardersplassen en wilde zwijnen op de Veluwe en in de Meinweg. Dit zijn gesimuleerde groepen op geschikte plekken. Ze geven geen werkelijke waarnemingen of populatieaantallen weer.

De gewone build leest de lokale bestanden `data/rijrichting.json`, `data/torens.json` en `data/wildgebieden.json`. Vernieuw de rijrichtingen na een nieuwe indeling van de kaarttegels, omdat de koppeling de volgorde van de oorspronkelijke wegen gebruikt. Gebruik een bestaande werkmap buiten Git en hetzelfde landelijke OSM-bestand als voor de kaart. De onderstaande gegevensvoorbereiding vereist Python met osmium, Shapely 2, NumPy, requests en beautifulsoup4 en gebruikt internet voor de aanvullende bronnen.

```sh
python tools/torenverkeer.py /pad/naar/nederland.pbf /pad/naar/werkmap
python tools/rijrichting.py /pad/naar/werkmap
python tools/torens.py /pad/naar/werkmap
python tools/wildgebieden.py /pad/naar/werkmap
```

### Gebouwen en natuurgebieden

De kaart gebruikt beschikbare hoogtes en bouwlagen van OpenStreetMap. Voor grote panden zonder deze gegevens schat de kaart de hoogte op basis van het gebouwtype. Het aantal rijen ramen blijft dan een benadering. De landelijke monumentenindex koppelt punten uit het Rijksmonumentenregister aan gebouwen in de buurt. Een complex kan uit meerdere gebouwen bestaan. De gemeentehuizen omvatten ook historische raadhuizen.

De modellen van het stadhuis en het Sint Pieters en Bloklands Gasthuis in Amersfoort en van Fort Pampus gebruiken dakvlakken uit [3DBAG](https://3dbag.nl/) van TU Delft en 3DGI. De geveldetails zijn gestileerd. De index gebruikt gegevens van de [Rijksdienst voor het Cultureel Erfgoed](https://monumentenregister.cultureelerfgoed.nl/). Het stadhuis heeft een BAG-contour via het Kadaster en PDOK. De aanvullende ligging en kenmerken van forten, windmolens en gebouwen komen uit OpenStreetMap. Ontbrekende turbineafmetingen worden geschat.

De aanvullende gegevens worden lokaal voorbereid. Gebruik voor alle bewerkingen dezelfde kaartuitsnede en dezelfde volgorde van gebouwen. De gewone HTML-build gebruikt de voorbereide bestanden uit `data` zonder deze downloads.

- Laat `tools/erfgoedbron.py` het Nederlandse osm.pbf-bestand omzetten naar `heritage.jsonl` in een werkmap buiten Git. Voer `tools/monumentbron.py`, `tools/monumenten.py` en `tools/kazematten.py` achtereenvolgens uit met die werkmap als argument.
- Geef `tools/bouwlagenindex.py` de map met `houses.ndjson` en `blocks.bin` van de kaartproductie.
- Geef `tools/wetland.py` de map met `gebieden.jsonl`. De dieren zijn simulaties op geschikte plekken binnen de kaart. De aantallen geven geen tellingen weer.


## Zoomen en beeldkwaliteit

Wijs met de muis een plek aan en scroll. Bij het volgen van een rit blijft de camera de rit volgen. Boven de horizon zoom je rond het midden van het beeld. Met **Instellingen → Beeld en licht → Beeldkwaliteit** kies je Zuinig, Standaard of Hoog. De keuze blijft in deze browser bewaard. Zuinig verlaagt de schermresolutie op schermen met een hoge pixeldichtheid en gebruikt lichtere schaduwen en minder verre bomen.

## Een rondvlucht maken

1. Open **Verkennen → Rondvlucht**. Kies het huidige uitzicht of een eerder opgeslagen favoriet en klik op **Toevoegen**.
2. Sluit Verkennen, verplaats de kaart en voeg een volgend uitzicht toe. Gebruik de pijlen om de volgorde te veranderen. Je kunt 2 tot 16 uitzichten combineren.
3. Kies 2 tot 90 seconden per traject. Klik op **Start vlucht**. Onderweg kun je de vlucht onderbreken, hervatten of stoppen. Zelf slepen of zoomen stopt de vlucht.
4. Met **Kopieer vluchtlink** deel je de camerastanden, de lichtstanden en de duur. De ontvanger ziet dus de gekozen locaties. Favorietnamen, Garmin-tracks en sleutels blijven buiten de link. De link opent de simulatie op GitHub Pages. Lokaal kun je het gedeelte vanaf het hekje achter de URL van je eigen kaart plakken.

## Een kaartfout vastleggen

Kies **Instellingen → Beeld en licht → Kopieer foutlocatie** en plak de tekst bij een melding. Je krijgt een link naar het uitzicht met daarnaast de kaartversie, het detailniveau en de weergave-instellingen. De knop verstuurt zelf niets.

Bij `npm run build` schrijft de landelijke controle het lokale rapport `doc/kaartcontrole.md`. De controle vergelijkt steekproeven op woningcontouren met brugdekken, zoekt tegenover elkaar liggende losse fietspadeinden op 2 tot 9 meter en toetst drie punten per tunnel aan de verkeersweergave. Een signaal is een aanleiding om de locatie te bekijken. De links verwijzen naar de gepubliceerde simulatie.

Voor nieuwe referentiebeelden kun je in een omgeving met Python, Playwright en Chrome `python tools/kaartbeelden.py` draaien. Geef eventueel een andere uitvoermap als argument om de bestaande beelden te bewaren. De controle opent lokaal de simulatie zonder internet met vast daglicht en een stilgezette simulatieklok.

## Binnensteden, buitengebied en kust

In **Verkennen** vind je onder meer Muurhuizen, Assen, het AFAS Theater, Antilopen, Batavia Stad, de Pier, De Slufter en het Aquaduct Veluwemeer. Zoom in voor de gevels, kaskappen, gewasrijen en dieren.

- De aanvullende panden en dakvlakken in de onderzochte stadscentra zijn afgeleid van [3DBAG](https://3dbag.nl/) van TU Delft en 3DGI ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). De [koepel in Leusden](https://www.nationalestaalprijs.nl/project/afas-dome) en [SkyView op de Pier](https://www.dutchwheels.com/en/portfolio/skyview-de-pier-scheveningen) hebben eigen, gestileerde modellen.
- De gewasgroepen komen uit [RVO BRP Gewaspercelen 2025 via PDOK](https://www.pdok.nl/-/brp-gewaspercelen-2025-definitief). De kaart vereenvoudigt percelen groter dan 1.200 m². Grasland is lichtgroen, mais donkergroen, graan goudgeel, aardappelen olijfgroen, bieten groen en uien grijsgroen. De kleuren tonen het geregistreerde gebruik in 2025. De plaatsing van vee, kippen en uitlopen is een simulatie.
- Winkels, tankstations, sportvoorzieningen, kassen, rustpunten, bezoekerscentra, havens en vogelkijkplekken volgen de beschikbare gegevens van [OpenStreetMap](https://www.openstreetmap.org/copyright). De koppeling aan gevels en de inrichting van terreinen zijn benaderingen. Vogelsoorten zijn gebiedsgebonden waar informatie beschikbaar is, bijvoorbeeld bij [De Slufter](https://www.npduinenvantexel.nl/4983/zien/de-slufter). Aantallen, vliegroutes, vissersboten en zeehonden zijn gesimuleerd.

Voor het bijwerken van de regionale kaartlaag gebruiken de scripts in `tools` dezelfde werkmap als argument. `centrumbron.py` en `centrumaanvulling.py` koppelen de gebouwmetingen aan de pandindex. `voorzieningenbron.py` en `voorzieningenindex.py` verwerken de Nederlandse OSM-uitvoer. `gewas.py` leest het BRP-bestand. `regiokaart.py` combineert de drie resultaten per vierkante kilometer in `kaart/regio.js`. De gewone build gebruikt dit voorbereide bestand en heeft geen verbinding met de brondiensten nodig.
