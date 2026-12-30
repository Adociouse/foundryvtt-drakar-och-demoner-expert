/**
 * Fackla — Foundrys egen tokenbelysning (`TokenDocument#light`), styrd av en statuseffekt i Token HUD.
 *
 * Spelarboken/Dimön: "bara en fackla lyser upp fem meter" — därför är facklans ljus dim 5 m, klart sken 2 m
 * (scenrutnätets enhet är meter). Ingen egen ljusmotor: vi sätter bara kärnans `light`-fält på aktörens tokens
 * när statuseffekten `fackla` läggs på/tas bort (statuseffekten är ett vanligt ActiveEffect och kan därmed också
 * ges av en besvärjelse eller ett föremål). SL-klienten utför uppdateringen (spelare får inte alltid ändra token
 * utan äga den — ägaren gör det om ingen SL är ansluten).
 */
export const TORCH_STATUS_ID = "fackla";

/** Tokenljus för en tänd fackla (kärnans LightData-fält). */
export const TORCH_LIGHT = Object.freeze({
  dim: 5, bright: 2, angle: 360, color: "#ff9a3c", alpha: 0.4, coloration: 1, luminosity: 0.5, attenuation: 0.6,
  saturation: 0, contrast: 0, shadows: 0, animation: { type: "torch", speed: 7, intensity: 9, reverse: false }
});

function tokensOf(actor) {
  return actor.isToken ? [actor.token].filter(Boolean) : actor.getActiveTokens(false, true);
}

async function syncTorch(effect, lit) {
  if ( !effect.statuses?.has(TORCH_STATUS_ID) ) return;
  const actor = effect.parent;
  if ( !(actor instanceof Actor) ) return;
  const gm = game.users.activeGM;
  if ( gm ? !gm.isSelf : !actor.isOwner ) return;
  const off = actor.prototypeToken.light.toObject();
  await Promise.all(tokensOf(actor).map(t => t.update({ light: lit ? { ...TORCH_LIGHT } : off })));
}

/** Registrera statuseffekten (init) och synkroniseringen (ready). */
export function registerTorchStatus() {
  CONFIG.statusEffects.push({
    id: TORCH_STATUS_ID,
    name: "DODE.Status.Fackla",
    img: "systems/drakar-och-demoner-expert/assets/tokens/statuseffekter/fackla.webp"
  });
}

export function registerTorchHooks() {
  // En NY token för en aktör som redan har en tänd fackla (t.ex. efter scenbyte eller om tokenen skapas om) ärver ljuset —
  // annars tänds ljuset bara av att effekten läggs på, aldrig av att en token skapas efteråt.
  Hooks.on("preCreateToken", (token) => {
    const actor = token.actor ?? game.actors.get(token._source.actorId);
    if ( actor?.statuses?.has(TORCH_STATUS_ID) ) token.updateSource({ light: { ...TORCH_LIGHT } });
  });
  Hooks.on("createActiveEffect", effect => syncTorch(effect, true));
  Hooks.on("deleteActiveEffect", effect => syncTorch(effect, false));
}
