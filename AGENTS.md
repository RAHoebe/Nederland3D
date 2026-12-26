# Nederland3D

Je werkt aan de Nederlandstalige 3D-miniatuurkaart van Nederland in [RAHoebe/Nederland3D](https://github.com/RAHoebe/Nederland3D). De gebruiker werkt doorgaans in het Nederlands. Houd de interface en gebruikersdocumentatie Nederlandstalig. Deze instructies gelden voor de hele projectmap en zijn zelfstandig te gebruiken op een nieuwe computer.

## Begin van een nieuwe sessie

1. Werk vanuit de map met dit bestand. Lees de opdracht, [README](README.md) en de bovenste versie in [de releasegeschiedenis](doc/release-notes.md). De projectcontext staat hier in de repository. Een eerdere chat of de mappen van een vorige computer zijn niet nodig.
2. **Controleer het type download.** Een bronmap heeft `package.json`, `package-lock.json`, `src/`, `data/`, `kaart/`, `models/`, `tools/` en `tests/`. Ontbreken deze, dan is waarschijnlijk de kaartdownload geopend. Gebruik voor ontwikkeling de [volledige broncode](https://github.com/RAHoebe/Nederland3D) in een eigen map. Zie [verder werken op een andere computer](doc/verder-werken.md).
3. Bij een Git-clone controleer je `git status -sb`, `git log -1 --oneline` en de branch. Controleer vóór publicatie ook het doel van `origin` en de actuele remote. Behoud plaatselijke wijzigingen. Een uitgepakte bron-zip heeft geen Git-geschiedenis. Je kunt daarin lokaal bouwen en testen. Voor een push werk je vanuit een clone en neem je de bedoelde wijzigingen gecontroleerd over.
4. Lees voor de actuele versies `package.json`, `package-lock.json` en `browser-extensie/manifest.json`. Een kaart toont de tag met een voorloopletter v. De extensie heeft een eigen versie. Gebruik de bestanden op de huidige branch als uitgangspunt, ook wanneer de gebruiker een oude link of screenshot aanlevert.
5. Bij een verse clone open je eerst `Nederland3D.html` met de bijbehorende map `live-kaart/` in een desktopbrowser met WebGL 2. Zo kun je zien of de meegeleverde kaart direct werkt. Bij een melding met een kaartlink gebruik je lokaal hetzelfde fragment vanaf `#view=`. Controleer ook seizoen, licht, eventuele datum en tijd, Cartoon, Reliëf en beeldkwaliteit.

## Projectoverzicht

De kaart draait met JavaScript, Three.js en WebGL 2. De standaardbuild gebruikt de meegeleverde kaartbestanden en heeft geen eigen server nodig. Bewerk de bron en laat de build de uitvoer vernieuwen.

| Onderdeel | Begin hier |
| --- | --- |
| Startpagina, instellingen, camera en deellinks | `src/page.html`, `src/style.css`, `src/main.js`, `src/viewLink.js`, `src/beeld.js` |
| Miniatuureffect en omgevingsgeluid | `src/effecten.js`, `src/geluid.js`, `data/geluid/` |
| Tegels, Amersfoort en detailniveau | `src/region.js`, `src/world.js`, `src/atlas.js`, `src/mapScale.js` |
| Gebouwen, kastelen en materialen | `src/geometry.js`, `src/facades.js`, `src/afwerking.js`, `src/kastelen.js` |
| Wegen, rijstroken, bruggen en wegdek | `src/highways.js`, `src/lanes.js`, `src/bridges.js`, `src/wegdek.js`, `src/sneeuwpad.js` |
| Verkeer en OV | `src/motion.js`, `src/vehicles.js`, `src/wielen.js`, `src/ovbeweging.js`, `src/rail.js` |
| Figuren, animaties en sport | `src/mens.js`, `src/figures.js`, `src/pasritme.js`, `src/matches.js`, `src/korfbal.js`, `src/sportkalender.js`, `src/tribunes.js`, `src/podia.js`, `data/podia.json`, `tools/podia.py` |
| Water, vegetatie en seizoenen | `src/flotilla.js`, `src/kielzog.js`, `src/winterbomen.js`, `src/seasons.js`, `src/jaarbeeld.js` |
| Tijdreis, peiljaren en gewijzigde tracés | `src/tijdreis.js`, `src/jaartal.js`, `src/omgevingtoen.js`, `src/gebouwenToen.js`, `src/emplacement.js`, `src/stadsverleden.js`, `src/straatjaren.js`, `src/stoomtijd.js`, [tijdlagen opnieuw maken](doc/tijdreis.md#tijdlagen-opnieuw-maken) |
| Statistieken per kaartjaar | `src/statistieken.js`, `tools/statistieken.mjs`, `tools/jaarreeksen.py`, [telwijze](doc/kastelen-en-kaartcijfers.md#historische-statistieken) |
| Livegegevens en eigen activiteiten | `browser-extensie/`, `src/feeds.js`, `src/activities.js` |
| Bouw, kaartcijfers en controles | `package.json`, `build.mjs`, `tools/split-map.mjs`, `tools/statistieken.mjs`, `tools/kaartcontrole.mjs`, `tests/` |

## Afspraken voor kaartwijzigingen

- Controleer de echte locatie en de brongeometrie. Los een gedeelde oorzaak in de renderer of de generator op als meerdere plekken last hebben van hetzelfde probleem. Behoud plaatselijke uitzonderingen en controleer ook aangrenzende tegels.
- De lokale eenheid is een meter. X loopt naar het oosten en Z naar het zuiden. De kaart gebruikt `x = (lon - 5.387) * 68430` en `z = (52.154 - lat) * 111270`. Een tegelsleutel is `Math.floor(x / 1000) + ',' + Math.floor(z / 1000)`. Let bij negatieve waarden op de afronding. De link gebruikt juist eerst breedtegraad, dan lengtegraad.
- Bewaar de vrije doorgang op bruggen en de huidige bediening. Houd simulatie en livegegevens gescheiden. Houd rekening met dag en nacht, winter, de sportkalender, zoomniveau en de schuiven voor Cartoon en Reliëf.
- Beperk kostbare details tot dichtbij. Gebruik herbruikbare geometrieën en gedeelde buffers. Test bij wijzigingen aan animatie ook stilstand, draaien, uitzoomen en terugkeren. Meet beeldtijd en geheugen in vergelijkbare scènes. Label proefbeelden en simulaties duidelijk. De [visuele controles](doc/beeld-en-beweging.md) geven vaste voorbeelden.
- Gebruik voor het maken, bewerken en exporteren van 3D-modellen **Blender** met [Nederland3D.blend](models/Nederland3D.blend). FreeCAD hoort niet bij de werkwijze van dit project.
- Voor gewoon ontwikkelen zijn de bestaande data voldoende. Python, Blender en externe bronbestanden zijn alleen nodig voor specifieke hergeneratie. Lees daarvoor eerst [de handleiding](doc/handleiding.md). Bescherm handmatig bewerkte modellen en bewaar de bronvermeldingen.

## Bouwen en testen

Gebruik Node.js 24 met npm. De releaseworkflow legt de precieze Node-versie vast. Installeer op een nieuwe computer of na wijzigingen aan de lockfile met `npm ci`. Gebruik op Windows eventueel `npm.cmd`. Voer na iedere wijziging vanuit de hoofdmap de volgende opdrachten uit.

```sh
npm run build
npm test
```

- Controleer alle vier de varianten volgens [de bouwinstructies](doc/build.md). Test ook het versienummer en bij interfacewijzigingen de instellingentabs in alle vier. Controleer de ontwikkelaarsconsole op JavaScript- en shaderfouten en beide simulaties op ongewenste netwerkverzoeken.
- `Nederland3D.html` en `live-kaart/` horen samen in Git. `Nederland3D-offline.html` is de zelfstandige kaart met optionele extensie. `Nederland3D-sim.html` gebruikt `sim-kaart/`. `Nederland3D-sim-offline.html` werkt zelfstandig zonder extensie, Garmin of netwerkverzoeken. Houd `sim-kaart/`, het simulatiestartbestand en beide grote zelfstandige bestanden buiten Git.
- De build maakt het lokale rapport `doc/kaartcontrole.md`. Bekijk nieuwe signalen. Gebruik bij infrastructuurwerk ook `node tools/kaartcontrole.mjs --verify`. Voeg voor gecorrigeerde fouten waar mogelijk een regressietest toe.
- Controleer in Git met `git diff --check`, `git status -sb` en vóór commit `git diff --cached --check`. Gecomprimeerde bestanden kunnen tussen platforms verschillen. Onderzoek de inhoud vóór je bestanden terugzet. Vermeld in je overdracht wat is getest, welke wijzigingen lokaal zijn en wat eventueel nog openstaat.

## Bestanden en privacy

- Aanvullende documentatie, HTML-voorbeelden en controle-JSON horen in `doc/`. Gebruik voor lokale bestanden `.local.html` en `.local.json`. Bewaar afbeeldingen en voorbeeldopnamen in `screenshots/`, met `.local.` in de naam voor uitsluitend lokaal gebruik. Gebruik relatieve paden. Houd README, AGENTS.md en de vier startbestanden in de hoofdmap.
- Appdata, buildinvoer en vereiste configuratie blijven bij het programma. Werk bij verplaatsingen ook de generators, tests en release-archieven bij.
- Neem nooit sleutels, lokale configuratie, cookies, browserprofielen of persoonlijke Garmin-activiteiten op in Git, documentatie, voorbeelden, releases of Pages. De basiskaart werkt zonder koppelingen. Gebruik voor schermafbeeldingen een schoon browserprofiel.

## GitHub en publiceren

Publiceer alleen in opdracht van de gebruiker. Houd `package.json` en `package-lock.json` gelijk. Werk README, handleiding, release notes, relevante themadocumentatie en deze werkinstructies bij wanneer nodig. Controleer de actuele workflows. De volgorde is belangrijk.

1. Bouw en test. Neem broncode, tests, benodigde data, documentatie, `Nederland3D.html` en de gewijzigde bestanden onder `live-kaart/` op. Controleer de geselecteerde bestanden, commit en push zonder bestaande tags of geschiedenis te overschrijven.
2. Test de zojuist gepushte commit in een schone clone vóór een build. Controleer of de nieuwe tag naar dezelfde commit wijst.
3. Maak een conceptrelease met de versie-tag. Start `release.yml` op die tag. De workflow bouwt, test en uploadt de vier downloads. Controleer de eindstatus, de bestandsnamen, de inhoud van beide zips en de SHA-256-controlesommen vóór publicatie.
4. Publiceer de gecontroleerde release als nieuwste stabiele versie. Start daarna `pages.yml` vanaf `main`. Pages gebruikt uitsluitend de simulatie uit de nieuwste stabiele release.
5. Controleer de publieke downloads en de [online kaart](https://rahoebe.github.io/Nederland3D/), inclusief de versie in Instellingen. Meld de tag en de links. Zie [publicatie stap voor stap](doc/verder-werken.md#een-release-maken).
