# Nederland3D

**[Open de 3D-kaart](https://rahoebe.github.io/Nederland3D/)** · [Download 1.15.0](https://github.com/RAHoebe/Nederland3D/releases/tag/v1.15.0) · [Handleiding](doc/handleiding.md) · [Bronnen en licenties van Tijdreis](doc/licenties.md) · [Releasegeschiedenis](doc/release-notes.md)

Verken Nederland van bovenaf tot op straatniveau. De online kaart simuleert het verkeer en werkt zonder extensie. Voor actuele verkeersmeldingen, OV en je eigen Garmin-activiteiten gebruik je de lokale kaart. Kies een desktopbrowser met WebGL 2.

[![Naarden-Vesting met de stervormige wallen en dubbele vestinggracht](screenshots/naarden-vesting.jpg)](https://rahoebe.github.io/Nederland3D/#view=52.2966493,5.1632829,2615.02,-11.459,65.89,3,42&light=day)

## Nieuw in [1.15.0](doc/release-notes.md#1150) · Miniatuur en geluid

Zet linksonder **Geluid** aan. Luister naar de [tenniswedstrijd](https://rahoebe.github.io/Nederland3D/#view=52.1422718,5.3968056,49,26.356,42.399,2,42&light=day&season=summer), het publiek in de [Johan Cruijff ArenA](https://rahoebe.github.io/Nederland3D/#view=52.3143307,4.9418005,155,17.762,50.993,3,42&light=day&season=summer) of de band op [Megaland](https://rahoebe.github.io/Nederland3D/#view=50.8826151,6.0215463,42,-135.218,35.523,3,42&light=day&season=summer). Met **Miniatuur** houd je het midden van het beeld scherp en vervaag je de voor- en achtergrond.

## Tijdreis

Kies met de kalender naast **Verkennen** een jaar van **1832 tot nu**. Vergelijk dezelfde plek door de jaren heen. Klik op het jaartal naast de plaatsnaam om terug te keren. In het verleden is het verkeer gesimuleerd. **Instellingen → Statistieken** toont de cijfers voor het gekozen jaar. Vooral vóór 1900 zijn delen van het landschap en de bebouwing geschat.

- [Amersfoort in 1832](https://rahoebe.github.io/Nederland3D/#view=52.1538592,5.3867155,1896.844,-23.7,39.899,3,42&light=day&season=summer&year=1832) · [Zeeland in 1903](https://rahoebe.github.io/Nederland3D/#view=51.612563,3.8781517,79853.345,-7.448,67.609,3,42&light=day&season=summer&year=1903) · [Afsluitdijk in 1931](https://rahoebe.github.io/Nederland3D/#view=53.0152,5.197,1180,-38,55,3,42&light=day&season=summer&year=1931)
- [Rotterdam in 1939](https://rahoebe.github.io/Nederland3D/#view=51.92153,4.48545,365,-42,38,3,42&light=day&season=summer&year=1939) · [Utrecht in 1961](https://rahoebe.github.io/Nederland3D/#view=52.0891076,5.1174735,2363.614,-10.574,50.472,3,42&light=day&season=summer&year=1961) · [Almere in 1976](https://rahoebe.github.io/Nederland3D/#view=52.372,5.219,1360,0,50,3,42&light=day&season=summer&year=1976)
- Vandaag naar [Kasteel Doorwerth](https://rahoebe.github.io/Nederland3D/#view=51.9667528,5.7882421,207,-21,34,5,42&light=day&season=summer), [het IJsselmeer](https://rahoebe.github.io/Nederland3D/#view=52.7350100,5.3311600,146,68,34,2,42&light=day&season=summer) of [de Biesbosch](https://rahoebe.github.io/Nederland3D/#view=51.7574061,4.8077950,310,88,41,3,42&light=day&season=summer).

[Hoe werkt Tijdreis?](doc/tijdreis.md) · [Meer voorbeelden](doc/beeld-en-beweging.md)

## Lokaal gebruiken

Kies een [download](https://github.com/RAHoebe/Nederland3D/releases/tag/v1.15.0). Pak een zip volledig uit en laat de kaartmap naast het startbestand staan. De snelle versies laden de historische gegevens pas bij de eerste tijdreis.

| Versie | Snelle start vanuit de zip | Hele kaart in één bestand |
| --- | --- | --- |
| Simulatie zonder extensie of Garmin | `Nederland3D-sim.html` met `sim-kaart/` | `Nederland3D-sim-offline.html` |
| Met optionele livegegevens | `Nederland3D.html` met `live-kaart/` | `Nederland3D-offline.html` |

## Wat voegt de extensie toe?

Volg bussen, trams, metro’s, schepen en vliegtuigen op basis van gemelde posities. Verkeersmetingen bepalen de drukte en snelheid van de gesimuleerde auto’s. Voor [treinen in heel Nederland](doc/live-ov.md) gebruikt de kaart onder meer actuele rittijden van OVapi. Met een eigen NS-sleutel zie je gemelde posities, volgende stations en waar beschikbaar het materieel en de treinlengte. Met een eigen Garmin-sleutel kun je activiteiten zoeken, routes afspelen en zien waar je vaak komt. Je tracks blijven lokaal opgeslagen.

Laad versie **1.6.5** van `browser-extensie` uit de clone of de **Nederland3D-lokaal**-zip in Chrome of Edge via **Ontwikkelaarsmodus → Uitgepakte extensie laden**. Sta toegang tot bestands-URL’s toe en vernieuw de kaart. [Installatie en databronnen](doc/handleiding.md#extensie-en-databronnen)

## Zelf verder bouwen

Gebruik een Git-clone of de [broncode van v1.15.0](https://github.com/RAHoebe/Nederland3D/archive/refs/tags/v1.15.0.zip). Open de map met `AGENTS.md`, `package.json` en `src/`. Na een clone kun je `Nederland3D.html` meteen openen.

[Op een andere computer verder](doc/verder-werken.md) · [Projectafspraken](AGENTS.md) · [Bouwen en testen](doc/build.md)
