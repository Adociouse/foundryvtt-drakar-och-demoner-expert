import { rollFV } from "../rolls/fv-roll.mjs";
import { rollDamage, combineDamageFormula } from "../rolls/damage-roll.mjs";
import { refuseNewerExport } from "../helpers/schema-migrations.mjs";

/**
 * @param {Item} item Källan — "besvarjelse" eller "utrustning".
 * @param {Array<{key:string, mode?:number, value:string}>} changes Redan filtrerade changes.
 * @param {{sourceKind:string, duration?:object}} opts `sourceKind` blir flags.<system.id>.source.
 */
function buildTemporaryEffectData(item, changes, { sourceKind, duration = {} }) {
  return {
    name: item.name,
    img: item.img,
    changes: changes.map((c) => ({ key: c.key, mode: c.mode ?? CONST.ACTIVE_EFFECT_MODES.ADD, value: String(c.value) })),
    duration,
    origin: item.uuid,
    transfer: false,
    disabled: false,
    [`flags.${game.system.id}.source`]: sourceKind,
    [`flags.${game.system.id}.sourceName`]: item.name
  };
}

/**
 * Löser upp "$CHOICE"-platshållaren i en AE-change-key mot ett spelarvalt
 * attribut (t.ex. "system.attributes.$CHOICE.bonus" → "system.attributes.sty.bonus").
 * Delad mellan `consumeItem` och `applySpellEffect` — identisk substitution,
 * bara skillnaden VAR valet görs (en DialogV2 vid applicering för konsumerbara
 * föremål, en <select> i kast-dialogen för besvärjelser, se spell-dialog.mjs).
 * @param {string} key
 * @param {string|null} chosenAttribute
 */
function resolveChoiceKey(key, chosenAttribute) {
  return key.includes("$CHOICE") && chosenAttribute ? key.replaceAll("$CHOICE", chosenAttribute) : key;
}

export default class DoDEActor extends Actor {
  /**
   * Är rollpersonen låst för den här användaren? En färdig rollpersons ras,
   * yrke, ålder, grundvärden, färdigheter, besvärjelser och särskilda förmågor
   * ändras bara av spelledaren, eller av spelaren när spelledaren har låst upp
   * den med hänglåset på arket. Pengar, utrustning och poäng påverkas inte, och
   * tränings- och hjältepoängsfönstren fungerar som vanligt.
   */
  get isCreationLocked() {
    return this.type === "character" && !game.user.isGM && !this.getFlag(game.system.id, "wizardUnlocked");
  }

  /**
   * En tom rollperson som en spelare skapar utan guiden är inte färdig, så den
   * börjar upplåst. Kopior av färdiga rollpersoner börjar låsta.
   * @override
   */
  async _preCreate(data, options, user) {
    if (await super._preCreate(data, options, user) === false) return false;
    if (this.type !== "character" || user.isGM) return;
    const unlocked = !this.items.size && data.flags?.[game.system.id]?.wizardUnlocked !== false;
    this.updateSource({ [`flags.${game.system.id}.wizardUnlocked`]: unlocked });
  }

  /**
   * `options.characterProgress` släpper igenom det spelaren har betalat för i
   * spel, till exempel en grundegenskap höjd med hjältepoäng. Samma flagga
   * gäller för färdigheter och förmågor, se DoDeItem.
   * @override
   */
  async _preUpdate(changes, options, user) {
    if (this.isCreationLocked && !options.characterProgress && changes.system) {
      const { system } = changes;
      let blocked = false;
      for (const [key, attribute] of Object.entries(system.attributes ?? {})) {
        if (attribute?.value === undefined) continue;
        blocked ||= attribute.value !== this._source.system.attributes[key]?.value;
        delete attribute.value;
      }
      if (system.alder !== undefined) {
        blocked ||= system.alder !== this._source.system.alder;
        delete system.alder;
      }
      if (system.specialAbilities !== undefined) {
        blocked ||= !foundry.utils.equals(system.specialAbilities, this._source.system.specialAbilities);
        delete system.specialAbilities;
      }
      if (blocked) ui.notifications.warn(game.i18n.localize("DODE.Notify.Sheet.NotUnlocked"));
    }
    return super._preUpdate(changes, options, user);
  }

