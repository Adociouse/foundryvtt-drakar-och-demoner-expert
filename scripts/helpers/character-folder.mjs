/**
 * Nya rollpersoner från guiden läggs i mappen "Rollpersoner" i aktörslistan.
 * Bara en spelledare får skapa mappar i Foundry. Saknas mappen när en spelare
 * gör sin rollperson skapar därför spelledarens klient den och flyttar dit den.
 */

const FOLDER_NAME = "Rollpersoner";

/** Mappen på översta nivån i första hand, annars en undermapp med samma namn. */
function findCharacterFolder() {
  const folders = game.folders.filter((folder) => folder.type === "Actor" && folder.name === FOLDER_NAME);
  return folders.find((folder) => !folder.folder) ?? folders[0] ?? null;
}

let creating = null;

/**
 * Mappens id, eller null när den saknas och användaren inte får skapa den.
 * Två rollpersoner som blir klara samtidigt delar på samma nya mapp.
 */
export async function characterFolderId() {
  const existing = findCharacterFolder();
  if (existing) return existing.id;
  if (!game.user.isGM) return null;
  creating ??= Folder.create({ name: FOLDER_NAME, type: "Actor", color: "#2f6d3a" }).finally(() => { creating = null; });
  return (await creating)?.id ?? null;
}

/** `options.fromCharacterWizard` sätts av guiden och följer med till alla klienter. */
export function registerCharacterFolderHook() {
  Hooks.on("createActor", async (actor, options) => {
    if (!options.fromCharacterWizard || actor.folder || !game.users.activeGM?.isSelf) return;
    const folder = await characterFolderId();
    if (folder) await actor.update({ folder });
  });
}
