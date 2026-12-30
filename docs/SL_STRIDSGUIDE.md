# SL-guide till stridsmekanikens kantfall

> Kantfall i de delar av striden som systemet automatiserar, och vad SL kan göra åt dem. Regler som inte är automatiserade finns i [guiden för specialanfall](SPECIALANFALL_SL_GUIDE.md).

---

## Vapenförtrollning (Förtrolla vapen / Förbanna vapen)

- **Ingen egen "ta bort i förtid"-knapp.** Förtrollningen är en vanlig temporär ActiveEffect på KASTARENS (eller mottagarens) aktör, INTE på själva vapnet. Vill SL/spelaren avbryta förtrollningen innan tiden runnit ut (vapnet krossas, en Skingra-besvärjelse, ett rent narrativt skäl) — ta bort den för hand via aktörens **Effects**-flik på karaktärsarket.
- **Förtrollningen följer INTE vapnet om det byter ägare.** Flaggan som pekar ut "vilket vapen är detta" sitter på AKTÖREN som mottog besvärjelsen, inte på vapen-Itemet. Ger en förtrollad karaktär bort sitt vapen (eller tappar det) till en annan varelse under effektens varaktighet, följer bonusen INTE med till den nya bäraren. SL avgör om det är rimligt i stunden — de flesta bord vill nog att det INTE följer med, annars blir "förtrolla mitt vapen, kasta det till bundsförvanten" en genväg ingen bok beskriver eller ens förutsätter.
- **Två samtidiga förtrollningar på samma vapen staplas oberoende i stället för att ta ut varandra.** Boken säger att Förbanna vapen "motverkas av" Förtrolla vapen, men systemet hanterar inte det automatiskt. Råkar båda vara aktiva på samma vapen samtidigt adderas/subtraheras de bara var för sig. SL kan välja att döma det manuellt (t.ex. låta den senast lagda vinna, eller låta dem faktiskt ta ut varandra för hand) om situationen uppstår.
- **Effektgraden avgör bara bonusens STORLEK, inte om besvärjelsen "biter"** — till skillnad från en attack mot en varelse finns ingen CL-kontroll mot ett livlöst föremål. En lyckad kastning ger alltid full effekt (samma princip som Förstärka).

---

## Terräng på kartan (träsk, djup snö, klättring …)

- **SLB s.15, ordagrant:** *"En person som vadar i ett träsk … har sin fulla förflyttningsförmåga minskad, men det är SL som avgör hur mycket."* Böckerna ger ingen terrängtabell, så systemet har ingen egen terrängmodell.
- **Verktyget är Foundrys inbyggda Region-beteende "Modify Movement Cost"** (Scenens **Regions**-flik → rita en region över träsket/snön/den branta backen → lägg till beteendet **Modify Movement Cost** → sätt en svårighetsgrad per rörelsetyp, t.ex. gång ×2 eller ×3). Kostnaden slår automatiskt igenom i `system.movement`-budgeten och syns direkt i DoDE:s egen linjalfärgning — ingen extra knapp eller inställning i DoDE-systemet.
- **Sätt svårigheten till `null`** (tom/"ofarbar") för att göra en ruta helt oframkomlig — en mur av törnen, en bråant klippkant, ett bottenlöst träsk. Regionen blockerar då draget helt i stället för att bara fördyra det.
- **SL avgör siffran i stunden**, precis som boken säger — det finns ingen "rätt" multiplikator att slå upp. En rimlig tumregel: lätt terräng (grus, lågt gräs) ×1,5, besvärligt (djup snö, löst grus i uppförsbacke) ×2-3, mycket besvärligt (träsk, djup lera) ×4 eller mer.
- **Gäller per rörelsetyp** (gång/simning/flygning/…), så en region kan t.ex. göra vadande dyrare utan att påverka flygande varelser alls.

---

## Höjd och räckvidd ("balkongfallet")