  /**
   * Import ersätter hela rollpersonen, så för en spelare gäller samma lås som i
   * guiden. En spelares import låser rollpersonen igen, precis som en sparning.
   * @override
   */
  async importFromJSON(json) {
    if (this.isCreationLocked) {
      ui.notifications.warn(game.i18n.localize("DODE.Notify.Sheet.NotUnlocked"));
      return this;
    }
    if (refuseNewerExport(json)) return this;
    const imported = await super.importFromJSON(json);
    if (this.type === "character" && !game.user.isGM) {
      await this.setFlag(game.system.id, "wizardUnlocked", false);
    }
    return imported;
  }

  /** @param {Item} item En "fardighet"-item ägd av denna actor. */
  async rollSkill(item) {
    if (!item) return;
    // `item` följer med så slagkortet kan erbjuda SL ett EP-streck vid lyckat
    // slag — REG s.45, se helpers/ep.mjs. Färdighetsmodifierare läggs på HÄR,
    // inte i item.system.total — de är en separat, live-summerad lager från
    // formaga-/utrustningsitem, se actor-character.mjs#prepareDerivedData.
    // Vapengrupper (RP s.60) är samma slags separat lager, se
    // actor-character.mjs#computeWeaponGroupBonus. Wildcard-bucketen "*"
    // (CL-breda färdighetsbuffar, Själskraft m.fl.) — DODE.namedSkillModEffects
    // (config.mjs) lagrar en GM-effekt med skillKey:"*" som en egen bucket i
    // skillModifierTotals, precis som vilket annat skillKey som helst. Läggs på
    // ALLTID, ovanpå en eventuell namngiven träff — ingen kollisionsrisk, ingen
    // riktig färdighet har någonsin skillKey==="*".
    const skillMods = this.system.skillModifierTotals ?? {};
    const modifier = (skillMods[item.system.skillKey] ?? 0) + (skillMods["*"] ?? 0);
    const weaponGroupBonus = this.system.weaponGroupBonusTotals?.[item.system.skillKey] ?? 0;
    return rollFV({ actor: this, label: item.name, fv: item.system.total + modifier + weaponGroupBonus, item });
  }

  /** @param {number} index Index i NPC:ns system.attacks-array. */
  async rollAttack(index) {
    const attack = this.system.attacks?.[index];
    if (!attack) return;
    return rollFV({ actor: this, label: attack.name || "Anfall", fv: attack.fv });
  }

  /** @param {number} index Index i NPC:ns system.attacks-array. */
  async rollAttackDamage(index) {
    const attack = this.system.attacks?.[index];
    if (!attack?.damage) return;
    return rollDamage({ actor: this, label: `${attack.name || "Anfall"} (skada)`, formula: attack.damage });
  }

  /**
   * @param {Item} item En "vapen"-item ägd av denna actor. Skadebonus läggs
   * alltid på för rollpersoner — undantaget lönnmördarens bakhugg är inte
   * specialhanterat än.
   */
  async rollWeaponDamage(item) {
    if (!item) return;
    const formula = combineDamageFormula(item.system.damage, this.system.damageBonus ?? "");
    return rollDamage({ actor: this, label: `${item.name} (skada)`, formula });
  }

