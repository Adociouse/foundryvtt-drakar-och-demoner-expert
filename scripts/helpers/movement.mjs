/**
 * Förflyttning per stridsrunda (Spelledarboken s.15-16).
 *
 * Gemensamt underlag för linjalen (canvas/token-ruler.mjs), spärren
 * (canvas/token.mjs) och meddelandet i chattloggen. Foundry räknar redan ihop
 * figurens förflyttning över hela rundan i `movementHistory`, terräng inräknad.
 */

const SYSTEM_ID = "drakar-och-demoner-expert";

/** En ruta är 1,5 meter (Rollpersonen s.25, Spelledarboken s.15). */
const METERS_PER_SQUARE = 1.5;

/** Längst per runda: sprint är tre gånger förflyttningsförmågan (Spelledarboken s.15). */
const MAX_MULTIPLIER = 3;

/**
 * Nivåerna, från lägsta till högsta. `limit` ger högsta antalet rutor för en
 * viss förflyttningsförmåga. Texterna ligger under DODE.Movement i språkfilerna.
 */
export const MOVEMENT_TIERS = [
  { key: "Attack", color: 0x4caf50, limit: (budget) => Math.floor(budget / 2) },
  { key: "Full", color: 0x2196f3, limit: (budget) => budget },
  { key: "Run", color: 0xffb300, limit: (budget) => budget * 2 },
  { key: "Sprint", color: 0xff5722, limit: (budget) => budget * MAX_MULTIPLIER },
  { key: "Beyond", color: 0x9e0000, limit: () => Infinity }
];

/** @returns {object} Nivån för ett antal förbrukade rutor. */
export function movementTier(squares, budget) {
  return MOVEMENT_TIERS.find((tier) => squares <= tier.limit(budget));
}

/**
 * Hur lång en av reglernas rutor är i scenens enhet. På scener i meter är den
 * alltid 1,5, oavsett hur stora kartans rutor är och även utan rutnät. Med
 * andra enheter räknas en ruta på kartan som en ruta i reglerna.
 */
function squareLength(grid) {
  const inMeters = /^(m|met(er|ers|re|res))\.?$/i.test((grid.units ?? "").trim());
  return inMeters ? METERS_PER_SQUARE : grid.distance;
}

/**
 * Räknar om en sträcka i scenens enhet till reglernas rutor.
 * @param {number} cost Sträcka eller kostnad i scenens enhet, terräng inräknad.
 * @param {object} grid Scenens rutnät.
 */
export function costInSquares(cost, grid) {
  return (cost / squareLength(grid)).toNearest(0.01);
}

// Foundrys rörelsetyper (CONFIG.Token.movement.actions) mot koderna L/F/S/B/A
// (Spelledarboken s.25-26). Klättring, krypning och hopp räknas som land.
const ACTION_TO_MOVEMENT_KEY = {
  walk: "land", crawl: "land", climb: "land", jump: "land",
  fly: "fly", swim: "swim", burrow: "burrow"
};

/**
 * Förflyttningsförmågan i rutor per runda. En rollperson har ett tal, en SLP
 * eller ett monster ett värde per rörelsetyp ("F30/L26").
 * @param {Actor|null} actor
 * @param {string} [action] Rörelsetyp, en nyckel i CONFIG.Token.movement.actions.
 * @returns {number|null} null om värdet saknas eller inte går att tolka.
 */
export function movementBudget(actor, action) {
  if (actor?.type === "character") return actor.system.movement || null;
  if (actor?.type === "npc") {
    const parsed = actor.system.movementParsed;
    if (!parsed?.parsed) return null;
    const key = ACTION_TO_MOVEMENT_KEY[action] ?? "any";
    return parsed[key] ?? parsed.any ?? parsed.land ?? null;
  }
  return null;
}

/**
 * Högsta sammanlagda kostnad i scenens enhet som användaren får förbruka med
 * figuren den här rundan. Gränsen gäller spelare i en startad strid.
 * Spelledaren flyttar alltid fritt, och utanför strid är rörelsen fri.
 * @returns {number|null} null när ingen gräns gäller.
 */
export function maxMovementCost(tokenDoc, action) {
  if (game.user.isGM || !tokenDoc.combatant?.combat?.started) return null;
  const budget = movementBudget(tokenDoc.actor, action);
  if (!budget) return null;
  // Halva avrundningssteget i costInSquares, så att sista rutan alltid ryms.
  return (budget * MAX_MULTIPLIER + 0.005) * squareLength(tokenDoc.parent.grid);
}

/**
 * Hur långt en figur har rört sig hittills i rundan.
 * @returns {{squares: number, action: string|undefined, tier: object|null}|null}
 *   null utanför strid. `tier` är null när förflyttningsförmågan inte går att tolka.
 */
