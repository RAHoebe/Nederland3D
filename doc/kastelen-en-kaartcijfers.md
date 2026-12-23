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

`npm run build` laat `tools/statistieken.mjs` eerst alle regionale kaartpakketten lezen. De vier uitvoeringen krijgen dezelfde tellingen uit `data/statistieken.json` en `data/jaarreeksen.json`. Het openen van de tab vergt zo geen extra kaartdownloads. De zoekbalk doorzoekt alle onderwerpen en kent ook termen als *huisjes*, *pretparken* en *straatverlichting*.

- De telling van gebouwen combineert de landelijke basis met de afzonderlijke stadslaag van Amersfoort en de aanvullingen bij Hoevelaken. Het woonprofiel is een kenmerk van het pand in die bron. Eén pand kan meerdere woningen omvatten. Latere vervanging door een bijzonder model of bijgebouw kan afwijken van dit profiel.
- Een straatnaam telt eenmaal per plaats in de zoekindex. Wegdelen, paden en brugdelen zijn geometrieën. Een doorgaande route kan uit vele delen bestaan. Identieke bruggeometrieën op aangrenzende tegels tellen één keer.
- De telling van lantaarnpalen gebruikt de geregistreerde posities uit de lichtmastenlaag. Bij het tekenen kan de kaart dicht bij elkaar staande palen combineren of verlichting aanvullen.
- Bij dierentuinen telt de naam van het park met gemodelleerde verblijven. Bij attractieparken en visvijvers telt een identieke terreincontour maar één keer. Een terrein kan meerdere afzonderlijke vijvers bevatten.
- De categorieën beschrijven de kaartinhoud. Ze kunnen elkaar overlappen en de landelijke brondekking verschilt per onderwerp. Variabele bezoekersaantallen, verkeer, dieren en seizoenseffecten hebben geen vast landelijk totaal.

### Historische statistieken

Kies een jaar met de kalender naast **Verkennen** en open **Instellingen → Statistieken**. De telling geldt voor heel Nederland en blijft gelijk bij inzoomen. Ook in de zoekresultaten staat bij grondgebruik en waterwegen het meetjaar. Via **Nu** krijg je weer alle rubrieken van de huidige kaart.

- **Gebouwen** tellen mee als ze in de huidige kaart staan en het geregistreerde bouwjaar uiterlijk het gekozen jaar is. Van 7.840.526 panden hebben er 7.718.239 een bruikbare datering. De oudste groep omvat alle bouwjaren tot en met 1832. De uitsplitsing naar woonprofiel beschrijft het huidige pand. Gesloopte panden en getekende vervangers tellen niet mee. De cijfers geven dus geen volledige historische woningvoorraad.
- **Vervoer** volgt de gedateerde registraties van de Rijksdienst voor het Cultureel Erfgoed (RCE). Een station telt vanaf de opening tot het sluitingsjaar, ook bij heropening. De lengte is die van de geregistreerde tracés, afgerond op kilometers. Bij spoor en tram geldt het einde van het personenvervoer waar bekend. Voor autosnelwegen geldt het openingsjaar. De bronreeksen verschillen in dekking en actualiteit. Zo loopt de reeks snelwegopeningen tot 2017 en die van stationsopeningen tot 2019. De telling in **Nu** gebruikt de eigen kaartlagen en kan daardoor afwijken.
- **Land en water** telt de geregistreerde droogmakerijen en hun gezamenlijke oppervlakte vanaf de droogmaking. De lengte van de opgenomen waterwegen komt uit de laatste beschikbare meting van 1850, 1900, 1950 of 2000.
- **Grondgebruik** volgt de laatste beschikbare HGN-kaart vanaf 1900 en het CBS vanaf 1996. De HGN-oppervlaktes komen uit de oorspronkelijke rastercellen en de CBS-oppervlaktes uit de bronvlakken. De legenda en de begrenzing verschillen tussen bronnen. Vergelijk twee jaren bij voorkeur binnen dezelfde reeks. Na 2017 blijft de laatste CBS-meting zichtbaar met het peiljaar erbij.

Zie de [bronnen en licenties](licenties.md) en de [instructies om de tijdlagen opnieuw te maken](tijdreis.md#tijdlagen-opnieuw-maken).
