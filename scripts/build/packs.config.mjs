/** Kompendielista + dokumenttyp, delad av unpack-all.mjs och pack-all.mjs. */
export const PACKS = [
  { name: "raser", type: "Item" },
  { name: "yrken", type: "Item" },
  { name: "vapen-utrustning", type: "Item" },
  { name: "besvarjelser", type: "Item" },
  { name: "magiska-foremal", type: "Item" },
  { name: "monster", type: "Actor" },
  { name: "handlare", type: "Actor" },
  // Regeltabeller — ett pack per dokumenttyp OCH per publik, se §8.3:
  // `type` är ett enda värde per pack, och ownership sitter på pack-nivå.
  { name: "regler", type: "JournalEntry" },
  { name: "journaler", type: "JournalEntry" },
  { name: "tabeller", type: "RollTable" },
  { name: "sl-regler", type: "JournalEntry" },
  // Introduktionsäventyret Dimön (Adventure-dokument: aktörer, journal, tabell, föremål, scener).
  { name: "dimon", type: "Adventure" },
  // Generiska platser. Äventyrsscener hör hemma i modulen.
  { name: "scener", type: "Adventure" }
];
