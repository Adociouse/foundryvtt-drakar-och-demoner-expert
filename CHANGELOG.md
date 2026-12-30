# Changelog

## [0.1.0] - 2026-12-30

### Changed
- **The level list in the scene navigation shows all levels** of the scene you are viewing, instead of three at a time. It still scrolls when the window is too low
- **The village of Utkanten and the inn Tre Hjortar are now one scene with five levels:** the village, the three floors of the inn, and a GM view of the village with a legend. They share one grid (1 square = 1.5 m), and players only see the levels where they have a token. In the village, lights flicker in the windows and mist drifts along the edges of the map. Worlds that already imported the old scenes keep them; import the adventure again to get the new one
- **Dimön island map centred and surrounded by mist.** The scene is larger, and all three levels, with their walls, lights, pins and staircases, moved together so the staircases still line up. Import the adventure again to update an existing world; this replaces the scene, so move any tokens you placed on it afterwards
- **All system images are now WebP instead of PNG**, so the release download shrinks from about 930 MB to about 75 MB at the same resolution. Existing worlds are updated once, the first time a GM opens them, and anything imported from older exports or modules gets the new paths automatically. Back up your world before updating
- **Foundry 14 is now the minimum version**, because the shipped scenes use Scene Levels
- **Dimön level 2, room 9 (the maze) redrawn** with three routes (west, north, east) into a shared eastern passage; walls, lights and the room pin rebuilt to match
- **Dimön level 1 and 2 maps replaced with detail-enhanced versions** (much sharper at high zoom; same layout, so walls, doors, pins and lights are unchanged)
- **Dimön level 2 is now high resolution too** (4608×6144); map pins sit at their level's floor elevation so no stray "+N m" labels appear
- **Dimön level 1 redrawn in high resolution and all dungeon maps scaled up** so corridors are 2–3 squares wide; duplicated village/inn scenes removed from the Dimön pack (they live in Places)
- **Dimön is one scene with three levels** (Ön / Nivå 1 / Nivå 2), aligned so the staircases sit on top of each other and Foundry's own Change Level prompt takes a token between them; players only see the levels their tokens stand on. The SL guide now links every named person to their actor (59 links), and the inn Tre Hjortar is run by Bryte and Ulvar with a trade counter, as in the adventure
- **The generic Utkanten scenes were replaced** with the new village art that matches the adventure: the village (player view), a GM view with a legend of what is in each house, and the inn Tre Hjortar as one scene with three floors, walls, doors and a change-level staircase. The `scener` pack is now an `Adventure` pack (it includes Lasslo and his bar counter, so the scene tokens resolve on import) because scene compendiums cannot hold Foundry v14 Levels with the current packing tool

