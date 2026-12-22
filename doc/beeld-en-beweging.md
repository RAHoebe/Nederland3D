# Beeld en beweging

Deze voorbeelden horen bij Nederland3D 1.13.0. Open de links in de [online simulatie](https://rahoebe.github.io/Nederland3D/) of kopieer het deel vanaf `#view=` achter je lokale HTML-bestandsnaam. De camerastand is reproduceerbaar. Mensen en voertuigen bewegen door.

## Korfbal in Leusden

Open [Antilopen](https://rahoebe.github.io/Nederland3D/#view=52.1308653,5.4127139,17.4,-12,24,1.5,42&light=day&season=summer). Kies **Dag** en **Zomer**, zonder vaste kalenderdatum. Zet onder **Instellingen → Kaartlagen** de optie **Fietsers en wandelaars** aan. Wacht zo nodig een aanval af. De ontvanger strekt de armen, vangt vóór de borst, trekt de bal iets in en draait naar de volgende speler. Beide handen horen bij de bal te blijven tot het moment van loslaten. Na twee doelpunten wisselen de viertallen van rol.

[![Een korfbalster vangt de bal met twee handen voor de borst](../screenshots/referentie/korfbal-vangen.png)](https://rahoebe.github.io/Nederland3D/#view=52.1308653,5.4127139,17.4,-12,24,1.5,42&light=day&season=summer)

**Controle voor ontwikkelaars.** De bal en de polsen gebruiken hetzelfde vangpunt. Controleer de overgang van vangen naar doorpassen, het schot en de vakwissel bij verschillende standen van Cartoon. De automatische test doorloopt 2.160 momenten in twee spelcycli. Zie `src/korfbal.js`, `src/matches.js` en `tests/extra-rendering.mjs`.

## Fietsers en wandelaars

Zoom in op een [fietspad in Amersfoort](https://rahoebe.github.io/Nederland3D/#view=52.1633812,5.3896677,7,-105.7370068502166,12,1.55,42&light=day&season=summer). Bekijk de ogen, wenkbrauwen, haren, schoenen en pedalen. Stadsfietsen en mountainbikes krijgen van dichtbij een eigen gezicht. Ook wandelaars, sporters, schaatsers en andere figuren hebben meer gezichtsdetails. De schaduw hoort op de grond te blijven. De paslengte hangt samen met de afgelegde afstand.

[![Fietser met herkenbaar gezicht en meebewegende trappers](../screenshots/referentie/fietser.png)](https://rahoebe.github.io/Nederland3D/#view=52.1633812,5.3896677,7,-105.7370068502166,12,1.55,42&light=day&season=summer)

De fietser is als testfiguur op een bestaand fietspad geplaatst. Op de gewone kaart bepaalt de simulatie wie er voorbijkomt. Controleer stilstaan, hervatten en terugzoomen. Verre modellen hebben minder onderdelen. De fiets behoudt één koplamp. Zie `src/wielen.js`, `src/vehicles.js`, `src/mens.js`, `src/figures.js` en `src/pasritme.js`.

## Boeggolven en kielzog

Ga naar [de zeilboten op het IJsselmeer](https://rahoebe.github.io/Nederland3D/#view=52.7350100,5.3311600,146,68,34,2,42&light=day&season=summer). Zet **Scheepvaart** en **Pleziervaart** aan en kies een zomerdag zonder storm. Zoom in op een boot. De boeggolf volgt de romp. Het kielzog wordt korter wanneer de kaart minder vrij water kan aantonen.

[![Zeilboot met boeggolf en schuimend kielzog op het IJsselmeer](../screenshots/referentie/kielzog.png)](https://rahoebe.github.io/Nederland3D/#view=52.7347585,5.3305482,41,98,28,2,42&light=day&season=summer)

Voor binnenwater gebruikt de kaart de afstand tot de dichtstbijzijnde oever of eilandrand. Zonder bruikbare wateromtrek kan het schuim wegblijven. Op zee begrenst de vooraf gecontroleerde route de ruimte. Het effect is een visuele benadering. Zie `src/flotilla.js`, `src/kielzog.js` en [Varen en verkennen](varen-en-verkennen.md).

## Meer vaste controlepunten

| Controlepunt | Waarop letten |
| --- | --- |
| [Doorwerth](https://rahoebe.github.io/Nederland3D/#view=51.9666809,5.7887975,49,-24,18,8,42&light=day&season=summer) | Leien, baksteen en raamglas. Vergelijk met de besneeuwde daken in de winter. |
| [Eemplein](https://rahoebe.github.io/Nederland3D/#view=52.1587983,5.3812972,84,-58,17,4,42&light=day&season=summer) | Lichtverloop in de winkelramen. Bij nacht behouden de ramen hun eigen verlichting. |
| [Sporen bij Amersfoort Centraal](https://rahoebe.github.io/Nederland3D/#view=52.1534787,5.3639107,50,-51,22,3,42&light=day&season=summer) | De wagons draaien geleidelijk en blijven op de spoorlijn. Volg een rijdende trein. |
| [Straat in Amersfoort](https://rahoebe.github.io/Nederland3D/#view=52.1455260,5.3940503,26,32,49,1,42&light=day&season=summer) | Velgen draaien bij lage snelheid en stoppen met de auto. Slijtage en naden lopen in de rijrichting. |
| [Bospark Ede](https://rahoebe.github.io/Nederland3D/#view=52.0687200,5.6657400,57,-12,24,3,42&light=day&season=summer) | Wisselende kroonbreedtes en tinten. Zoom uit, kom terug en wissel naar winter. De positie van de stam blijft gelijk. |
| [A28](https://rahoebe.github.io/Nederland3D/#view=52.1318538,5.3792630,220,72,37,2,42&light=day&season=summer) | Controleer de aansluiting van rijstroken, wegdek en markeringen rond de bocht. |

## Vergelijken op een andere computer

Gebruik dezelfde camerastand, schermresolutie, dagstand, seizoen en schuifstanden. Noteer **Instellingen → Beeld en licht → WebGL en scherpte** en de tekst van **Kopieer foutlocatie**. Laat de kaart eerst laden. Vergelijk vervolgens een stilstaand beeld en een bewegende camera op minstens één drukke en één rustige plek. Gewone schermverversing kan verschillen in rekentijd verbergen.

De standaardinstellingen voor renderschaal en schaduwresolutie zijn behouden. De extra details verschijnen vooral van dichtbij. Ramen en lak benaderen glans met kleurverlopen. Ze tonen geen exacte spiegeling van de omgeving. De screenshots dienen als visuele referentie. Een ander tijdstip, een andere videokaart of een andere zichtbare groep kan het beeld veranderen.
