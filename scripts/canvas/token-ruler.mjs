import { movementBudget, movementTier, costInSquares } from "../helpers/movement.mjs";

/**
 * Linjalen som visas när en figur flyttas. Färgen och etiketten visar hur mycket
 * av rundans förflyttning som är förbrukad, i rutor (Spelledarboken s.15-16).
 *
 * `waypoint.measurement.cost` är hela rundans kostnad, eftersom Foundry lägger
 * ihop `movementHistory` med det planerade draget. Regioner med Modify Movement
 * Cost (svår terräng) är redan inräknade. Själva spärren finns i token.mjs.
 */
export default class DoDETokenRuler extends foundry.canvas.placeables.tokens.TokenRuler {
  /** @override */
  _getSegmentStyle(waypoint) {
    const base = super._getSegmentStyle(waypoint);
    const used = base.width > 0 ? this.#movementUsed(waypoint) : null;
    return used ? { ...base, color: used.tier.color } : base;
  }

  /** @override */
  _getGridHighlightStyle(waypoint, offset) {
    const base = super._getGridHighlightStyle(waypoint, offset);
    const used = base.alpha > 0 ? this.#movementUsed(waypoint) : null;
    return used ? { ...base, color: used.tier.color } : base;
  }

  /** @override */
  _getWaypointLabelContext(waypoint, state) {
    const context = super._getWaypointLabelContext(waypoint, state);
    const used = context ? this.#movementUsed(waypoint) : null;
    if (!used) return context;
    const number = (value) => value.toLocaleString(game.i18n.lang);
    context.cost.total = `${number(used.squares)}/${number(used.budget)}`;
    context.cost.units = `${game.i18n.localize("DODE.Movement.Squares")} · ${game.i18n.localize(`DODE.Movement.${used.tier.key}.Label`)}`;
    if (context.cost.delta && Number.isFinite(waypoint.cost)) {
      context.cost.delta = costInSquares(waypoint.cost, canvas.grid).signedString();
    }
    return context;
  }

  /**
   * Förbrukade rutor, förflyttningsförmåga och nivå vid en punkt på linjalen.
   * @returns {{squares: number, budget: number, tier: object}|null} null om
   *   förmågan inte går att tolka eller om vägen är oframkomlig. Då används
   *   Foundrys vanliga utseende.
   */
  #movementUsed(waypoint) {
    const budget = movementBudget(this.token.actor, waypoint.action);
    const cost = waypoint.measurement?.cost;
    if (!budget || !Number.isFinite(cost)) return null;
    const squares = costInSquares(cost, canvas.grid);
    return { squares, budget, tier: movementTier(squares, budget) };
  }
}