### Added
- **The scene for the character guide ships with the system.** It is added to each world once, the first time a GM opens it, so players see its background and hear its music while they create a character, for example after an adventurer has died. Only that player's view changes. An existing scene with the name "Rollpersonsguiden" is left alone, and a deleted one does not come back
- **Inner walls and doors on Dimön level 2** — every room now blocks light and sight; each opening is a real Foundry door (all closed by default; players open them with a click). Torch and candle lights flicker more like flames (varied speed/intensity per light)
- **Lighting and fog of war on the shipped scenes, using Foundry's core features:** underground levels are pitch dark (a per-level `adjustDarknessLevel` region, no weather underground), level 2 has 60 real torch lights placed where the map shows torches, the inn is lit by hearths and candles at dusk, the island has fog weather; token vision + personal fog exploration are on. A new **Torch (lit)** status effect (Token HUD) gives a token core light — dim 5 m as in the adventure text ("only one torch lights up five metres")
- **The introductory adventure Dimön ships with the system** as a GM-only `Adventure` compendium (`dimon`): a GM guide (own words + page references, expansions marked [TILLÄGG]), 32 NPC/monster actors with portraits and combat values converted from the 1984 percentage notation (÷5), four items, the journey's 1d100 encounter table and eleven scenes with Foundry core square grids (1 square = 1.5 m), walls on both dungeon levels, the chapel (with a locked door), the inn as one scene with three Foundry levels (cellar, ground floor, upstairs) with interior walls, doors and a change-level staircase, and round token art for the NPCs (own AI-drawn maps: levels 1 and 2 with room pins, Utkante village with house pins, chapel, the inn's three floors, handouts). New source-book key `dimon` in `CONFIG.DODE.books`
- **Mini-spells (minibesvärjelser) can now be used.** A cast button on every row of the character sheet's mini-spell list spends the fixed PSY cost (no CL check — they always succeed, MAG s.23), refuses when PSY is too low, and posts a chat card with the spell text and any targeted tokens; Shift-click adds optional story text. NPC sheets gained a GM-only **Magic** section (drag spells and mini-spells in from the compendium): mini-spells are used with an optional story text shown in chat — meant for provoking the players so a fight looks like they started it — and ordinary spells open the normal cast dialog with the NPC as caster
- **Players are stopped at the longest possible movement in a combat round.** In a started combat, a player's token stops after three times its movement (a sprint). The GM can always move tokens freely, and movement outside combat is not limited
- **Movement in combat is written in the chat log**, for example "Grimne springer 12 rutor", in the same colours as the ruler and with a short note on what it means for the rest of the round. There is one message per character and round, updated as the character moves. Movement by NPCs and hidden tokens is shown only to the GM
- **The attack dialog knows how far tokens have moved this round.** It warns when the attacker has moved too far to attack (more than half the movement in melee, or at all when shooting or throwing) but never blocks the attack. "Målet springer eller flyger" is ticked automatically when the target runs or flies, and can be changed by hand
- **Maximum sight distance per scene level.** A new field in the level settings limits how far tokens see, for example in fog, and how much of the map they uncover. On Dimön the island level is set to 35 m, so the island is discovered step by step in daylight
- **Dimön: arrival by boat and pictures for the players.** The scene opens at the water south of the jetty, where a pin marks the starting place. A separate journal holds pictures that are safe to show, and a pin at the tower opens the matching picture
- **Dimön caves brought to life:** wall torches and a hearth, monsters placed in their rooms (ambushers hidden), mist and a faint red glow in the demon chamber, rockfalls that block the way, and read-aloud text with game master advice for all 13 rooms
- **The inn Tre Hjortar:** lamps in the cellar and the upstairs hall now give light

### Fixed
- **Movement per combat round is now counted in squares on every map.** The movement ruler compared metres with squares, so a character with movement 8 appeared to have used up the round after two thirds of the real distance. The label now shows squares on both sides, for example "19/8 rutor · Sprinta", also on maps with another grid size or no grid
- **The GM's padlock now covers every way into the character guide.** A player could open and save a locked character through the "Ny rollperson (guide)" button in the Actors tab. Players can now edit a character in the guide only while the GM has unlocked it, and the guide checks again when they save
- **Finished characters are protected on the sheet too.** Players can no longer change race, profession, age, attributes, skills, spells or special abilities by hand on a locked character, or import a file over it. Skills are raised in the training window and with hero points as before, and money, equipment, hit points and background are still the player's own
- **New characters from the guide are placed in the "Rollpersoner" actor folder**, which is created if it is missing. Before, they ended up outside all folders
- **Players can create their own characters with the guide.** Foundry's permission to create actors is given to players once per world; a GM can take it back under Configure Permissions
- **New characters start with the money left over from the equipment step**, and saving in the guide no longer replaces a character's money with the starting capital
- **Special abilities rolled in the guide now give their skill bonus**, and keep it when the character is edited later
- **Mother tongue and profession minimum skills no longer rise every time** a character is saved in the guide
- **A file exported from a newer version of the system is no longer imported silently**, which could lose data. The import stops with a message that names both versions. Files from older versions, or without a version, are updated and imported as before
- **Importing an older export file over an existing character** now updates its image paths, so the images no longer go missing
- **The age modifier and the Encumbered status are added only once**, also when several users are logged in or several items are added at the same time
- **Explored areas are now remembered in grey** on Dimön and in the inn Tre Hjortar. They were almost black before. Unexplored areas stay hidden
- **Dimön staircase and maze:** tokens no longer get stuck behind a wall when they arrive on level 1, and the passage to the maze on level 2 can be walked on the grid
- **Dimön level 2:** rooms 17 and 21 could not be entered, several doors sat beside their doorways, and a gap by the maze led out into the rock. Walls and doors now follow the map, and a misplaced piece of wall by the Mirror Wall is repaired
- **The inn Tre Hjortar:** inner walls now reach the outer walls, so light and sight no longer leak between rooms
- **Dimön actor folders** had invalid ids, so nine actors were imported without their folder
- **The 12 general (`allman`) mini-spells were unreachable** — they could never appear because the sheet only derived mini-spells from `magiskola-*` skills and "allmän" isn't a learnable skill. Any character with at least one magic school now has them, with the gesture tier taken from their best school FV

