# Nederland3D

## Bouwen en testen

- Bouw na iedere wijziging altijd alle vier de versies met `npm run build` vanuit de hoofdmap. Installeer ontbrekende afhankelijkheden met `npm ci`.
- Controleer de vier resultaten. `Nederland3D.html` gebruikt de lokale map `live-kaart`. `Nederland3D-offline.html` bevat alle kaartgegevens en ondersteunt de optionele extensie. `Nederland3D-sim.html` gebruikt `sim-kaart`. `Nederland3D-sim-offline.html` bevat alles voor de simulatie en werkt zelfstandig zonder extensie, Garmin of netwerkverzoeken.
- Voer `npm test` uit. Controleer bij wijzigingen aan de interface ook de instellingen en het versienummer in alle vier de bestanden.
- Houd de kaartversie in `package.json` en `package-lock.json` gelijk. De instellingen tonen de GitHub-tag met voorvoegsel `v`. De browserextensie heeft een eigen versie.

## Publiceren

- Neem nooit sleutels, lokale configuratie of persoonlijke Garmin-gegevens op in Git, releases of Pages.
- Houd `Nederland3D.html` en de bijbehorende map `live-kaart/` samen in Git zodat een nieuwe clone direct werkt. Controleer dit door het startbestand vóór het bouwen in een schone clone te openen.
- Houd `sim-kaart/` en de twee grote zelfstandige HTML-bestanden buiten Git. Lever ze bij een release als download aan.
- Publiceer op GitHub Pages uitsluitend `Nederland3D-sim.html` als `index.html` met de map `sim-kaart`. Gebruik hiervoor na publicatie van de release de workflow `pages.yml` vanaf `main`.
- Maak voor nieuwe versies een conceptrelease met de versie-tag. Start `release.yml` op die tag om de vier downloads te bouwen, testen en uploaden. Controleer de bestanden voordat je de release publiceert.

## Bestandsindeling

- Zet extra documentatie, gegenereerde rapporten en voorbeeldpagina’s in `doc/`. Gebruik daar voor lokale voorbeelden de extensie `.local.html` en voor lokale controlegegevens `.local.json`.
- Bewaar ook JSON-bestanden die alleen voor documentatie of controles dienen in `doc/`. Laat appgegevens, buildinvoer en vereiste configuratiebestanden bij hun programma staan.
- Bewaar screenshots in `screenshots/`. Verwijs vanuit `doc/` naar de kaart en afbeeldingen met relatieve paden, bijvoorbeeld `../Nederland3D.html` en `../screenshots/`.
- Houd de hoofd-README, AGENTS.md en de vier startbestanden in de hoofdmap. Pas bij verplaatsingen ook de generators, links en release-archieven aan.
