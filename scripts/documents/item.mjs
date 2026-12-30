import { refuseNewerExport } from "../helpers/schema-migrations.mjs";

/** Typerna som är låsta på en färdig rollperson. */
const LOCKED_TYPES = ["ras", "yrke", "fardighet", "besvarjelse", "minibesvarjelse", "formaga"];
// Erfarenhetspoängen från lyckade slag får alltid skrivas; de höjer inget förrän de växlas in.
const UNLOCKED_FIELDS = /^(_id|_stats|sort|flags|system\.ep|system\.schemaVersion)(\.|$)/;

/**
 * En `utrustning`/`vapen`/`rustning`-post med `system.activationSeconds` satt
 * ger bara sin `skillModifiers`-bonus en begränsad tid EFTER varje gång den
 * utrustas — se actor-character.mjs#prepareDerivedData, som läser
 * `flags.<id>.activeUntil` denna klass sätter.
 *
 * Enda hookpunkten för equip-växling — både arkets equip-knapp
 * (actor-character-sheet.mjs #onToggleEquip) och item-sheetens egen
 * `system.equipped`-checkbox går via ett `Item#update`, så `_preUpdate` här
 * fångar båda utan att någon av anropsplatserna behöver känna till laddnings-
 * eller tidsmekaniken.
 */
export default class DoDeItem extends Item {
  /** Hör det här till det som är låst på en färdig rollperson? Se DoDEActor#isCreationLocked. */
  get isCreationLocked() {
    return LOCKED_TYPES.includes(this.type) && !!this.actor?.isCreationLocked;
  }

  /** `options.characterProgress` sätts av träning, hjältepoäng och köp, se DoDEActor#_preUpdate. */
  #blockedByLock(options) {
    if (!this.isCreationLocked || options.characterProgress) return false;
    ui.notifications.warn(game.i18n.localize("DODE.Notify.Sheet.NotUnlocked"));
    return true;
  }

  /** @override */
  async _preCreate(data, options, user) {
    if (this.#blockedByLock(options)) return false;
    return super._preCreate(data, options, user);
  }

  /** @override */
  async _preDelete(options, user) {
    if (this.#blockedByLock(options)) return false;
    return super._preDelete(options, user);
  }

  /** @override */
  async importFromJSON(json) {
    if (refuseNewerExport(json)) return this;
    return super.importFromJSON(json);
  }

  /** @override */
  async _preUpdate(changes, options, user) {
    const touchesLocked = Object.entries(foundry.utils.flattenObject(changes)).some(([path, value]) =>
      !UNLOCKED_FIELDS.test(path) && !foundry.utils.equals(value, foundry.utils.getProperty(this._source, path)));
    if (touchesLocked && this.#blockedByLock(options)) return false;
    const wasEquipped = this.system.equipped === true;
    const willBeEquipped = foundry.utils.getProperty(changes, "system.equipped");
    const activating = willBeEquipped === true && !wasEquipped && this.system.activationSeconds;

    if (activating) {
      if (this.system.chargesRemaining === 0) {
        // Slut på laddningar — föremålet går att bära, men ger inte längre
        // sin tidsbegränsade bonus. Blockera INTE själva utrustningen (det
        // vore förvirrande — spelaren ska fortfarande kunna ha kvar/ta av
        // föremålet), bara aktiveringen.
      } else {
        foundry.utils.setProperty(changes, `flags.${game.system.id}.activeUntil`, game.time.worldTime + this.system.activationSeconds);
        if (typeof this.system.chargesRemaining === "number") {
          foundry.utils.setProperty(changes, "system.chargesRemaining", this.system.chargesRemaining - 1);
        }
      }
    }
    return super._preUpdate(changes, options, user);
  }
}