  /**
   * Kastar en besvärjelse: CL = S - 2*(E-1), PSY-kostnad = E vid lyckat slag,
   * halva E (avrundat till magikerns fördel, min 1) vid perfekt, full E vid
   * fummel (+ en riktig dragning på Snedtändningstabellen, se
   * CONFIG.DODE.rollSnedtandningstabell). Inget PSY-avdrag vid vanligt
   * misslyckat slag.
   *
   * Förenkling: `item.system.sValue` (besvärjelsens tabellerade skolvärde)
   * används som skicklighetsvärde (S) i CL-formeln. Egentligen är S kastarens
   * PERSONLIGA skicklighet i just den besvärjelsen (kan skilja sig från
   * skolvärdet och höjas separat via erfarenhet), men ingen sådan
   * per-besvärjelse-träning är modellerad ännu. Flaggat, inte löst.
   */
  async castSpell(item, effektgrad = 1) {
    if (!item) return;
    const E = Math.max(1, Math.floor(effektgrad) || 1);
    const cl = item.system.sValue - 2 * (E - 1);
    const { outcome } = await rollFV({ actor: this, label: `${item.name} (E${E})`, fv: cl });

    let psyCost = 0;
    if (outcome === "perfekt") psyCost = Math.max(1, Math.ceil(E / 2));
    else if (outcome === "lyckat" || outcome === "fummel") psyCost = E;
    else if (outcome === "misslyckat") psyCost = 1;

    if (psyCost > 0) {
      const current = this.system.resources?.psy?.value ?? this.system.resources?.psy?.max ?? 0;
      await this.update({ "system.resources.psy.value": Math.max(0, current - psyCost) });
    }

    if (psyCost > 0 || outcome === "fummel") {
      let note = game.i18n.localize("DODE.Chat.PsySpent", { amount: psyCost });
      const rolls = [];
      if (outcome === "fummel") {
        const draw = await CONFIG.DODE.rollSnedtandningstabell(E);
        if (draw) {
          note = game.i18n.localize("DODE.Chat.PsySpentMishap", { amount: psyCost, name: draw.result.name, description: draw.result.description })
            + (draw.fobi ? " " + game.i18n.localize("DODE.Chat.PhobiaPrefix") + ` <strong>${draw.fobi.result.name}</strong>. ${draw.fobi.result.description}` : "");
          rolls.push(draw.roll);
          if (draw.fobi) rolls.push(draw.fobi.roll);
        } else {
          note = game.i18n.localize("DODE.Chat.PsySpentMishapNoTable", { amount: psyCost });
        }
      }
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        content: `<p>${note}</p>`,
        rolls, sound: rolls.length ? CONFIG.sounds.dice : null
      });
    }
  }

  /**
   * Lägger en besvärjelses temporära ActiveEffect på ett mål. Skapar en embeddad
   * ActiveEffect med duration.rounds = besvärjelsens spellDuration och flaggorna
   * flags.<system.id>.source:"spell" + flags.<system.id>.spellName. Changes riktas
   * normalt mot `.bonus`-fält (samma mönster som ras-/ålders-AE:erna redan
   * använder, se actor-character.mjs#prepareDerivedData) via mode ADD, men
   * fältet/moden är fritt — schemat tvingar inget.
   *
   * ⚠ **Är nu KOPPLAD in i den riktiga kast-vägen** (spell-dialog.mjs →
   * resolveSpellCast/applySpellResult, se spell.mjs) — karaktärsarkets "Kasta"-
   * knapp använder den vägen, INTE den enkla `castSpell()` nedan.
   *
   * Foundrys ActiveEffect-changes stöder ingen `@E`-substitution vid
   * TILLÄMPNINGSTILLFÄLLET (till skillnad från vår egen Roll-baserade
   * instantEffect-hantering) — lösningen är samma som där: lösa upp formeln EN
   * gång, HÄR, vid kastningstillfället, och spara det FÄRDIGA talet i AE:n.
   * Samma `@E`/`@{E}`-konvention som instantEffect.formula redan använder (se
   * item-besvarjelse.mjs).
   *
   * @param {Item} item En "besvarjelse"-item med spellEffect/spellDuration.
   * @param {Actor} [target=this] Aktören effekten läggs på (default: kastaren själv).
   * @param {number} [effektgrad=1] Kastets effektgrad — löser upp `@E`-formler i spellEffect.value/spellDuration.
   * @param {string|null} [chosenAttribute=null] — spelarvalt attribut för
   *   spellEffect-poster vars `key` innehåller "$CHOICE" (Öka/Minska). Valt i
   *   kast-dialogen (spell-dialog.mjs), inte här — se resolveChoiceKey ovan.
   */
  async applySpellEffect(item, target = this, effektgrad = 1, chosenAttribute = null) {
    if (!item || item.type !== "besvarjelse") return;
    const E = Math.max(1, Math.floor(effektgrad) || 1);
    const changes = [];
    for (const c of item.system.spellEffect ?? []) {
      if (!c.key || c.value === "") continue;
      // Ett direkt konsol-/makroanrop kunde alltså kringgå t.ex. Ökas
      // bok-sourcade STY/FYS/STO/KAR/SMI-begränsning (uttryckligen INTE
      // INT/PSY) genom att skicka in "psy" som chosenAttribute. Ingen spelbar
      // väg utnyttjade detta (dialogen är den enda spelarvända ingången), men
      // motorn bör inte lita blint på anroparen — hoppa över posten i stället.
      if (c.key.includes("$CHOICE") && c.choiceOptions?.length && !c.choiceOptions.includes(chosenAttribute)) {
        console.warn(`${game.system.id} | applySpellEffect: "${chosenAttribute}" är inte ett tillåtet val för ${item.name} (${c.choiceOptions.join("/")})`);
        continue;
      }
      const key = resolveChoiceKey(c.key, chosenAttribute);
      const roll = await new Roll(c.value, { E }).evaluate();
      let delta = roll.total;
      // Minskas bokflagga: "omöjligt att minska en grundegenskap till ett värde
      // lägre än 1". Math.min(0,...) hindrar en redan-under-golvet situation
      // från att av misstag vändas till en ökning.
      if (c.floorAtOne && delta < 0) {
        const attr = key.match(/^system\.attributes\.(\w+)\.bonus$/)?.[1];
        const currentTotal = attr ? (target.system.attributes?.[attr]?.total ?? null) : null;
        if (currentTotal !== null) delta = Math.min(0, Math.max(delta, 1 - currentTotal));
      }
      changes.push({ key, mode: c.mode ?? CONST.ACTIVE_EFFECT_MODES.ADD, value: String(delta) });
    }
    if (!changes.length) return;

    const durationFormula = item.system.spellDuration || "0";
    const durationRoll = await new Roll(durationFormula, { E }).evaluate();
    const rounds = Math.max(0, Math.floor(durationRoll.total));
    return target.createEmbeddedDocuments("ActiveEffect", [
      buildTemporaryEffectData(item, changes, { sourceKind: "spell", duration: rounds > 0 ? { rounds } : {} })
    ]);
  }

  /**
   * Lägger en CL-bred färdighetsbuff (Själskraft m.fl.) — `skillModifierTotals`
   * (actor-character.mjs) är en LIVE GETTER, aldrig ett skrivbart schemafält,
   * så en ActiveEffect (`applySpellEffect` ovan) kan aldrig rikta sig mot den.
   *
   * `skillKey:"*"` (Själskrafts "alla färdighetskast") blir en egen bucket i
   * `skillModifierTotals` — se rollSkill() ovan för wildcard-uppslaget.
   *
   * @param {Item} item En "besvarjelse"-item med `skillEffect`/`spellDuration`.
   * @param {Actor} [target=this] Aktören effekten läggs på (default: kastaren själv).
   * @param {number} [effektgrad=1] Kastets effektgrad — löser upp `@E`-formler.
   */
  async applySkillEffect(item, target = this, effektgrad = 1) {
    if (!item || item.type !== "besvarjelse") return;
    const E = Math.max(1, Math.floor(effektgrad) || 1);
    const durationRoll = await new Roll(item.system.spellDuration || "0", { E }).evaluate();
    const seconds = Math.max(0, Math.floor(durationRoll.total)) * CONFIG.DODE.SECONDS_PER_ROUND;
    const records = [];
    for (const c of item.system.skillEffect ?? []) {
      if (!c.skillKey || c.value === "") continue;
      const roll = await new Roll(c.value, { E }).evaluate();
      records.push(await CONFIG.DODE.addActorEffect(target, {
        label: item.name,
        kind: "skillMod",
        skillKey: c.skillKey,
        value: roll.total,
        operation: "add",
        note: "",
        duration: seconds > 0 ? { mode: "timed", expiresAt: game.time.worldTime + seconds } : { mode: "manual" }
      }));
    }
    return records;
  }

  /**
   * Lägger en vapen-Item-riktad besvärjelse (Förtrolla vapen/Förbanna vapen) på
   * ETT specifikt vapen som `target` äger.
   *
   * ⚠ **Varför AE:n läggs på AKTÖREN, inte vapnet** — se moduldoc-kommentaren
   * på `item-besvarjelse.mjs`s `weaponEffect`-fält: Foundry har ingen mekanism
   * för att ett Item ska applicera sina egna effects på sig självt, så en AE
   * på vapnet skulle aldrig göra något. I stället bär AE:n (på `target`s
   * aktör) bonusarna som RENA FLAGGOR, taggade med vilket vapen-Item de gäller
   * (`flags.<id>.enchantedWeaponId`) — `changes` lämnas medvetet TOM. Foundrys
   * egen `duration.rounds`-expiry sköter "när klingar det av" gratis, exakt
   * samma bevisade mekanism som `applySpellEffect` ovan redan använder.
   * `CONFIG.DODE.activeWeaponEnchantment` (config.mjs) läser tillbaka
   * flaggorna vid anfallstillfället — se attack-dialog.mjs.
   *
   * @param {Item} item En "besvarjelse"-item med `weaponEffect`/`spellDuration`.
   * @param {Item} weaponItem Vapen-itemet som förtrollas (ägt av `target`).
   * @param {Actor} [target=this] Aktören som äger vapnet (default: kastaren själv).
   * @param {number} [effektgrad=1] Kastets effektgrad — löser upp `@E`-formler.
   */
  async applyWeaponEnchantment(item, weaponItem, target = this, effektgrad = 1) {
    if (!item || item.type !== "besvarjelse" || !weaponItem) return;
    const E = Math.max(1, Math.floor(effektgrad) || 1);
    const we = item.system.weaponEffect ?? {};
    const clBonus = we.clBonus ? (await new Roll(we.clBonus, { E }).evaluate()).total : 0;
    const damageBonus = we.damageBonus ? (await new Roll(we.damageBonus, { E }).evaluate()).total : 0;
    if (!clBonus && !damageBonus && !we.materialOverride) return;

    const durationRoll = await new Roll(item.system.spellDuration || "0", { E }).evaluate();
    const rounds = Math.max(0, Math.floor(durationRoll.total));
    return target.createEmbeddedDocuments("ActiveEffect", [{
      name: `${item.name}: ${weaponItem.name}`,
      img: item.img,
      changes: [], // ⚠ Medvetet tomt — se metodens egen kommentar.
      duration: rounds > 0 ? { rounds } : {},
      origin: item.uuid,
      transfer: false,
      disabled: false,
      [`flags.${game.system.id}.source`]: "weaponEnchant",
      [`flags.${game.system.id}.sourceName`]: item.name,
      [`flags.${game.system.id}.enchantedWeaponId`]: weaponItem.id,
      [`flags.${game.system.id}.clBonus`]: clBonus,
      [`flags.${game.system.id}.damageBonus`]: damageBonus,
      [`flags.${game.system.id}.materialOverride`]: we.materialOverride || ""
    }]);
  }

  /**
   * Samma mönster som applySpellEffect ovan: en tillfällig, aktörsägd
   * ActiveEffect med `duration.seconds`, som v14-kärnan redan självmant slutar
   * tillämpa när tiden går  — ingen egen nedräkningskod behövs.
   *
   * En `key` i `effectChanges` som innehåller platshållaren "$CHOICE" gör att
   * spelaren får välja grundegenskap i en dialog innan effekten skapas (RP:s
   * "valfri egenskap"-formulering, t.ex. Drakpotion +10 på valfri
   * grundegenskap). ⚠ Detta är en RIKTIG ActiveEffect (till skillnad från
   * skillModifiers, se item-fardighet.mjs) eftersom attribut ÄR aktörens egna
   * schemafält.
   *
   * @param {Item} item En "utrustning"-item med `system.consumable`.
   */
  async consumeItem(item) {
    if (!item || item.system.consumable !== true) return;
    let changes = (item.system.effectChanges ?? []).filter((c) => c.key);
    if (!changes.length) {
      ui.notifications.warn(game.i18n.localize("DODE.Notify.Actor.NoConsumeEffect", { name: item.name }));
      return;
    }

    if (changes.some((c) => c.key.includes("$CHOICE"))) {
      const options = Object.entries(CONFIG.DODE.attributes)
        .map(([key, label]) => `<option value="${key}">${game.i18n.localize(label)}</option>`)
        .join("");
      const result = await foundry.applications.api.DialogV2.input({
        window: { title: game.i18n.localize("DODE.Dialog.Consume", { item: item.name }) },
        content: `
          <div class="form-group">
            <label>Grundegenskap</label>
            <select name="attribute">${options}</select>
          </div>`
      });
      if (!result) return; // avbrutet — föremålet förbrukas inte
      changes = changes.map((c) => ({ ...c, key: resolveChoiceKey(c.key, result.attribute) }));
    }

    await this.createEmbeddedDocuments("ActiveEffect", [
      buildTemporaryEffectData(item, changes, {
        sourceKind: "consumable",
        duration: item.system.activationSeconds ? { seconds: item.system.activationSeconds } : {}
      })
    ]);

    const remaining = item.system.chargesRemaining;
    if (typeof remaining === "number") {
      if (remaining <= 1) await item.delete();
      else await item.update({ "system.chargesRemaining": remaining - 1 });
    }
  }

  /**
   * Köp en vara från en handlare. Anropas från handlararket.
   *
   * Ägarskapsmodellen är hela poängen med hur det här är skrivet: metoden körs
   * på KÖPARENS aktör, aldrig på handlarens. En spelare äger sin rollperson och
   * får därför skriva till den, men äger normalt inte handlaren — och med
   * `"socket": false` i system.json finns inget relä via SL:s klient. Därför
   * rör ett köp aldrig handlardokumentet; lagret är en katalog (se
   * actor-handlare.mjs för varför det är ett medvetet val).
   *
   * @param {Item} stockItem  Varan hos handlaren (embeddad på handlaraktören).
   * @param {Actor} merchant  Handlaren — används för påslag och chattkortet.
   * @param {number} quantity Antal att köpa.
   * @returns {Promise<boolean>} true om köpet gick igenom.
   */
  async buyFromMerchant(stockItem, merchant, quantity = 1) {
    if (this.type !== "character") {
      ui.notifications.warn(game.i18n.localize("DODE.Notify.Actor.OnlyCharactersTrade"));
      return false;
    }
    const qty = Math.max(1, Math.round(quantity));
    const unitSm = DoDEActor.merchantPriceSm(stockItem, merchant);
    if (unitSm === null) {
      ui.notifications.warn(game.i18n.localize("DODE.Notify.Actor.NoUnitPrice", { name: stockItem.name }));
      return false;
    }
    // All aritmetik i kopparmynt som heltal, aldrig i silver som flyttal.
    const costKm = CONFIG.DODE.silverToKm(unitSm) * qty;
    const purseKm = CONFIG.DODE.purseToKm(this.system.currency);
    if (costKm > purseKm) {
      const short = CONFIG.DODE.formatPurse(CONFIG.DODE.kmToPurse(costKm - purseKm));
      ui.notifications.warn(game.i18n.localize("DODE.Notify.Actor.CannotAfford", { buyer: this.name, item: stockItem.name, short }));
      return false;
    }

    const newPurse = CONFIG.DODE.kmToPurse(purseKm - costKm);
    // Kopian nollställs medvetet på `equipped` — man går inte ut ur butiken
    // med rustningen redan på sig.
    const bought = stockItem.toObject();
    delete bought._id;
    if (bought.system && "equipped" in bought.system) bought.system.equipped = false;
    if (bought.system && "quantity" in bought.system) bought.system.quantity = qty;

    await this.update({ "system.currency": newPurse });
    await this.createEmbeddedDocuments("Item", [bought], { characterProgress: true });

    const priceLabel = CONFIG.DODE.formatPurse(CONFIG.DODE.kmToPurse(costKm));
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div class="dode-chat-card"><h3>${game.i18n.localize("DODE.Chat.PurchaseHeading", { merchant: merchant?.name ?? game.i18n.localize("DODE.Chat.TheMerchant") })}</h3>`
        + `<p>${game.i18n.localize("DODE.Chat.PurchaseLine", { buyer: this.name, qty, item: stockItem.name, price: priceLabel })}</p>`
        + `<p class="dode-chat-note">${game.i18n.localize("DODE.Chat.PurseRemaining", { purse: CONFIG.DODE.formatPurse(newPurse) })}</p></div>`
    });
    return true;
  }

  /**
   * Styckpris i silver hos en given handlare, påslag inräknat.
   * @returns {number|null} null när varan saknar styckpris (fritext-pris som
   *   "4 per kagge" eller "5 sm/g") — sådant går inte att automatisera.
   */
  static merchantPriceSm(item, merchant) {
    const sys = item.system ?? {};
    if (sys.priceNote) return null;
    const base = item.type === "utrustning" ? (sys.priceSm ?? 0) : (sys.price ?? 0);
    if (!base) return null;
    const markup = merchant?.system?.markup ?? 0;
    return Math.round(base * (1 + markup / 100) * 100) / 100;
  }
}