### Added
- Real school descriptions on all 15 `journaler` compendium JournalEntry pages, sourced from Magi — Regelbok (Alkemi p.8, the schools p.9). Allmänna besvärjelser has no school-philosophy text in the source, so it carries a short rules explanation instead
- **"Choose 12 of N" profession-skill step** (RP s.11) — a new wizard step where the player picks 12 of the profession's possible skills, 9 for a magiker. Named skills are toggleable chips; the books' optional slots ("Maximalt fem valfria vapenfärdigheter") render as free-text fields with weapon-name suggestions. Previously every listed skill was granted, so a bard received 24 profession skills instead of 12
- Profession skills for all 25 specialisations from Krigarens Handbok and Tjuvar och Lönnmördare — no profession ships with an empty list any more

### Added
- **Source references on all content** — every race, profession, skill, weapon, armour, equipment item, spell, ability and NPC now carries `system.source = { book, page }`, shown and editable on its sheet. Book keys resolve through `CONFIG.DODE.books` to real titles ("Krigarens Handbok", "Drakar och Demoner Expert I — Rollpersonen"), never PDF filenames. Unknown pages are left blank
- ⚠ `formaga.system.source` (which meant "bas"/"ras"/"yrke") was renamed to `system.origin` so that `source` means the book everywhere

### Fixed
- **Wizard dice rolls were invisible.** Attribute rolls used a bare `Roll.evaluate()`, which resolves silently — no chat card, no dice, the number simply appeared. They now post through `ChatMessage.create({rolls:[roll]})` like the rest of the system, which also makes Dice So Nice animate them if installed

