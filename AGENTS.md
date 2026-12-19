# Nederland3D

## Bouwen en testen

- Bouw na iedere wijziging altijd alle drie de versies met `npm run build` vanuit de hoofdmap. Installeer ontbrekende afhankelijkheden met `npm ci`.
- Controleer de drie resultaten. `Nederland3D.html` gebruikt de lokale map `kaart`. `Nederland3D-offline.html` bevat alle kaartgegevens en ondersteunt de optionele extensie. `Nederland3D-sim.html` bevat alles voor de simulatie en werkt zelfstandig zonder extensie, Garmin of netwerkverzoeken.
- Voer `npm test` uit. Controleer bij wijzigingen aan de interface ook de instellingen en het versienummer in alle drie de bestanden.
- Houd de kaartversie in `package.json` en `package-lock.json` gelijk. De instellingen tonen de GitHub-tag met voorvoegsel `v`. De browserextensie heeft een eigen versie.

## Publiceren

- Neem nooit sleutels, lokale configuratie of persoonlijke Garmin-gegevens op in Git, releases of Pages.
- Houd de twee grote zelfstandige HTML-bestanden buiten Git. Lever ze bij een release als download aan.
- Publiceer op GitHub Pages uitsluitend `Nederland3D-sim.html` als `index.html`. Gebruik hiervoor na publicatie van de release de workflow `pages.yml` vanaf `main`.
- Maak voor nieuwe versies een conceptrelease met de versie-tag. Start `release.yml` op die tag om de drie downloads te bouwen, testen en uploaden. Controleer de bestanden voordat je de release publiceert.
