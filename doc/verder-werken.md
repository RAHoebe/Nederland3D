# Op een andere computer verder werken

Je hebt de volledige projectmap en je nieuwe opdracht nodig. De repository bevat de werkafspraken, broncode, modellen, voorbereide kaartgegevens, tests en een direct te openen kaart. De vorige chat hoeft niet mee. Lokale wijzigingen die je nog niet hebt gepusht staan alleen op de oorspronkelijke computer.

## Kies de juiste download

| Wat wil je doen? | Kies dit |
| --- | --- |
| Met ChatGPT of Codex ontwikkelen en later terugpushen | Een Git-clone van [Nederland3D](https://github.com/RAHoebe/Nederland3D) |
| De code zonder Git bekijken of lokaal aanpassen | **Code → Download ZIP** op GitHub of **Source code (zip)** onder een release. Pak de hele map uit. |
| De kaart met de optionele extensie gebruiken | De download met `Nederland3D-lokaal` in de naam. Deze bevat de kaart, extensie en documentatie. De ontwikkelbestanden staan in de broncode. |
| Alleen de simulatie bekijken | De [online kaart](https://rahoebe.github.io/Nederland3D/), de sim-zip of `Nederland3D-sim-offline.html` |

Een clone bevat een verborgen map `.git`. Een bron-zip heeft dezelfde projectbestanden van de gekozen revisie zonder geschiedenis en zonder ingestelde Git-remote. De lokale release-zip kun je herkennen aan het ontbreken van `package.json` en `src/`. Open bij een uitgepakte zip de binnenste map waarin `AGENTS.md` staat.

## Eerste vijf minuten

1. Kies een lokale map met enkele GB vrije ruimte. Gebruik bij voorkeur een kort pad. Installeer voor ontwikkeling Node.js 24 met npm. Git is nodig voor een clone.
2. Open een terminal in de bovenliggende map. Sla dit codeblok over als je al een clone of uitgepakte bron-zip hebt.

```sh
git clone https://github.com/RAHoebe/Nederland3D.git
cd Nederland3D
```

3. Open eerst `Nederland3D.html` in Chrome of Edge met WebGL 2. Laat `live-kaart/` ernaast staan. Open **Instellingen → Statistieken** en zoom bij **Verkennen → Kasteel Doorwerth** in op de gracht. Zo controleer je de meegeleverde versie voordat je iets bouwt.
4. Open de **volledige projectmap** in Codex of een ChatGPT-omgeving die je lokale projectbestanden kan lezen en wijzigen. Controleer of `AGENTS.md`, `src/`, `tests/` en `package.json` zichtbaar zijn. In een gewone chat zonder bestandstoegang kun je de instructies en relevante bronbestanden delen. Alleen een link naar de online kaart geeft geen toegang tot je lokale werkmap.
5. Plak de startopdracht hieronder en vervang de laatste regel. Voor een wijziging kan de assistent zelf de [build en tests](build.md) uitvoeren. Een browserextensie of een ingelogde GitHub-sessie is daarvoor niet nodig.

## Startopdracht voor een nieuwe chat

> Werk in de geopende Nederland3D-projectmap. Lees eerst AGENTS.md, README.md, doc/verder-werken.md en de nieuwste release notes in doc/release-notes.md. Controleer of dit de volledige broncode is, welke versie hier staat en of er lokale wijzigingen zijn. Houd die intact. Volg de projectafspraken, test een wijziging in de kaart en vertel me in het Nederlands wat je hebt gecontroleerd. Publiceer alleen als ik daarom vraag.
>
> Mijn opdracht is …

Bij een fout kun je **Instellingen → Beeld en licht → Kopieer foutlocatie** gebruiken. Voeg de tekst, wat je zag, wat je verwachtte en zo nodig een screenshot toe. Het deel na het hekje kan ook achter de lokale HTML-bestandsnaam. Een bewegend voertuig of een bal kan bij het openen al verder zijn.

## Wat je zelf meeneemt

- **Code en gegevens.** Controleer op de oude computer `git status -sb`. Alleen gepushte commits zijn op de andere computer via GitHub beschikbaar. Noteer de branch voor werk dat nog niet op `main` staat. Bewaar bij werken vanuit een bron-zip de oorspronkelijke versie en de aangepaste bestanden afzonderlijk.
- **Sleutels en privacy.** Je persoonlijke activiteiten, browserinstellingen, favorieten, sleutels en toegang tot lokale bestanden verhuizen niet via de repository. Begin met de simulatie. Stel gewenste bronnen opnieuw in volgens [Extensie en databronnen](handleiding.md#extensie-en-databronnen). Zet nooit sleutels, privéritten of een browserprofiel in een chat of commit.
- **Externe bronnen.** De standaardbuild gebruikt de ingesloten gegevens. Alleen voor nieuwe bronextracties of modelwijzigingen zijn soms extra gereedschappen en grote bronbestanden nodig. Zie [Data en ontwikkeling](handleiding.md#data-en-ontwikkeling) en [bronbestanden per onderwerp](repocontrole.md).
- **Werk overdragen.** Schrijf aan het einde van een ontwikkelsessie een korte samenvatting met branch, commit of zipversie, gewijzigde onderdelen, testresultaten en open vragen. Werk blijvende afspraken in `AGENTS.md` bij. Geef de volgende sessie dat korte verslag mee voor werk dat nog niet in de release notes staat.

## Waar vind je wat?

| Vraag | Naslag |
| --- | --- |
| Waar moet ik in de code beginnen? | [AGENTS.md](../AGENTS.md) met de hoofdmodules en werkwijze |
| Hoe maak ik de vier varianten? | [Bouwen en testen](build.md) |
| Wat is er veranderd? | [Releasegeschiedenis](release-notes.md) en [beeld en beweging](beeld-en-beweging.md) |
| Hoe werkt de historische kaart? | [Tijdreis](tijdreis.md) en [bronnen, DOI’s en licenties](licenties.md) |
| Hoe volg ik een bus of trein? | [Live OV](live-ov.md) |
| Hoe test ik een locatie? | [Proefvluchten](proefvluchten.md), [kaartlocaties](kaartlocaties.md) en [wegcontrole](wegcontrole.md) |
| Welke kaartgegevens horen bij een functie? | [Landschap](landschap.md), [sport en water](voorjaar.md), [varen](varen-en-verkennen.md) en [kastelen](kastelen-en-kaartcijfers.md) |

## Een release maken

Alleen voor een expliciete publicatieopdracht met schrijfrechten op de repository. Gebruik een clone, Git en de GitHub CLI. Controleer met `gh auth status` welk account actief is. Controleer de huidige branch en remote, vergelijk de laatste tag met de versie en kies een vrij versienummer. Onderstaande opdrachten gaan uit van de hoofdmap en een gecontroleerde, bijgewerkte `main`.

1. Zet met `npm version X.Y.Z --no-git-tag-version --ignore-scripts` de gekozen kaartversie in beide npm-bestanden. Vervang `X.Y.Z` door het echte nummer. Werk de documentatie bij. Voor een extensiewijziging beoordeel je de versie in `browser-extensie/manifest.json` apart.
2. Voer de [bouw- en browsercontroles](build.md) uit. Controleer de gewijzigde bestanden, selecteer gerichte paden met `git add` en bekijk `git diff --cached --stat` en `git diff --cached --check`. Commit de bedoelde bestanden. Controleer vóór push op conflicten en bestaande tags.
3. Maak een annotatietag op de commit. De volgende PowerShell-opdrachten lezen de versie uit het project. Stop bij een mislukte opdracht. Controleer de nieuwe clone volgens de eerste vijf minuten hierboven.

```powershell
$tag = 'v' + (Get-Content -Raw package.json | ConvertFrom-Json).version
git tag -a $tag -m "Nederland3D $tag"
git push --atomic origin main "refs/tags/$tag"
git ls-remote origin refs/heads/main "refs/tags/$tag^{}"
```

4. Maak met `gh release create $tag --draft --verify-tag --title "Nederland3D $tag"` een conceptrelease. Voeg de tekst van alleen de nieuwe versie toe, met absolute links naar bestanden op de tag. Start `gh workflow run release.yml --ref $tag`. Volg de run in GitHub Actions. Controleer beide zipbestanden, beide zelfstandige HTML-bestanden en de SHA-256-waarden uit de workflow tegen de geüploade bestanden.
5. Publiceer pas na een geslaagde controle met `gh release edit $tag --draft=false --latest`. Controleer dat de tag de nieuwste stabiele release is. Start dan `gh workflow run pages.yml --ref main`. De openbare kaart volgt de nieuwste stabiele sim-zip. Controleer na afloop de vier downloadlinks, de online simulatie en de versie in **Instellingen**.
