# Nederland3D

**[Open de 3D-kaart](https://rahoebe.github.io/Nederland3D/)** · [Download 1.13.0](https://github.com/RAHoebe/Nederland3D/releases/tag/v1.13.0) · [Handleiding](doc/handleiding.md) · [Releasegeschiedenis](doc/release-notes.md)

Verken Nederland van bovenaf tot op straatniveau. De online kaart simuleert het verkeer en werkt zonder extensie. Voor actuele verkeersmeldingen, OV en je eigen Garmin-activiteiten gebruik je de lokale kaart. Kies een desktopbrowser met WebGL 2.

[![Naarden-Vesting met de stervormige wallen en dubbele vestinggracht](screenshots/naarden-vesting.jpg)](https://rahoebe.github.io/Nederland3D/#view=52.2966493,5.1632829,2615.02,-11.459,65.89,3,42&light=day)

## Nieuw in [1.13.0](doc/release-notes.md#1130)

Zoom in op [Antilopen in Leusden](https://rahoebe.github.io/Nederland3D/#view=52.1308653,5.4127139,17.4,-12,24,1.5,42&light=day&season=summer). De korfballers vangen de bal met twee handen vóór de borst, draaien naar een medespeler en passen door.

[![Een korfbalster bij Antilopen vangt de bal met twee handen](screenshots/referentie/korfbal-vangen.png)](https://rahoebe.github.io/Nederland3D/#view=52.1308653,5.4127139,17.4,-12,24,1.5,42&light=day&season=summer)

- **Gezichten en beweging.** Fietsers, wandelaars en sporters hebben van dichtbij herkenbare gezichten en meer kledingdetails. Wielen, spaken en trappers volgen de afgelegde afstand. De schoenen van sporters krijgen een eigen contactschaduw.
- **Stad en verkeer.** Bekijk de leien en luiken van [Doorwerth](https://rahoebe.github.io/Nederland3D/#view=51.9666809,5.7887975,49,-24,18,8,42&light=day&season=summer), het glas aan het [Eemplein](https://rahoebe.github.io/Nederland3D/#view=52.1587983,5.3812972,84,-58,17,4,42&light=day&season=summer) en de treinwagons in de [bocht bij Amersfoort](https://rahoebe.github.io/Nederland3D/#view=52.1534787,5.3639107,50,-51,22,3,42&light=day&season=summer). Op straat zie je slijtage in de rijrichting.
- **Landschap en water.** Vergelijk de boomkronen in [Bospark Ede](https://rahoebe.github.io/Nederland3D/#view=52.0687200,5.6657400,57,-12,24,3,42&light=day&season=summer) en volg het kielzog van een [zeilboot op het IJsselmeer](https://rahoebe.github.io/Nederland3D/#view=52.7350100,5.3311600,146,68,34,2,42&light=day&season=summer).

[Voorbeelden en controles](doc/beeld-en-beweging.md) · [Alle wijzigingen in 1.13.0](doc/release-notes.md#1130)

## Verder werken met ChatGPT of Codex

Gebruik een **Git-clone** of de **[volledige bron-zip van v1.13.0](https://github.com/RAHoebe/Nederland3D/archive/refs/tags/v1.13.0.zip)**. Open de map met `AGENTS.md`, `package.json` en `src/`. De vier kaartdownloads zijn bedoeld voor het gebruiken van de kaart.

> Lees AGENTS.md en doc/verder-werken.md. Controleer de huidige versie en lokale wijzigingen. Volg de projectafspraken en ga in het Nederlands verder met de volgende opdracht …

[Starten op een andere computer](doc/verder-werken.md) · [Projectafspraken](AGENTS.md) · [Bouwen en testen](doc/build.md)

## Kastelen, vaarwater en kaartcijfers

Begin bij [Kasteel Doorwerth](https://rahoebe.github.io/Nederland3D/#view=51.9667528,5.7882421,207,-21,34,5,42&light=day&season=summer) en zoom in op de [luiken en torenspits aan de gracht](https://rahoebe.github.io/Nederland3D/#view=51.9666809,5.7887975,82,-34,19,8,42&light=day&season=summer). Acht kastelen hebben een eigen model. Via **Verkennen** spring je ook naar het [Muiderslot](https://rahoebe.github.io/Nederland3D/#view=52.3343811,5.0713197,125,121,34,5,42&light=day&season=summer) en [Slot Loevestein](https://rahoebe.github.io/Nederland3D/#view=51.8164247,5.0213709,114,54,30,5,42&light=day&season=summer).

[![De hoofdburcht van Kasteel Doorwerth met rode luiken en een hoge torenspits aan de gracht](screenshots/doorwerth.png)](https://rahoebe.github.io/Nederland3D/#view=51.9666809,5.7887975,82,-34,19,8,42&light=day&season=summer)

- **Op het water** varen zeiljachten en motorbootjes op ruim 38.000 korte trajecten. Bekijk de [Biesbosch](https://rahoebe.github.io/Nederland3D/#view=51.7574061,4.8077950,310,88,41,3,42&light=day&season=summer) of zoek de hengelaars langs de [Plas van Van Beek](https://rahoebe.github.io/Nederland3D/#view=52.3119312,5.6180098,91,21,44,1,42&light=day&season=summer).
- **In Amersfoort en Leusden** wandel je tussen [Pathé en MediaMarkt](https://rahoebe.github.io/Nederland3D/#view=52.1587983,5.3812972,84,-58,17,4,42&light=day&season=spring) door naar het Eemplein. Bekijk ook de [korfbalvelden van Antilopen](https://rahoebe.github.io/Nederland3D/#view=52.1309659,5.4130412,113,-4,57,0.8,42&light=day&season=spring) en de [jeu-de-bouleshal](https://rahoebe.github.io/Nederland3D/#view=52.1318197,5.4136900,49,114,19,1.8,42&light=day&season=spring).
- **Instellingen → Statistieken** bevat 158 doorzoekbare cijfers in 11 rubrieken. De kaart bevat 7.840.526 gebouwen en 2.198.122 geregistreerde lantaarnpalen. Zoek bijvoorbeeld op *dierentuin* of *achtbaan*.

[Varen en verkennen](doc/varen-en-verkennen.md) · [Kastelen en kaartcijfers](doc/kastelen-en-kaartcijfers.md)

## Seizoenen, sport en verkeer

Bekijk een jaar in twee minuten. Open **Weer en kalender → Een jaar in Nederland** en pauzeer op een dag die je van dichtbij wilt bekijken. Probeer het [speelkwartier in Amersfoort](https://rahoebe.github.io/Nederland3D/#view=52.146965,5.393841,36,16,36,1.5,42&date=2026-06-11&minute=613&weather=clear), de [graanoogst](https://rahoebe.github.io/Nederland3D/#view=52.46322,5.51171,79,55,31,2,42&date=2026-08-06&minute=848) of de [kerstmarkt op de Hof](https://rahoebe.github.io/Nederland3D/#view=52.156409,5.389426,42,30,43,3,42&date=2026-12-18&minute=1140).

- **Op straat** zie je gezinnen, spelende kinderen, schoolpleinen en sporters. Zoek in **Verkennen** op **Jaar** voor voorbeelden met de bijbehorende datum en tijd.
- **Op de sportvelden** wordt zonder kalenderdatum op ongeveer de helft van de velden gespeeld. Bekijk het [padeldubbelspel in Amersfoort](https://rahoebe.github.io/Nederland3D/#view=52.1417597,5.418156,32,21,39,1.35,42&light=day&season=summer) of zoek op **Elisabeth Groen** voor een potje basketbal in het park.
- **In de winter** zijn de loofbomen kaal en blijven voetstappen zichtbaar in de sneeuw. Bekijk de verlichte winkelstraten en de sleehelling in Elisabeth Groen.
- **Rond Amersfoort en Utrecht** kun je de herstelde [aanloop naar de A28](https://rahoebe.github.io/Nederland3D/#view=52.1318538,5.379263,486.645,-259.649,46.18,3,42&light=day&season=summer), de [hockeyvelden bij De Schammer](https://rahoebe.github.io/Nederland3D/#view=52.1507463,5.4208934,225.323,-259.649,46.18,3,42&light=day&season=summer) en de [stationspassage in Overvecht](https://rahoebe.github.io/Nederland3D/#view=52.1100311,5.1256496,161.99,-70.43,21.199,3,42&light=day&season=summer) bekijken.
- **Bij de [spoorwegovergang bij Baarn](https://rahoebe.github.io/Nederland3D/#view=52.2073998,5.2833598,60,23,38,1.6,42&light=day&season=summer)** zie je de rode lichten knipperen en de bomen sluiten zodra een trein nadert. De animatie volgt de treinen in de kaart.
- **Bij het inzoomen** verschijnen de gebouwen sneller. Met **Instellingen → Beeld en licht → WebGL en scherpte** regel je anti-aliasing, renderschaal en schaduwen.

### Actuele wegmeldingen op de lokale kaart

Schakel **Instellingen → Livebronnen → Wegwerk en incidenten** in met extensie **1.6.4**. Kies in de instellingen de dichtstbijzijnde melding per categorie. NDW levert de locatie en het type incident. De afzetting, machines, hulpvoertuigen en personen zijn een visuele simulatie. Auto’s en motoren zoeken waar mogelijk een vrije rijstrook of een andere afslag. Gebruik de kaart niet voor navigatie.

![Voorbeeld van een NDW-melding op de A1 met een gesimuleerde graafmachine, werkbus en wegwerkers](screenshots/wegwerk-A1.png)

[Kaartcontrole van 207 bruggen en fietspaden](doc/luchtfotocontrole.md)

## Meer op de kaart

Wissel naast de dag- en nachtknop van seizoen. Volg een trein over de [Utrechtse spoorbruggen](https://rahoebe.github.io/Nederland3D/#view=52.1106348,5.0782782,565.634,-13.751,28.877,3,42&light=day), bekijk de [woonboten aan de Vecht](https://rahoebe.github.io/Nederland3D/#view=52.11787,5.0918,89,-40,32,3,42&light=day) of vlieg langs de [twee Tacitusbruggen](https://rahoebe.github.io/Nederland3D/#view=51.8850941,5.7388175,261.896,-25.669,12.834,3,42&light=day). De kaart bevat ook meer details op sportvelden, in attractieparken en op het water.

[19 locaties met uitleg en brongegevens](doc/kaartlocaties.md) · [Controle van wegen en rijstroken](doc/wegcontrole.md) · [Alle versies](doc/release-notes.md)

Bekijk ook de uitleg over [schoolpleinen, lunchwandelingen, spel in de tuin en sporen in de sneeuw](doc/handleiding.md#schooldag-tuinspel-en-sneeuw).

## Spring naar een uitzicht

[Naarden-Vesting](https://rahoebe.github.io/Nederland3D/#view=52.2966493,5.1632829,2615.02,-11.459,65.89,3,42&light=day) · [Giraffen in DierenPark Amersfoort](https://rahoebe.github.io/Nederland3D/#view=52.1494345,5.3435541,47,-98.549,21.772,3,43) · [Koppelpoort in de schemering](https://rahoebe.github.io/Nederland3D/#view=52.1589699,5.3852318,86,-132.926,15.47&light=twilight) · [Giethoorn](https://rahoebe.github.io/Nederland3D/#view=52.7229045,6.0900542,186,62.452,28.075,4) · [Schiphol](https://rahoebe.github.io/Nederland3D/#view=52.3137016,4.7615433,930,20.054,42.399) · [Circuit Zandvoort](https://rahoebe.github.io/Nederland3D/#view=52.3881512,4.5425312,1515,5.73,60.161) · [Vesting Bourtange](https://rahoebe.github.io/Nederland3D/#view=53.0067096,7.1920855,820,7.448,67.609) · [Fort bij Nigtevecht](https://rahoebe.github.io/Nederland3D/#view=52.2753804,5.0171476,239,-144.958,40.68,3,43) · [Rijnbrug bij Rhenen](https://rahoebe.github.io/Nederland3D/#view=51.9524093,5.5763029,343,75.057,13.751,10)

Deel je eigen camerastand via **Verkennen → Mijn favorieten → Kopieer link naar dit uitzicht**.

## Lokaal installeren

[Zelf bouwen en testen](doc/build.md) · [WebGL en actuele wegmeldingen](doc/handleiding.md#webgl-en-actuele-wegmeldingen)

**Via Git** kun je de kaart direct openen zonder Node.js of bouwstap.

```sh
git clone https://github.com/RAHoebe/Nederland3D.git
```

Open `Nederland3D/Nederland3D.html` in Chrome of Edge. De map `live-kaart/` staat ernaast. De kaart start met simulatie. Persoonlijke sleutels en Garmin-activiteiten blijven buiten Git.

**Via een zip** kies je een [download](https://github.com/RAHoebe/Nederland3D/releases/latest). Pak de zip volledig uit en laat de bijbehorende map naast het startbestand staan.

| Versie | Snelle start vanuit de zip | Hele kaart in één bestand |
| --- | --- | --- |
| Simulatie zonder extensie of Garmin | `Nederland3D-sim.html` met `sim-kaart/` | `Nederland3D-sim-offline.html` |
| Met optionele livegegevens | `Nederland3D.html` met `live-kaart/` | `Nederland3D-offline.html` |

## Wat voegt de extensie toe?

Herlaad bij een update de uitgepakte extensie en vernieuw daarna het kaartvenster. Volg bussen, trams, metro’s, schepen en vliegtuigen op basis van gemelde posities. Verkeersmetingen bepalen de drukte en snelheid van de gesimuleerde auto’s. Met een eigen NS-sleutel zie je treinposities en de volgende stations. Met een eigen Garmin-sleutel kun je activiteiten zoeken, routes afspelen en zien waar je vaak komt. Je tracks blijven lokaal opgeslagen.

Laad `browser-extensie` uit de clone of de **Nederland3D-lokaal**-zip in Chrome of Edge via **Ontwikkelaarsmodus → Uitgepakte extensie laden**. Sta toegang tot bestands-URL’s toe en vernieuw de kaart. [Installatie en databronnen](doc/handleiding.md#extensie-en-databronnen)