export function movementThisRound(tokenDoc) {
  if (!tokenDoc?.combatant?.combat?.started) return null;
  const history = tokenDoc._source._movementHistory;
  const cost = history.reduce((sum, waypoint) => sum + (waypoint.cost ?? Infinity), 0);
  if (!Number.isFinite(cost)) return null;
  const squares = costInSquares(cost, tokenDoc.parent.grid);
  const action = history.findLast((waypoint) => waypoint.action !== "displace")?.action;
  const budget = movementBudget(tokenDoc.actor, action);
  return { squares, action, tier: budget ? movementTier(squares, budget) : null };
}

/**
 * Varning när figuren har rört sig för långt för att få anfalla den här rundan.
 * Närstrid tillåter halva förflyttningen före anfallet. Den som skjuter eller
 * kastar måste stå stilla (Spelledarboken s.15-16). Spelledaren avgör.
 * @param {TokenDocument|null} tokenDoc
 * @param {boolean} atRange Projektil- eller kastvapen.
 * @returns {string|null}
 */
export function attackMovementWarning(tokenDoc, atRange) {
  const moved = movementThisRound(tokenDoc);
  if (!moved?.squares) return null;
  if (!atRange && (!moved.tier || moved.tier.key === "Attack")) return null;
  return game.i18n.format(`DODE.Movement.${atRange ? "WarnRanged" : "WarnMelee"}`, {
    name: tokenDoc.name, squares: moved.squares.toLocaleString(game.i18n.lang)
  });
}

/** Springer eller flyger figuren den här rundan? Då är den svårare att skjuta på (Spelarboken s.33). */
export function isRunningOrFlying(tokenDoc) {
  const moved = movementThisRound(tokenDoc);
  if (!moved?.squares) return false;
  return moved.action === "fly" || ["Run", "Sprint", "Beyond"].includes(moved.tier?.key);
}

/** Skriver eller uppdaterar figurens meddelande för rundan. */
async function logMovement({ tokenDoc, combatant, round, squares, action }) {
  const actor = tokenDoc.actor;
  const budget = movementBudget(actor, action);
  if (!budget) return;
  const same = game.messages.filter((message) => {
    const flag = message.getFlag(SYSTEM_ID, "movement");
    return flag && flag.combatantId === combatant.id && flag.round === round;
  });
  // Bara rollpersoners förflyttning visas för alla. En figur som har varit dold
  // under rundan fortsätter att bara synas för spelledaren.
  const secret = !actor.hasPlayerOwner || tokenDoc.hidden || combatant.hidden
    || same.some((message) => message.getFlag(SYSTEM_ID, "movement").secret);
  const existing = same.find((message) => message.getFlag(SYSTEM_ID, "movement").secret === secret);
  if (!squares) return existing?.delete();

  const tier = movementTier(squares, budget);
  const number = (value) => value.toLocaleString(game.i18n.lang);
  const content = await foundry.applications.handlebars.renderTemplate(
    `systems/${SYSTEM_ID}/templates/chat/movement-card.hbs`,
    {
      cssClass: tier.key.toLowerCase(),
      text: game.i18n.format(`DODE.Movement.${tier.key}.Chat`, { name: tokenDoc.name, squares: number(squares) }),
      total: `${number(squares)}/${number(budget)}`,
      effect: game.i18n.localize(`DODE.Movement.${tier.key}.Effect`)
    }
  );
  if (existing) return existing.update({ content });
  return ChatMessage.create({
    content,
    speaker: ChatMessage.getSpeaker({ token: tokenDoc }),
    whisper: secret ? ChatMessage.getWhisperRecipients("GM").map((user) => user.id) : [],
    flags: { [SYSTEM_ID]: { movement: { combatantId: combatant.id, round, secret } } }
  });
}

/**
 * Loggar förflyttningen i chatten: ett meddelande per figur och runda, som
 * uppdateras när figuren rör sig igen eller när draget ångras. Den aktiva
 * spelledarens klient skriver, eftersom den får ändra allas meddelanden.
 */
export function registerMovementLog() {
  const queue = new foundry.utils.Semaphore(1);
  Hooks.on("moveToken", (tokenDoc) => {
    if (!game.user.isActiveGM) return;
    const moved = movementThisRound(tokenDoc);
    if (!moved) return;
    const { squares, action } = moved;
    const combatant = tokenDoc.combatant;
    queue.add(logMovement, { tokenDoc, combatant, round: combatant.combat.round, squares, action })
      .catch((error) => console.error("DoDE | förflyttningen kunde inte loggas", error));
  });
}
