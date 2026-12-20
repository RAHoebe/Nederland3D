# Nederland3D

**[Open de 3D-kaart](https://rahoebe.github.io/Nederland3D/)** · [Releasegeschiedenis](release-notes.md)

De demo laadt kaartdetails per gebied en simuleert het verkeer. Gebruik een desktopbrowser met WebGL 2.

[![Naarden-Vesting met de stervormige wallen en dubbele vestinggracht](naarden-vesting.jpg)](https://rahoebe.github.io/Nederland3D/#view=52.2966493,5.1632829,2615.02,-11.459,65.89,3,42&light=day)

## Nieuw in [1.10.2](https://github.com/RAHoebe/Nederland3D/releases/tag/v1.10.2)

Alle bruggen blijven dicht. Auto’s, fietsers en voetgangers kunnen zonder slagbomen oversteken. Leuningen staan langs de buitenranden van aansluitende brugdekken.

[Vondelbrug in Utrecht](https://rahoebe.github.io/Nederland3D/#view=52.0780676,5.1219993,73,25,53,2,42&light=day) · [Kwekersweg in Amersfoort](https://rahoebe.github.io/Nederland3D/#view=52.1620615,5.3788457,72,-26,45,2,42&light=day) · [Schroebrug in Middelburg](https://rahoebe.github.io/Nederland3D/#view=51.4941995,3.6134212,90,35,52,2,42&light=day) · [Magere Brug in Amsterdam](https://rahoebe.github.io/Nederland3D/#view=52.3635803,4.9023734,100,-52,42,2,42&light=day)

### Correcties na de luchtfotocontrole

We hebben 207 locaties met luchtfoto’s gecontroleerd. Bij 142 van de 151 brugmeldingen is de kaart aangepast. Zo lopen wegen en fietspaden nu door de poorten heen. Bij 11 van de 56 fietspadmeldingen zijn verbindingen toegevoegd, waaronder acht trappen, twee oversteken en een verhard pad op de Herikhuizerweg.

[Nobelpoort in Zierikzee](https://rahoebe.github.io/Nederland3D/#view=51.6539461,3.9198365,90,-24,42,6,42&light=day) · [Amsterdamse Poort in Haarlem](https://rahoebe.github.io/Nederland3D/#view=52.3806109,4.6464476,90,-24,42,6,42&light=day) · [Fietsbrug in Houten](https://rahoebe.github.io/Nederland3D/#view=52.0161371,5.1818122,72,-24,49,2,42&light=day)

[Bekijk alle 207 locaties met luchtfoto’s, brongegevens en correcties](luchtfotocontrole.md) · [Alle wijzigingen in 1.10.2](release-notes.md#1102)

## Meer op de kaart

Wissel naast de dag- en nachtknop van seizoen. Volg een trein over de [Utrechtse spoorbruggen](https://rahoebe.github.io/Nederland3D/#view=52.1106348,5.0782782,565.634,-13.751,28.877,3,42&light=day), bekijk de [woonboten aan de Vecht](https://rahoebe.github.io/Nederland3D/#view=52.11787,5.0918,89,-40,32,3,42&light=day) of vlieg langs de [twee Tacitusbruggen](https://rahoebe.github.io/Nederland3D/#view=51.8850941,5.7388175,261.896,-25.669,12.834,3,42&light=day). De kaart bevat ook meer details op sportvelden, in attractieparken en op het water.

[19 locaties met uitleg en brongegevens](kaartlocaties.md) · [Controle van wegen en rijstroken](wegcontrole.md) · [Alle versies](release-notes.md)

## Spring naar een uitzicht

[Naarden-Vesting](https://rahoebe.github.io/Nederland3D/#view=52.2966493,5.1632829,2615.02,-11.459,65.89,3,42&light=day) · [Giraffen in DierenPark Amersfoort](https://rahoebe.github.io/Nederland3D/#view=52.1494345,5.3435541,47,-98.549,21.772,3,43) · [Koppelpoort in de schemering](https://rahoebe.github.io/Nederland3D/#view=52.1589699,5.3852318,86,-132.926,15.47&light=twilight) · [Giethoorn](https://rahoebe.github.io/Nederland3D/#view=52.7229045,6.0900542,186,62.452,28.075,4) · [Schiphol](https://rahoebe.github.io/Nederland3D/#view=52.3137016,4.7615433,930,20.054,42.399) · [Circuit Zandvoort](https://rahoebe.github.io/Nederland3D/#view=52.3881512,4.5425312,1515,5.73,60.161) · [Vesting Bourtange](https://rahoebe.github.io/Nederland3D/#view=53.0067096,7.1920855,820,7.448,67.609) · [Fort bij Nigtevecht](https://rahoebe.github.io/Nederland3D/#view=52.2753804,5.0171476,239,-144.958,40.68,3,43) · [Rijnbrug bij Rhenen](https://rahoebe.github.io/Nederland3D/#view=51.9524093,5.5763029,343,75.057,13.751,10)

Deel je eigen camerastand via **Verkennen → Mijn favorieten → Kopieer link naar dit uitzicht**.

## Lokaal installeren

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

Volg bussen, trams, metro’s, schepen en vliegtuigen op basis van gemelde posities. Verkeersmetingen bepalen de drukte en snelheid van de gesimuleerde auto’s. Met een eigen NS-sleutel zie je treinposities en de volgende stations. Met een eigen Garmin-sleutel kun je activiteiten zoeken, routes afspelen en zien waar je vaak komt. Je tracks blijven lokaal opgeslagen.

Laad `browser-extensie` uit de clone of de **Nederland3D-lokaal**-zip in Chrome of Edge via **Ontwikkelaarsmodus → Uitgepakte extensie laden**. Sta toegang tot bestands-URL’s toe en vernieuw de kaart. [Installatie en databronnen](handleiding.md#extensie-en-databronnen)