### Added
- **Three GM settings for attribute rolling** (the system's first registered settings): roll mode — standard, free reroll, or roll three candidates and pick one; whether the wizard offers a full restart when no profession's requirements can be met; and whether attribute rolls post to chat
- A restart path on the profession step: when none of the 36 professions qualify, the wizard says so and offers to reroll all attributes, keeping gender, level, name and race

### Fixed
- **Damage bonus and movement were wrong for every character.** `DODE.damageBonusTable` and `DODE.movementTable` did not match the rulebooks. Corrected against Rollpersonen s.25 (identical to Spelledarboken s.32). Movement also used `(SMI+FYS+STO)/3` where the rule sums the three attributes, and the race modifiers (Anka −2, Alv +1, Dvärg −2, Halvlängdsman −2) were missing entirely — now a `movementMod` field on `ras`. ⚠ This changes existing characters: 12/12/12 goes from 9 to 10 squares, and STY+STO 24 loses a phantom +1T4 damage bonus

### Added
- **Compendium organisation** — `packFolders` groups the ten packs into four sidebar folders (Rollpersoner · Utrustning & magi · Regler & tabeller · Spelledare), and the four large Item packs gained in-pack folders: races by origin, professions by base profession, equipment by category (14) and spells by magic school (12). All 544 entries placed
- **Three new packs**: `regler` (JournalEntry, players) with Bärförmåga, Värdshuspriser and the Animera död grade tables; `tabeller` (RollTable, players) with the Skräcktabell, Hjältedådstabellen and Särskilda förmågor; `sl-regler` (JournalEntry, GM) with the tavern generation table. Tables are now rollable from chat and `@UUID`-linkable
- ⚠ Note for anyone upgrading: `packFolders` only takes effect on a world's **first** load. Existing worlds keep their current sidebar and must be reorganised by hand

### Added
- **New `handlare` Actor type with a working shop sheet** — a merchant NPC whose sheet is a shop counter. Players double-click the token, see stock grouped by category with prices in the merchant's own coin, and click Köp; the cost is deducted and the item created on their own character. Note Foundry core has no built-in Loot/Merchant sheet type — that is a dnd5e-plus-module concept, so it is implemented in the system
- **`system.currency` purse on characters** (`gm`/`sm`/`km`, with derived total and label) — the character previously had only a creation-time `startCapital` that never decreased, so there was nothing for a purchase to subtract from. The wizard seeds it from whatever start capital survives the equipment step
- `Lasslo Värdshusvärden` ("Den Trötta Draken") in a new GM-only `handlare` compendium, stocked with Magi-regelbokens tavern price list (s.48) plus general goods — a generic merchant to copy for any innkeeper, smith or herbalist
- `vardesaker` equipment category for gems, jewellery and exotic coins — treasure carries its value as an item price rather than being a spendable purse denomination
- Currency helpers on `CONFIG.DODE` (`purseToKm`, `kmToPurse`, `silverToKm`, `formatPurse`) that iterate the denomination table rather than hardcoding coins, so adding a denomination is a one-line config change

### Added
- **New `utrustning` Item type** — a generic gear type. Every Item type was previously specialised (`vapen`/`rustning`/`besvarjelse`/…), so ordinary equipment had nowhere to live. Carries category, quantity, weight (BEP), price + coin denomination, a free-text price note, equipped flag and source, and derives a silver-normalised price and total weight
- 271 equipment items ported from Magi-regelboken s.43–48 (tools, clothing, containers, cookware, camp gear, thieves' tools, instruments, drugs, food, mounts, vehicles, sundries), taking the `vapen-utrustning` pack from 33 to 304 entries
- `CONFIG.DODE.equipmentCategories` (12 categories) and `CONFIG.DODE.coinToSilver` / `DODE.toSilver()` for km/sm/gm conversion — note that the exchange rate is an interpretation, not taken from the books
- Category grouping in the wizard's equipment step, with per-group counts — 304 cards in one flat grid was unusable
- The 15 Nekromanti spells from Magi-regelboken s.22–25

### Added
- Artwork for all remaining game content — 33 equipment items, 2 magic items, 14 monsters (both `img` and `prototypeToken.texture.src`), 8 spells and 13 magic school symbols. Together with the race and profession portraits this brings coverage to 100%: no compendium document ships with a `icons/svg/*` placeholder any more
- `img` on `CONFIG.DODE.magicSchoolSkills`, threaded through to the wizard's `magiskola` cards and onto the `fardighet` item the step creates — magic schools are config rows rather than compendium documents, so they had nowhere to hang art before

### Added
- Two magical compendium items in `vapen-utrustning`: Väktarklingan (sword, +2 STY while wielded) and Alvskölden (shield, +2 FYS while worn), both flagged `flags["drakar-och-demoner-expert"] = {source:"item", magical:true}`
- `system.equipped: false` set explicitly on all 35 items in `vapen-utrustning` — compendium weapons/armor now start unequipped until toggled on

### Added
- ActiveEffects architecture: `DoDeActiveEffect` subclass with conditional modifier support (`flags.<system.id>.condition`, gated via `shouldApplyChange()`)
- `bonus` and `total` fields on all actor attributes (sty, fys, smi, int, psy, kar, sto) and skill FV values
- Race ActiveEffects: transfer AEs on race items (Alv, Dvärg, Anka, Halvalv, Halvlängdsman, Halvorch)
- Age ActiveEffects: programmatic AEs created by character wizard at completion, targeting `system.attributes.*.bonus`
- Character sheet updated to show Base / +Mod / Total when a bonus is active
- Foundry v14 sidebar selector fix (`.header-actions` fallback alongside `.action-buttons`)

### Added
- `bonus`/`total` field pattern on skills (färdigheter), mirroring the existing attribute pattern: `item-fardighet.mjs` now derives `total = fv + bonus`; the previously-dead `bonus` schema field is exposed on the item sheet and rolls now use `total`. Manual/flat only — not yet auto-populated from race/yrke/förmåga sources

### Fixed
- ActiveEffect flag scope corrected from the invalid `"dode"` namespace to `game.system.id` (Foundry only accepts `"core"`, `"world"`, an active module id, or the system id as a flag scope — `"dode"` was never valid and threw on every read, silently aborting `prepareDerivedData()` whenever a race or age AE was present)
- Race attribute bonuses no longer double-applied (the legacy-fallback detector now checks `Actor#appliedEffects`, which includes item-transferred AEs, instead of `Actor#effects`, which does not)
- A second age change (e.g. Ung → Gammal) now correctly updates the existing age AE instead of silently failing
- Equipment `equipped` gate now actually suppresses AE changes when unequipped — migrated from the Foundry v14-deprecated `apply(actor, change)` override to `shouldApplyChange(change, options)`, the hook Foundry's own AE pipeline actually calls for schema-resolvable fields
- Character wizard: "Föregående"/"Nästa" buttons were unreachable on content-heavy steps (e.g. Färdigheter's two skill tables) because Foundry's core `.window-content` defaults to `overflow: hidden` and nothing opted back into scrolling — the step content now scrolls in its own internal container while the progress header and nav footer stay fixed and always visible
- Character and NPC actor sheets now scroll (`overflow-y: auto` on `.window-content`) instead of silently clipping content taller than the fixed window height — same root cause as the wizard fix above
- NPC sheet now has the same wood-frame border and leather background as the character sheet and wizard
