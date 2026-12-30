/**
 * Systemets bilder i assets/ är WebP. Äldre världar, exporter och moduler kan
 * peka på de tidigare `.png`-sökvägarna; den här filen skriver om dem till
 * `.webp`. Bara sökvägar in i systemets egen assets-mapp ändras, aldrig
 * användarens egna bilder.
 */

const OLD_ASSET_PATH = /(systems\/drakar-och-demoner-expert\/assets\/[\w./-]+?)\.png\b/g;

/** Skriver om gamla sökvägar i alla strängar, rekursivt. Returnerar en ny struktur. */
export function rewriteAssetPaths(value) {
  if (typeof value === "string") return value.replace(OLD_ASSET_PATH, "$1.webp");
  if (Array.isArray(value)) return value.map(rewriteAssetPaths);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rewriteAssetPaths(v)]));
  }
  return value;
}

/**
 * Ändringarna som behövs för ETT dokuments egna fält, eller null. Inbäddade
 * dokument (items, sidor, tokens …) och en tokens `delta` hanteras var för sig.
 */
export function assetPathChanges(source, embeddedKeys = []) {
  const skip = new Set([...embeddedKeys, "_id", "_stats", "delta"]);
  const changes = {};
  for (const [key, value] of Object.entries(source)) {
    if (skip.has(key)) continue;
    const rewritten = rewriteAssetPaths(value);
    if (JSON.stringify(rewritten) !== JSON.stringify(value)) changes[key] = rewritten;
  }
  return Object.keys(changes).length ? changes : null;
}

/** Inbäddade samlingar på ett dokument: [[dokumentnamn, samling], …]. */
function embeddedCollections(doc) {
  return Object.entries(doc.constructor.metadata.embedded ?? {})
    .map(([name, key]) => [name, key, doc[key]])
    .filter(([, , collection]) => typeof collection?.values === "function");
}

/** Rättar ett ännu inte sparat dokument, inklusive allt inbäddat. */
function rewritePending(doc) {
  const embedded = embeddedCollections(doc);
  const changes = assetPathChanges(doc._source, embedded.map(([, key]) => key));
  if (changes) doc.updateSource(changes);
  if (doc._source.delta) {
    const delta = rewriteAssetPaths(doc._source.delta);
    if (JSON.stringify(delta) !== JSON.stringify(doc._source.delta)) doc.updateSource({ delta });
  }
  for (const [, , collection] of embedded) {
    for (const child of collection.values()) rewritePending(child);
  }
}

/** Rättar ett sparat dokument, inklusive allt inbäddat. Returnerar antal ändrade. */
async function migrateDocument(doc) {
  let count = 0;
  const embedded = embeddedCollections(doc);
  const changes = assetPathChanges(doc._source, embedded.map(([, key]) => key));
  if (changes) {
    await doc.update(changes);
    count++;
  }
  for (const [, , collection] of embedded) {
    for (const child of [...collection.values()]) count += await migrateDocument(child);
  }
  // En olänkad token sparar sina avvikelser i `delta`; de ändras via dess egen aktör.
  if (doc.documentName === "Token" && !doc.actorLink && doc.actor
    && JSON.stringify(doc._source.delta ?? null).match(OLD_ASSET_PATH)) {
    count += await migrateDocument(doc.actor);
  }
  return count;
}

const DOCUMENT_NAMES = ["Actor", "Item", "JournalEntry", "RollTable", "Macro", "Cards", "Playlist", "Scene", "ChatMessage", "User"];

/** Allt som skapas från nu (import, äventyr, äldre moduler) får rätt sökvägar. */
export function registerAssetPathHooks() {
  for (const name of [...DOCUMENT_NAMES, "Token", "Tile", "ActiveEffect", "JournalEntryPage"]) {
    Hooks.on(`preCreate${name}`, (doc) => rewritePending(doc));
  }
  // Import av en exporterad fil över ett befintligt dokument är en uppdatering, utan hooks.
  for (const name of DOCUMENT_NAMES) {
    const prototype = CONFIG[name]?.documentClass?.prototype;
    const importFromJSON = prototype?.importFromJSON;
    if (!importFromJSON) continue;
    prototype.importFromJSON = function (json) {
      return importFromJSON.call(this, rewriteAssetPaths(json));
    };
  }
  // Ett äventyr som importeras på nytt uppdaterar befintliga dokument utan preCreate.
  Hooks.on("preImportAdventure", (adventure, options, toCreate, toUpdate) => {
    for (const documents of Object.values(toUpdate ?? {})) {
      documents.forEach((data, i) => { documents[i] = rewriteAssetPaths(data); });
    }
  });
}

/** Går igenom hela världen. Aktörerna först, så att tokens ärver rättade värden. */
export async function migrateWorldAssetPaths() {
  let count = 0;
  let failed = 0;
  for (const name of DOCUMENT_NAMES) {
    for (const doc of [...(game.collections.get(name) ?? [])]) {
      try {
        count += await migrateDocument(doc);
      } catch (err) {
        failed++;
        console.error(`DoDE | Kunde inte uppdatera bildsökvägar i ${name} "${doc.name ?? doc.id}"`, err);
      }
    }
  }
  return { count, failed };
}
