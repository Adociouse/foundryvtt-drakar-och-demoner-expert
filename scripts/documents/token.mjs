/**
 * Token som respekterar en siktgräns på scennivån (`Level`), t.ex. dimma: i dagsljus ser en token annars
 * hela kartan så långt inga väggar skymmer.
 *
 * Gränsen är en flagga på nivån (`maxSightDistance`, i scenrutnätets enhet) och ställs in i nivåns eget
 * inställningsfönster. Den läggs på tokenens härledda värden, så varken aktören eller sparad tokendata ändras
 * och gränsen upphör när tokenen lämnar nivån. Kärnan använder räckvidden både för det som syns och för
 * det som sparas som utforskat.
 */
const SYSTEM_ID = "drakar-och-demoner-expert";
export const SIGHT_LIMIT_FLAG = "maxSightDistance";

/** Synsätt som bygger på vanlig syn. Övriga (t.ex. känna vibrationer) hindras inte av dimma. */
const LIMITED_MODES = ["lightPerception", "basicSight"];

/**
 * @param {Level} [level]
 * @returns {number} Siktgränsen, eller Infinity om nivån saknar en.
 */
export function levelSightLimit(level) {
  const limit = Number(level?.flags?.[SYSTEM_ID]?.[SIGHT_LIMIT_FLAG]);
  return limit > 0 ? limit : Infinity;
}

export default class DoDETokenDocument extends foundry.documents.TokenDocument {
  /** @override */
  _prepareDetectionModes() {
    super._prepareDetectionModes();
    // _source.level: `level` kan vara ett mellanvärde medan ett nivåbyte animeras.
    const limit = levelSightLimit(this.parent?.levels?.get(this._source.level));
    if ( limit === Infinity ) return;
    this.sight.range = Math.min(this.sight.range ?? Infinity, limit);
    for ( const id of LIMITED_MODES ) {
      const mode = this.detectionModes[id];
      if ( mode ) mode.range = Math.min(mode.range ?? Infinity, limit);
    }
  }
}

/** Fältet i nivåns inställningsfönster, och omritning av synen när gränsen ändras. */
export function registerSightLimitHooks() {
  Hooks.on("renderLevelConfig", (app, element) => {
    const name = `flags.${SYSTEM_ID}.${SIGHT_LIMIT_FLAG}`;
    if ( element.querySelector(`[name="${name}"]`) ) return;
    const limit = levelSightLimit(app.document);
    const units = app.document.parent?.grid.units ?? "";
    const { createNumberInput, createFormGroup } = foundry.applications.fields;
    const group = createFormGroup({
      label: game.i18n.localize("DODE.Scene.MaxSightDistance"),
      units,
      hint: game.i18n.localize("DODE.Scene.MaxSightDistanceHint"),
      input: createNumberInput({ name, value: limit === Infinity ? null : limit, min: 0, step: "any" })
    });
    const last = [...element.querySelectorAll(".form-group")].at(-1);
    if ( last ) last.after(group);
  });

  Hooks.on("updateLevel", (level, changes) => {
    if ( !foundry.utils.hasProperty(changes, `flags.${SYSTEM_ID}`) ) return;
    if ( !canvas.ready || (level.parent !== canvas.scene) ) return;
    for ( const token of canvas.tokens.placeables ) token.initializeVisionSource();
    canvas.perception.update({ refreshVision: true });
  });
}
