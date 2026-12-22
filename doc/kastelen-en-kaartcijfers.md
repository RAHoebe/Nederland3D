# Kastelen, visvijvers en kaartcijfers

## Kastelen verkennen

Bekijk [Doorwerth van dichtbij](beeld-en-beweging.md#meer-vaste-controlepunten) voor het metselwerk, het raamglas en de dakleien.

Zoek in **Verkennen** op de kasteelnaam. De plattegronden volgen de ligging van de gebouwen, binnenplaatsen, bruggen en grachten in de kaart en op de [luchtfoto’s van PDOK](https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?service=WMS&request=GetCapabilities). De hoogte, dakhelling, kleuren en geveldetails zijn visuele benaderingen. De fotolinks hieronder zijn referenties. De kaart tekent de modellen zelf en laadt geen foto's.

| Locatie | Herkenbare onderdelen in het model |
| --- | --- |
| [Kasteel Doorwerth](https://www.glk.nl/seven-castles-and-houses/doorwerth-castle) | De voorburcht met poort en vaste witte brugconstructie, de lagere galerij, rode luiken en de spits met bekroning. Zie ook het [zijaanzicht](https://www.wegvanwandelen.nl/wandelroute-weg-van-doorwerth-15-km/). |
| [Muiderslot](https://www.musement.com/us/amsterdam/amsterdam-castle-muiderslot-v/) | Vier ronde hoektorens, een poort met twee kleine torens en een open binnenplaats. |
| [Slot Loevestein](https://mijngelderland.nl/inhoud/specials/verbeelding-van-de-waal/tachtigjarige-oorlog-slot-loevestein) | Hoge zaalbouw met twee vierkante torens aan de gracht. |
| [Kasteel Ammersoyen](https://www.museum.nl/en/kasteel-ammersoyen/guided-tour/geheimen-van-het-gebouw-xl-rondleiding-kasteel-ammersoyen) | Vier brede, ongelijke hoektorens, een poort in het midden en een voorpoort aan de overkant. |
| [Kasteel Heeswijk](https://www.brabantserfgoed.nl/page/3300/kasteel-heeswijk) | Hoofdburcht rond het hof, lage galerij en voorburcht met poort. |
| [Kasteel Amerongen](https://www.uitmetkinderen.nl/locaties/kasteel-amerongen/) | Symmetrisch dubbelhuis, hoge vensters, twee evenwijdige kappen en een verhoogde entree. |
| [Kasteel Radboud](https://www.fijnuit.nl/3214/kasteel-radboud) | Twee vleugels, trapgevels en torens aan de rand van het water. |
| [Kasteel Doornenburg](https://www.de-waay.nl/de/umgebung/kasteel-doornenburg) | Ommuurde voorburcht met een afzonderlijk hoog hoofdgebouw. |

De modellen staan in `src/kastelen.js`. Elke locatie heeft één eigenaarstegel. De gebiedslaag onderdrukt daar overlappende standaardgebouwen. Houd de namen van de geometrieën uniek ten opzichte van de ingeladen stadsmodellen.

## Vissers

`python tools/visvijvers.py pad/naar/nederland.osm.pbf` vernieuwt `data/visvijvers.json` vanuit OpenStreetMap. Hiervoor zijn osmium en Shapely nodig. Alleen aangeduide hengelsportterreinen en herkenbare visvijvers komen in de selectie. Een losse visstek of viskwekerij is op zichzelf onvoldoende. Rond een benoemde vijver zonder ingetekende grens zoekt de kaart binnen 68 meter naar de werkelijke waterkant.

De plaatsing volgt de oever in de getekende kaart. Een visser heeft een droge plek nodig, met ruimte naast de stoel en water bij de dobber. De nieuwe stekken liggen minstens 13 meter uit elkaar. Per watercontour zijn er maximaal 12 extra vissers, per kaarttegel maximaal 32. In de winter en bij nacht vervalt deze extra drukte. De kaart geeft geen informatie over visrechten.

## Statistieken

`npm run build` laat `tools/statistieken.mjs` eerst alle regionale kaartpakketten lezen. De vier uitvoeringen krijgen dezelfde tellingen uit `data/statistieken.json`. Het openen van de tab vergt zo geen extra kaartdownloads. De zoekbalk doorzoekt alle onderwerpen en kent ook termen als *huisjes*, *pretparken* en *straatverlichting*.

- De telling van gebouwen combineert de landelijke basis met de afzonderlijke stadslaag van Amersfoort en de aanvullingen bij Hoevelaken. Het woonprofiel is een kenmerk van het pand in die bron. Eén pand kan meerdere woningen omvatten. Latere vervanging door een bijzonder model of bijgebouw kan afwijken van dit profiel.
- Een straatnaam telt eenmaal per plaats in de zoekindex. Wegdelen, paden en brugdelen zijn geometrieën. Een doorgaande route kan uit vele delen bestaan. Identieke bruggeometrieën op aangrenzende tegels tellen één keer.
- De telling van lantaarnpalen gebruikt de geregistreerde posities uit de lichtmastenlaag. Bij het tekenen kan de kaart dicht bij elkaar staande palen combineren of verlichting aanvullen.
- Bij dierentuinen telt de naam van het park met gemodelleerde verblijven. Bij attractieparken en visvijvers telt een identieke terreincontour maar één keer. Een terrein kan meerdere afzonderlijke vijvers bevatten.
- De categorieën beschrijven de kaartinhoud. Ze kunnen elkaar overlappen en de landelijke brondekking verschilt per onderwerp. Variabele bezoekersaantallen, verkeer, dieren en seizoenseffecten hebben geen vast landelijk totaal.