- **DoD-böckerna har ingen egen höjdregel**. Foundrys egen 3D-mätning används i stället: tokens `elevation`-fält är en riktig del av avståndsberäkningen, inte bara en kosmetisk siffra på arket.
- **Praktisk konsekvens:** en token på en balkong (`elevation` t.ex. 3) och en token i baren nedanför (`elevation` 0) mäts på RIKTIGT avstånd genom 3D-rymden, inte bara det platta kartavståndet. Är avståndet därmed större än ett närstridsvapens räckvidd nekar systemet automatiskt närstridsanfallet — "utom räckhåll".
- **SL:s ansvar:** sätt `elevation` korrekt på tokens som faktiskt befinner sig på en annan nivå (balkong, tak, en scen med `Level`-våningsplan) — annars uteblir effekten helt eftersom alla tokens annars ligger kvar på elevation 0 och mäts platt. Avståndsvapen (pilbåge, kastspjut) påverkas likaså av det verkliga 3D-avståndet, inte bara det platta.

---

## Monsters rörelselinjal — bara vissa `movement`-texter styr färgen

- Ett NPC/monster-actors `system.movement` är alltid fritext ur boken ("L36", "F30/L26", "0 (orörligt)", ibland ren prosa som "Teleportation, obegränsat avstånd"). Linjalen försöker läsa ut ett `<bokstav><tal>`-mönster (L/F/S/B/A, se "Förflyttningsförmåga"-regelsidans "Monstrens förflyttningskoder") och väljer rätt delvärde utifrån VILKEN rörelsetyp draget faktiskt sker som (gång/flyg/simning/...).
- **Går texten inte att tolka alls (ren prosa, "0 (orörligt)" utan kod) uteblir färgläggningen helt** för den token — linjalen ritas fortfarande, bara utan DoD:s nivåfärger. Inget felmeddelande, inget konsolfel.
- **Parentetiska tillägg efter huvudkoden räknas INTE** — "L18 (L80 i max 15 s)" ger budget 18, inte 80; sprintburstar/formskiften/villkor syns bara i själva textfältet, inte i linjalens siffra. SL som vill visa ett sådant undantag får bedöma det manuellt.

## Simma i rustning/börda — synlig indikator, ingen spärr

- Karaktärsarket visar en "Kan inte simma"-rad (samma amber-färg som belastningsindikatorn) när ANTINGEN utrustad rustning (Rollpersonen s.55, gäller oavsett vikt) ELLER börda (Spelarboken s.44, `encumbrance.noSwimRunSprint`) blockerar simning. Två oberoende bokkällor, en kombinerad UI-rad.
- **Rent informativt — ingen mekanisk spärr**. En spelare kan fortfarande försöka simma i rustning; SL avgör konsekvensen (se "Drunkning" i [guiden för specialanfall](SPECIALANFALL_SL_GUIDE.md) för de exakta siffrorna).
- Gäller bara `character`-aktörer — NPC:er har ingen `encumbrance`/`canSwim`-beräkning (bara fritextfältet `movement`, se ovan).

---

## Ryttare↔riddjur — auto-följning, ingen spärr

*Reglerna för strid till häst finns på regelsidan "Ridning & riddjur". Det här avsnittet gäller verktyget.*

- **Montera:** markera ryttarens token, targeta (högerklicka → Target) riddjurets token, kör `game.dode.mountToken()` i konsolen eller via ett hotbar-makro. Ryttaren snäpper direkt till riddjurets position och följer den automatiskt varje gång riddjuret flyttas (kostnadsfri, väggignorerande `"displace"`-förflyttning — syns inte som ett eget drag i rörelselinjalen).
- **Kliva av:** `game.dode.dismountToken()` (samma tokenval). Ryttaren stannar kvar där hen befinner sig — följer inte längre riddjuret.
- **Ingen spärr mot att flytta ryttaren manuellt** medan kopplingen är aktiv — SL kan alltså dra av en ryttare från hästryggen (t.ex. slungad ur sadeln, se "Ridning &amp; riddjur") utan att först behöva komma ihåg att kliva av; kopplingen ligger kvar tills den uttryckligen tas bort, men syns inte förrän riddjuret nästa gång flyttas.
- **Ingen knapp i gränssnittet** — verktyget körs från konsolen eller ett makro.
- Tas riddjurets token bort från scenen (t.ex. via "Rensa besegrade NPC-token") försvinner ryttarens koppling automatiskt.
