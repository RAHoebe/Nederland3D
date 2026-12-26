# Nederland3D bouwen en testen

Om de kaart alleen te bekijken kun je na een clone direct `Nederland3D.html` openen in Chrome of Edge met WebGL 2. Houd de map `live-kaart/` ernaast. Voor het wijzigen van broncode en het maken van de vier distributieversies volg je de stappen hieronder.

Voor de overstap naar een andere computer staan de [startopdracht en uitleg over de downloads](verder-werken.md) klaar. Controleer eerst of je de projectmap met `package.json` hebt geopend. De benodigde npm-pakketten worden op de nieuwe computer geïnstalleerd.

## Eerste keer

Gebruik Node.js 24 met npm en voor een clone ook Git. De releaseworkflow gebruikt Node.js 24.21.0. Op de ontwikkelcomputer is ook 24.24.0 getest. Houd enkele GB vrije schijfruimte over voor de twee grote zelfstandige bestanden en de simulatiemap.

```powershell
git clone https://github.com/RAHoebe/Nederland3D.git
Set-Location Nederland3D
node --version
npm --version
npm ci
```

Werk je al in een clone of in een uitgepakte bron-zip, open dan de map met `package.json` en sla de eerste twee opdrachten over. Herhaal `npm ci` bij een gewijzigde lockfile. Op Windows kun je `npm.cmd` gebruiken als PowerShell het uitvoeren van `npm.ps1` blokkeert.

## Na een wijziging

```powershell
npm run build
npm test
```

Voer in een Git-clone ook `git diff --check` uit. Als de zip geen `.git` bevat, zijn de build en de tests hetzelfde.

De build vernieuwt eerst de [landelijke kaartcijfers](kastelen-en-kaartcijfers.md#statistieken) in `data/statistieken.json`. Vervolgens bundelt de build de broncode, verdeelt de landelijke kaartgegevens over kleinere pakketten en voert de kaartcontrole uit. De benodigde gegevens zitten in de repository. Voor deze stap zijn geen Garmin-account, NS-sleutel, Python-extractie of draaiende webserver nodig. Voer de tests na de build uit omdat een deel de gegenereerde bestanden met de bron vergelijkt.

| Startbestand | Benodigde map | Optionele livebronnen |
| --- | --- | --- |
| `Nederland3D.html` | `live-kaart/` | Ja |
| `Nederland3D-offline.html` | Geen | Ja |
| `Nederland3D-sim.html` | `sim-kaart/` | Nee |
| `Nederland3D-sim-offline.html` | Geen | Nee |

De map `kaart/` is invoer voor de build. Bewerk broncode in `src/` en de extensie in `browser-extensie/`. Handmatige aanpassingen in gegenereerde uitvoer gaan bij een volgende build verloren. Houd `Nederland3D.html` en `live-kaart/` samen in Git. De simulatiemap en beide grote HTML-bestanden blijven buiten Git.

## Controle in de browser

1. Open alle vier de startbestanden en zoom van het overzicht naar een straat. Controleer het versienummer in **Instellingen** tegen `package.json` en `package-lock.json`. De kaart toont een voorloopletter v. De extensie heeft een eigen versie.
2. Probeer **Beeld en licht → WebGL en scherpte**. Controleer de werkelijk gebruikte resolutie en test het herladen na een wijziging van anti-aliasing.
3. Controleer beide simulaties zonder netwerk. De tabbladen **Livebronnen** en **Garmin en NS** horen alleen in de twee liveversies.
4. Laad voor de livecontrole in Chrome op `chrome://extensions` de map `browser-extensie/` als uitgepakte extensie. Sta toegang tot bestands-URL’s toe. Klik na een wijziging in de extensie op het herlaadpijltje bij Nederland3D en vernieuw daarna de kaart. Controleer **Livebronnen → Wegwerk en incidenten** en de tijd van de meting.

Controleer ook de [nieuwe 3D-details en bewegingen](beeld-en-beweging.md). Voor een snelle deelcontrole na de build kun je `node --test tests/renderdetail.mjs tests/extra-rendering.mjs` gebruiken. De volledige tests blijven onderdeel van de oplevering.

## Miniatuur en geluid controleren

Open via **Verkennen** een tenniswedstrijd of een optreden op Megaland. Kies zomer en daglicht. Zet **Geluid** aan en controleer het volume, dempen en het terugkeren van geluid na uitzoomen en inzoomen. Verplaats **Miniatuur** en zet de schuif terug op nul. Kijk in de netwerkweergave of de snelle kaart `sfeer.js` pas bij gebruik van geluid laadt. De twee zelfstandige kaarten hebben dit bestand al aan boord.

## Tijdreis controleren

Open de kalender naast **Verkennen** en wissel tussen 1900 en **Nu**. Controleer of het uitzicht behouden blijft en of een gedeelde link ook het jaar herstelt. Bij een historische kaart blijven de livebronnen uit. De snelle versies laden `peiljaren.js`, `grondtoen.js` en `wegentoen.js` pas bij het eerste historische uitzicht.

Met `node tools/tijdcontrole.mjs` controleer je de locaties van steden, dorpen en stations. Voeg `--landelijk` toe voor alle kaarttegels. Met `--landelijk --wegen` meet je voor 1903 hoeveel wegdelen niet aansluiten. Zie [metingen en beperkingen](tijdreis.md#lokale-controle) en [tijdlagen opnieuw maken](tijdreis.md#tijdlagen-opnieuw-maken).

## Problemen opsporen

- Ontbreekt de kaart, controleer dan of het startbestand naast de juiste map staat. Pak downloads volledig uit.
- Bij oude gegevens of verschillende versienummers voer je de build opnieuw uit en herlaad je de kaart. Start de browser opnieuw als de grafische context niet beschikbaar is.
- Voer `node tools/kaartcontrole.mjs --verify` uit voor een strikte controle op open signalen. Het verslag staat in `doc/kaartcontrole.md`. Zie ook de [controle van de repository](repocontrole.md) en de [handleiding](handleiding.md).
- Publicatie is een aparte stap. De workflows in `.github/workflows/` beschrijven het bouwen van de downloads en het publiceren van de simulatie op Pages.
