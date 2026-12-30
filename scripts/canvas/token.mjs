import { maxMovementCost } from "../helpers/movement.mjs";

/**
 * Stoppar spelarnas figurer vid rundans längsta förflyttning i strid. Samma
 * metod används av Foundry både när draget visas och när det sparas, så figuren
 * stannar i den sista rutan som ryms, även med tangentbordet.
 */
export default class DoDEToken extends foundry.canvas.placeables.Token {
  /** @override */
  constrainMovementPath(waypoints, options = {}) {
    const [path, constrained] = super.constrainMovementPath(waypoints, options);
    if (options.ignoreCost || path.length < 2) return [path, constrained];
    const maxCost = maxMovementCost(this.document, path.at(-1).action);
    if (maxCost === null) return [path, constrained];

    const history = this.#historyUntil(path[0], options.history);
    const steps = this.document.getCompleteMovementPath(path);
    const { waypoints: measured } = this.measureMovementPath(history.concat(steps),
      { ...options.measureOptions, preview: options.preview });
    const costAt = (index) => measured[history.length + index].cost;
    const beyond = steps.findIndex((_step, index) => index > 0 && costAt(index) > maxCost);
    if (beyond < 0) return [path, constrained];

    const allowed = steps.slice(0, beyond);
    if (canvas.grid.isGridless) {
      const step = this.#partOfStep(steps[beyond - 1], steps[beyond], costAt(beyond - 1), costAt(beyond), maxCost);
      if (step) allowed.push(step);
    }
    const last = allowed.at(-1);
    if (last.intermediate) Object.assign(last, { intermediate: false, explicit: false });
    // Vid ett drag visar linjalen redan var gränsen går.
    if (!options.preview) ui.notifications.warn("DODE.Movement.LimitReached", { localize: true });
    return [allowed, true];
  }

  /** Rundans tidigare förflyttning, fram till där draget börjar. */
  #historyUntil(origin, history) {
    const passed = Array.isArray(history) ? history : this.document.movementHistory;
    const last = passed.at(-1);
    if (!last || TokenDocument.arePositionsEqual(last, origin)) return [...passed];
    return [...passed, { ...origin, action: "displace", cost: 0 }];
  }

  /** Utan rutnät stannar figuren mitt på sträckan, där gränsen nås. */
  #partOfStep(from, to, fromCost, toCost, maxCost) {
    if (!Number.isFinite(toCost) || CONFIG.Token.movement.actions[to.action].teleport) return null;
    const part = (maxCost - fromCost) / (toCost - fromCost);
    const x = from.x + Math.trunc((to.x - from.x) * part);
    const y = from.y + Math.trunc((to.y - from.y) * part);
    if (x === from.x && y === from.y) return null;
    return { ...to, x, y, elevation: from.elevation + (to.elevation - from.elevation) * part, snapped: false,
      explicit: false, checkpoint: false, intermediate: false };
  }
}
