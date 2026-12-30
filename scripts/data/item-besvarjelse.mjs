import { sourceField } from "./fields-source.mjs";
import { SCHEMA_VERSION } from "../helpers/schema-migrations.mjs";

const fields = foundry.data.fields;

/**
 * Besvärjelse (MAG s.8-13). CL = S - 2*(E-1), PSY-kostnad = E per effektgrad;
 * det är kastmekanik, inte modellerat på itemet — bara referensdata här.
 */
export default class DoDEBesvarjelseData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      // Schema-versionsstämpel — se scripts/helpers/schema-migrations.mjs.
      schemaVersion: new fields.NumberField({ required: false, integer: true, initial: SCHEMA_VERSION }),
      school: new fields.StringField({
        required: true,
        initial: "elementarmagi",
        choices: [
          // ⚠ "allman" är INTE en magiskola man kan lära sig — den finns inte i
          // DODE.magicSchools och går därför inte att välja i rollpersonsskaparens
          // magiskolesteg. Den märker de besvärjelser Formelboken listar under
          // rubriken "Allmänna besvärjelser" (tryckt s.1-4): Antimagi, Skingra,
          // Varseblivning, Beskyddare, Föryngra, Transfer, Livsförlängning,
          // Formelförbannelse samt magiska föremåls-ritualerna Laddning, Avläsa
          // magi, Sigill, Tidsinställning, Skingringsritual, Permanens och Nexus.
          //
          // Beslut: dessa ska kunna väljas av ALLA skolor. En magiker som kan en
          // godtycklig skola kan alltså lära sig dem — se magic-training.mjs
          // #schoolFvFor(), som för "allman" använder rollpersonens HÖGSTA
          // skolvärde i stället för att slå upp en skola som inte finns.
          //
          // Permanens och Nexus hör hit.
          "allman",
          "alkemi", "animism", "demonologi", "elementarmagi", "harmonism", "haxkonster",
          "illusionism", "mentalism", "nekromanti", "rostmagi", "spiritism", "stavmagi", "symbolism",
          // ⚠ Denna lista är en HANDDUPLICERAD kopia av DODE.magicSchools
          // (config.mjs) — required:true betyder att en besvärjelse med en
          // skola som saknas här TYST FALLER UR game.packs helt (0 dokument,
          // inget konsolfel). Håll de två listorna i synk för hand tills fältet
          // görs dynamiskt (choices: => Object.keys(DODE.magicSchools)).
          "portalmagi"
        ]
      }),
      // EP-pott intjänad i spel — REG s.45-46. ⚠ EP från äventyr är BUNDET till
      // den färdighet som tjänade in det ("noteras ett streck vid färdigheten"),
      // till skillnad från SL:s bonuspoäng som är fria (actor.system.ep.bonus).
      // Därför bor potten på itemet, inte på rollpersonen.
      // `earned` räknas upp av strecket, `spent` av köp i träningsfönstret —
      // båda ackumulerar, så historiken finns kvar när potten är tömd.
      // ⚠ Besvärjelser tjänar in EP på samma EP-STRECK som färdigheter, inte per
      // kastning: 1 EP första gången besvärjelsen används framgångsrikt efter
      // förra sömnen (MAG s.23), perfekt ger 1T3+1. `ticked` kryssas i vid
      // utdelning och kryssas ur vid vila, så samma besvärjelse inte kan ge EP
      // två gånger innan nästa sovperiod.
      ep: new fields.SchemaField({
        ticked: new fields.BooleanField({ required: false, initial: false }),
        earned: new fields.NumberField({ required: false, integer: true, initial: 0, min: 0 }),
        spent: new fields.NumberField({ required: false, integer: true, initial: 0, min: 0 })
      }),
      sValue: new fields.NumberField({ required: true, integer: true, initial: 1, min: 0 }),
      // Magisk kodex för just den här besvärjelsen — SB s.7. ⚠ Krävs för att
      // kunna ENSAMTRÄNA besvärjelsen: "för att lära sig den själv måste han
      // göra det ur en s.k. magisk kodex", 20-30 sidor handskriven text per
      // besvärjelse. Träning med lärare kräver ingen kodex.
      hasCodex: new fields.BooleanField({ required: false, initial: false }),
      duration: new fields.StringField({ required: false, initial: "" }),
      range: new fields.StringField({ required: false, initial: "" }),
      ritual: new fields.BooleanField({ required: false, initial: false }),
      kvick: new fields.BooleanField({ required: false, initial: false }),
      // Temporär ActiveEffect som besvärjelsen lägger på målet vid kastning.
      // `spellEffect` är en lista av AE-change-definitioner — normalt mot
      // `.bonus`-fält, mode 2 = ADD (CONST.ACTIVE_EFFECT_MODES.ADD), men varken
      // fält eller mode är låst av schemat. Kastlogiken
      // (DoDEActor#applySpellEffect) skapar en embeddad ActiveEffect på målet
      // med flags.<system.id>.source:"spell". `value` får innehålla en
      // `@E`-formel (samma konvention som instantEffect.formula, t.ex. "@E*5")
      // — löses upp EN gång vid kastningstillfället i applySpellEffect, inte
      // vid varje AE-tillämpning.
      //
      // ⚠ `spellDuration` — RESULTAT I STRIDSRUNDOR (Foundrys duration.rounds),
      // men FÄLTET SJÄLVT är en Roll-FORMEL-sträng, inte längre ett statiskt
      // heltal. ⚠ Enheten är FORTFARANDE bara stridsrundor — minut-/timbaserade
      // durationer måste fortfarande manuellt konverteras till rundor vid
      // kurering (SECONDS_PER_ ROUND, config.mjs, avgör omräkningen; ingen egen
      // minut/timme-enhet i schemat än, medvetet INTE löst av detta tillägg).
      // Tomt/"0" = ingen effekt (`ActiveEffect.duration` blir `{}`, samma "till
      // manuellt borttagen"-beteende som innan).
      spellDuration: new fields.StringField({ required: false, initial: "0" }),
      spellEffect: new fields.ArrayField(
        new fields.SchemaField({
          key: new fields.StringField({ required: true, initial: "system.attributes.sty.bonus" }),
          mode: new fields.NumberField({ required: true, integer: true, initial: 2 }),
          value: new fields.StringField({ required: true, initial: "" }),
          // per-kast attributval (Öka/Minska, Formelboken s.5-6: kastaren
          // väljer VILKEN grundegenskap varje kastning). `key` bär
          // platshållaren "$CHOICE" (t.ex. "system.attributes.$CHOICE.bonus"),
          // löst upp i kast-DIALOGEN (spell-dialog.mjs, inte en popup vid
          // applicering). Återanvänder consumeItem()s redan byggda
          // "$CHOICE"-mönster (actor.mjs). Tomt = erbjud alla sju
          // grundegenskaper (samma default som consumeItem).
          choiceOptions: new fields.ArrayField(
            new fields.StringField({ choices: ["sty", "sto", "fys", "smi", "int", "psy", "kar"] }),
            { required: false, initial: [] }
          ),
          // Bara relevant för minskande värden. Minska (s.5) har en egen
          // bokflagga — "omöjligt att minska en grundegenskap till ett värde
          // lägre än 1" — som applySpellEffect (actor.mjs) genomdriver genom
          // att klampa den resolverade deltan mot målets LEVANDE
          // attributstotal. Explicit opt-in per spellEffect-post, INTE ett
          // universellt motorbeteende — Kraftrop/Snabbhet/Långsamhet rörs
          // medvetet inte av detta.
          floorAtOne: new fields.BooleanField({ required: false, initial: false })
        })
      ),
      // CL-breda färdighetsbuffar (Själskraft m.fl.) — SKILT från spellEffect
      // ovan av samma tekniska skäl som weaponEffect nedan:
      // `skillModifierTotals` (actor-character.mjs) är en LIVE GETTER, aldrig
      // ett skrivbart schemafält — en AE:s changes[] kan därför aldrig rikta
      // sig mot den. Löst genom att ÅTERANVÄNDA det redan befintliga
      // GM-effekt-systemet (DODE.addActorEffect m.fl., config.mjs) i stället
      // för att bygga en ny parallell mekanism. skillKey:"*" = ALLA färdigheter
      // (Själskrafts "alla färdighetskast"); ett specifikt skillKey vore samma
      // mekanism för en framtida, smalare buff. `value` är en Roll-formel
      // (samma @E-konvention som spellEffect.value) — se
      // DoDEActor#applySkillEffect (actor.mjs).
      skillEffect: new fields.ArrayField(
        new fields.SchemaField({
          skillKey: new fields.StringField({ required: true, initial: "*" }),
          value: new fields.StringField({ required: true, initial: "" })
        })
      ),
      // Vapen-Item-riktad besvärjelse (Förtrolla/Förbanna vapen) — bara
      // relevant när targetMode:"weapon" (nedan). `spellEffect[].key` löser mot
      // AKTÖRENS eget schema och kan därför ALDRIG rikta sig mot ett specifikt
      // vapen-Items `system.damage` etc. — se DoDEActor#applyWeaponEnchantment
      // (actor.mjs) för hur bonusarna i praktiken bärs (som flaggor på en
      // aktörs-AE, aldrig som en mutation av vapnets egna data).
      // `clBonus`/`damageBonus` är Roll-formler (samma `@E`-konvention som
      // spellEffect.value) — t.ex. Förtrolla vapens "+1 CL/E, +1 skada/E" blir
      // `clBonus:"@E"`, `damageBonus:"@E"`. `materialOverride` uttrycker "kan
      // skada varelser som kräver magiska vapen" — samma `material`-vokabulär
      // och `ammoMaterial`-mekanism som för ammunition, se attack.mjs.
      weaponEffect: new fields.SchemaField({
        clBonus: new fields.StringField({ required: false, initial: "" }),
        damageBonus: new fields.StringField({ required: false, initial: "" }),
        materialOverride: new fields.StringField({
          required: false, initial: "", blank: true, choices: ["", "silver", "magical"]
        })
      }),
      // Momentan HP-förändring vid kastning (skada/läkning) — separat från
      // spellEffect ovan, som bara kan skapa varaktiga.bonus-ActiveEffects.
      // `formula` följer samma tärningsformel-konvention som item-vapen.mjs:s
      // `damage`-fält (t.ex. "1T6*@E"), där @E ersätts med kastets effektgrad
      // vid upplösning (scripts/rolls/spell.mjs).
      instantEffect: new fields.SchemaField({
        kind: new fields.StringField({ required: false, initial: "none", choices: ["none", "damage", "heal"] }),
        formula: new fields.StringField({ required: false, initial: "" }),
        // Vilken resurs kind:"damage"/"heal" påverkar.
        resource: new fields.StringField({ required: false, initial: "hp", choices: ["hp", "psy"] })
      }),
      // Skadetyp för instantEffect.kind:"damage" — matchas mot en aktörs
      // `resistances[]` (actor-character.mjs/actor-npc.mjs) via
      // CONFIG.DODE.resolveResistance. "none" = ingen resistans möjlig (t.ex.
      // rent mentala effekter utan en fysisk skadekälla). "magic" — en samlad
      // "ren kraftskada"-kategori för besvärjelser som inte passar något
      // grundelement (Lindskiarnen, MBX2 s.64). ⚠ INTE samma kanal som
      // vapenanfallens `"weapon"`-typ (se fields-resistances.mjs) — en
      // besvärjelse kan aldrig deklarera `damageType:"weapon"`, choices-listan
      // saknar den medvetet.
      damageType: new fields.StringField({
        required: false,
        initial: "none",
        choices: ["none", "physical", "fire", "cold", "acid", "lightning", "poison", "mental", "magic"]
      }),
      // Foundry-kärnans egen status-id (samma sex som attack-dialog.mjs:s
      // PARRY_BLOCKING_STATUSES + t.ex. "blind") att toggla vid lyckad
      // kastning — skilt från spellEffect, som bara ändrar .bonus-fält och
      // aldrig kan uttrycka en riktig statustoggle.
      statusEffect: new fields.StringField({ required: false, initial: "" }),
      // Räddningsslag — kopplar mot DODE.rollResistance/resistanceTarget (config.mjs, Motståndstabellen,
      // SL s.34/RP s.37-38). "attribute-save" = ett äkta slumpmässigt
      // attribut-vs-SG-slag (rädsla/mental påverkan). Skilt från
      // resistances[].overcomeE (actor-character.mjs), som är en
      // deterministisk taltröskel utan slag ("övervinna MED E").
      resistedBy: new fields.StringField({ required: false, initial: "none", choices: ["none", "attribute-save"] }),
      // Bara relevant när resistedBy:"attribute-save". Dynamiska choices (samma
      // mönster som fields-source.mjs:s sourceField) i stället för en hårdkodad
      // kopia av DODE.attributes nycklar.
      saveAttribute: new fields.StringField({
        required: false, initial: "", blank: true,
        choices: () => ["", ...Object.keys(CONFIG.DODE?.attributes ?? {})]
      }),
      // Svårighetsgrad för räddningsslaget — en fritt AUKTORERAD nivå (samma
      // DODE.difficultyGrades-skala som Motståndstabellen redan använder), INTE
      // en härledd formel från effektgrad.
      saveDifficulty: new fields.StringField({
        required: false, initial: "normalt",
        choices: ["mycket-latt", "latt", "normalt", "svart", "mycket-svart", "extremt-svart"]
      }),
      // Drar Skräcktabellen (packs/tabeller) vid ETT misslyckat räddningsslag
      // mot den här besvärjelsen — Rädsla/Panik/Terror-mönstret.
      // Bara meningsfullt tillsammans med resistedBy:"attribute-save".
      triggersFearTable: new fields.BooleanField({ required: false, initial: false }),
      // Hur besvärjelsen väljer mål — informerar kast-UI:t, ingen motorlogik i
      // sig. "multi"/"area" återanvänder Anfallsdialogens redan byggda
      // flermåls-loop-mönster (game.user.targets). "split" (se Eld:
      // "Temperaturhöjning i 1 m sfär vid målet... alternativt E sfärer med
      // lägre skada"). Skiljer sig från "multi" (varje mål får HELA effekten
      // dupplicerad) — "split" delar EN delad pool av effektgrad-tärningar
      // mellan valfritt antal mål (1..E), fler mål = färre tärningar/mål. Se
      // spell.mjs#resolveSpellCast för beräkningen. "weapon" — besvärjelsen
      // riktar sig mot ETT av måltokenets vapen-Items i stället för aktörens
      // egna schema. Konsumeras av spell-dialog.mjs (visar en vapen-väljare
      // efter mål-valet) och spell.mjs (grenar till applyWeaponEnchantment i
      // stället för instantEffect/statusEffect/spellEffect).
      targetMode: new fields.StringField({
        required: false,
        initial: "single",
        choices: ["self", "touch", "single", "multi", "area", "split", "weapon"]
      }),
      // Vilken NPC-`creatureType` (actor-npc.mjs) besvärjelsen enligt boken
      // FAKTISKT är avsedd mot (INTE en blockering, se
      // CONFIG.DODE.spellTargetWarning i config.mjs och
      // spell.mjs#resolveSpellCast). Tomt = ingen restriktion (dagens beteende,
      // oförändrat). ETT val räcker — varje sourcad restriktion hittills
      // (Andeslag→spirit, Krossa odöd→undead-corporeal,
      // Elementarskydd→elemental, Bota varulv→lycanthrope m.fl.) pekar ut EN
      // kategori, aldrig flera. Rollpersoner har inget `creatureType` och
      // varnas alltså aldrig av detta fält.
      targetRestriction: new fields.StringField({
        required: false, initial: "", blank: true,
        choices: ["", "undead-corporeal", "spirit", "demon", "elemental", "lycanthrope"]
      }),
      // Den efterfrågade "stödkolumn för battle" — flaggar besvärjelser
      // som är relevanta att visa/filtrera i en stridssituation, till
      // skillnad från de ~150 rent narrativa/utility-besvärjelserna (Karta,
      // Levitation, Väderförutsägelse m.fl.) som inte behöver någon av
      // fälten ovan. Ren kureringsflagga, ingen motorlogik läser den än.
      battleRelevant: new fields.BooleanField({ required: false, initial: false }),
      // Bok + sida — se fields-source.mjs.
      source: sourceField(),
      description: new fields.HTMLField({ required: false, initial: "" })
    };
  }

  prepareDerivedData() {
    // Vad som faktiskt går att lägga på ett köp just nu.
    this.ep.available = Math.max(0, this.ep.earned - this.ep.spent);
  }

  /** Se scripts/helpers/schema-migrations.mjs. Inga besvärjelse-specifika grenar än. */
  static migrateData(source) {
    source.schemaVersion = SCHEMA_VERSION;
    return super.migrateData(source);
  }
}
