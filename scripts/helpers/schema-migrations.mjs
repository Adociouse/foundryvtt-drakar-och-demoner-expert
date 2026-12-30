/**
 * Schema-versionering för Actor-datamodellerna (character/npc).
 *
 * MEKANISMEN ÄR NATIV FOUNDRY, INTE EGENBYGGD: varje
 * `foundry.abstract.TypeDataModel` har en `static migrateData(source)`-hook (se
 * common/abstract/data.mjs i den installerade klienten) som Foundry redan
 * anropar automatiskt — vid världsuppstart för VARJE aktör, OCH vid
 * `Document#importFromJSON` (den inbyggda "Import Data"-menyn i
 * Actors-katalogen, ingen egen kod behövs för den delen). Den här filen tillför
 * en versionsstämpel och mappningsfunktionerna, eftersom Foundry inte känner till DoDE-specifika schemaförändringar (bara
 * sina egna kärnfältnamn).
 *
 * ANVÄNDNING: varje `TypeDataModel`-subklass som vill migreras lägger till
 * `schemaVersion: new fields.NumberField({initial: SCHEMA_VERSION})` i sitt
 * schema, och en `static migrateData(source) { ...migrera...; source.schemaVersion
 * = SCHEMA_VERSION; return super.migrateData(source); }`. Se actor-character.mjs
 * och actor-npc.mjs för de två nuvarande exemplen.
 *
 * STÅENDE REGEL: när ett fält byter form eller namn (inte bara läggs till —
 * ett NYTT fält med ett `initial`-värde behöver ingen migrering, gamla
 * dokument får bara defaultvärdet), lägg till en rad i SCHEMA_LOG nedan OCH
 * en motsvarande gren i rätt migrateFn. Ta ALDRIG bort en gammal migrerings-
 * gren "för att den inte behövs längre" — en värld som inte laddats sedan
 * flera versioner tillbaka måste fortfarande kunna hoppa förbi alla steg.
 */

/** Höj vid varje schemaförändring som kräver en migreringsgren. */
export const SCHEMA_VERSION = 2;

/**
 * Människoläsbar logg — komplement till SCHEMA_VERSION-numret, som bara
 * säger ATT något ändrats, inte VAD eller VARFÖR. Håll den här i synk med
 * migrateFn-grenarna nedan; en post per SCHEMA_VERSION-höjning.
 */
export const SCHEMA_LOG = [
  {
    version: 1,
    date: "2026-08-08",
    affects: ["character", "npc"],
    summary: "Första versionerade schemat. Migrerar den gamla 3-nivå `niva`-skalan "
      + "(vanlig/extraordinar/hjalte) "
      + "till nuvarande 4-nivå-skalan (vanlig/slumpens-hjalte/sann-hjalte/gudafodd). "
      + "⚠ extraordinar→sann-hjalte och hjalte→gudafodd är en tolkning utan bokstöd — "
      + "migreringen loggar en konsolvarning så att SL kan kontrollera BP-poolen på "
      + "en migrerad aktör."
  },
  {
    version: 2,
    date: "2026-09-16",
    affects: ["character"],
    summary: "Nytt fält `hjaltepoangEarned` (livstidstotal, för igenkänningsrisk-"
      + "beräkningen, RP s.64). Befintliga rollpersoner fylls i en gång av "
      + "hjaltepoangEarnedBackfilled-hooken i dode.mjs, inte av migrateData(), som "
      + "körs på varje partiell uppdatering."
  }
];

const LEGACY_NIVA_MAP = { extraordinar: "sann-hjalte", hjalte: "gudafodd" };

/**
 * Rollpersonens `niva`-fält, 3-nivå → 4-nivå. Se SCHEMA_LOG v1 för
 * mappningens motivering och ⚠-flaggan om att den inte är bokbelagd.
 * @param {object} source Rå källdata (muteras och returneras, samma
 *   konvention som DataModel#migrateData förväntar sig).
 */
export function migrateCharacterNiva(source) {
  const mapped = source?.niva ? LEGACY_NIVA_MAP[source.niva] : null;
  if (mapped) {
    console.warn(
      `DoDE schema-migrering: niva "${source.niva}" → "${mapped}" (schema v${SCHEMA_VERSION}). `
      + "Mappningen är ett rimlighetsval, inte källbelagt — kontrollera BP-poolen manuellt "
      + "på den här rollpersonen. Se scripts/helpers/schema-migrations.mjs SCHEMA_LOG."
    );
    source.niva = mapped;
  }
  return source;
}

/**
 * Är en exporterad fil gjord med en nyare version av systemet än den
 * installerade? Fält som den här versionen inte känner till skulle försvinna
 * utan spår vid en import, så filen avvisas med ett tydligt meddelande.
 * Äldre filer, och filer utan versionsuppgift, importeras och uppdateras som
 * vanligt. Måste läsa den råa filen: `migrateData` skriver över `schemaVersion`.
 * @param {string} json Innehållet i filen.
 * @returns {boolean} true om importen ska avbrytas.
 */
export function refuseNewerExport(json) {
  const data = JSON.parse(json);
  const stats = data?._stats ?? {};
  const { systemId, systemVersion } = stats.exportSource ?? stats;
  const newerSystem = systemId === game.system.id && !!systemVersion
    && foundry.utils.isNewerVersion(systemVersion, game.system.version);
  const fileSchema = Math.max(0, ...[data, ...(data?.items ?? [])].map((doc) => Number(doc?.system?.schemaVersion) || 0));
  if (!newerSystem && fileSchema <= SCHEMA_VERSION) return false;
  ui.notifications.error(game.i18n.format("DODE.Notify.Import.NewerVersion", {
    name: data.name ?? "",
    fileVersion: systemVersion ?? "?",
    fileSchema: fileSchema || "?",
    version: game.system.version,
    schema: SCHEMA_VERSION
  }), { permanent: true });
  return true;
}
