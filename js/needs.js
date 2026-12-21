/* js/needs.js: what each need key of js/requires.js is: its name (the game's text, with its
   key), its picture, where it's had on the Map (a target of App.mapTargets, js/app-map.js) and
   whether a game has it. The Map's cards read it (design/51, «Needs»); test/requires.test.js
   checks it against real saves.
   has(g) takes what the site keeps of a game: g = { ids, found, met } (js/progress.js: Sets) and
   build (js/codec.js, decoded: cloak, spells, dream). A Simple Key counts once found: the game
   spends it at its lock, and the site can't tell which. */
(() => {
  'use strict';
  const HK = globalThis.HK || (globalThis.HK = {});
  const D = HK.data;
  const id = (x) => (g) => g.ids.has(x);
  const NEEDS = {
    claw: { es: 'Garra de mantis', en: 'Mantis Claw', art: 'items/mantis-claw', to: 'c112:equipment:mantis-claw', has: id('mantis-claw') },   // INV_NAME_WALLJUMP
    wings: { es: 'Alas de monarca', en: 'Monarch Wings', art: 'items/monarch-wings', to: 'c112:equipment:monarch-wings', has: id('monarch-wings') },   // INV_NAME_DOUBLEJUMP
    cdash: { es: 'Corazón de cristal', en: 'Crystal Heart', art: 'items/crystal-heart', to: 'c112:equipment:crystal-heart', has: id('crystal-heart') },   // INV_NAME_SUPERDASH
    tear: { es: 'Lágrima de Isma', en: 'Isma\'s Tear', art: 'items/isma-tear', to: 'c112:equipment:isma-tear', has: id('isma-tear') },   // INV_NAME_ACIDARMOUR
    dash: { es: 'Capa de ala de polilla', en: 'Mothwing Cloak', art: 'abilities/cloak1', to: 'c112:equipment:mothwing-cloak', has: (g) => g.build.cloak >= 1 },   // INV_NAME_DASH
    shade: { es: 'Capa sombría', en: 'Shade Cloak', art: 'abilities/cloak2', to: 'c112:equipment:shade-cloak', has: (g) => g.build.cloak >= 2 },   // INV_NAME_SHADOWDASH
    dive: { es: 'Salto desolador', en: 'Desolate Dive', art: 'spells/dd', to: 'c112:spells:dd1', has: (g) => g.build.spells.dd >= 1 },   // INV_NAME_SPELL_QUAKE1
    fireball: { es: 'Espíritu vengativo', en: 'Vengeful Spirit', art: 'spells/vs', to: 'c112:spells:vs1', has: (g) => g.build.spells.vs >= 1 },   // INV_NAME_SPELL_FIREBALL1
    scream: { es: 'Espectros aulladores', en: 'Howling Wraiths', art: 'spells/hw', to: 'c112:spells:hw1', has: (g) => g.build.spells.hw >= 1 },   // INV_NAME_SPELL_SCREAM1
    lantern: { es: 'Linterna de lumélula', en: 'Lumafly Lantern', art: 'items/lumafly-lantern', to: 'key:lumafly-lantern', has: id('lumafly-lantern') },   // INV_NAME_LANTERN
    tram: { es: 'Pase para el tranvía', en: 'Tram Pass', art: 'items/tram-pass', to: 'key:tram-pass', has: id('tram-pass') },   // INV_NAME_TRAM_PASS
    simple: { es: 'Llave simple', en: 'Simple Key', art: 'items/simple-key', to: 'collect:simple-key', has: (g) => [...g.found].some((x) => x.startsWith('simple-key')) },   // INV_NAME_SIMPLEKEY
    shopkey: { es: 'Llave del comerciante', en: 'Shopkeeper\'s Key', art: 'items/shopkeepers-key', to: 'key:shopkeepers-key', has: id('shopkeepers-key') },   // INV_NAME_STOREKEY
    elegant: { es: 'Llave elegante', en: 'Elegant Key', art: 'items/elegant-key', to: 'key:elegant-key', has: id('elegant-key') },   // INV_NAME_WHITEKEY
    love: { es: 'Llave del amor', en: 'Love Key', art: 'items/love-key', to: 'key:love-key', has: id('love-key') },   // INV_NAME_LOVEKEY
    brand: { es: 'Marca del rey', en: 'King\'s Brand', art: 'items/kings-brand', to: 'c112:equipment:kings-brand', has: id('kings-brand') },   // INV_NAME_KINGSBRAND
    crest: { es: 'Emblema de la ciudad', en: 'City Crest', art: 'items/city-crest', to: 'key:city-crest', has: id('city-crest') },   // INV_NAME_CITYKEY
    dreamnail: { es: 'Aguijón Onírico', en: 'Dream Nail', art: 'abilities/dream1', to: 'c112:dreamNail:dream-nail', has: (g) => !!g.build.dream },   // INV_NAME_DREAMNAIL_A
    awoken: { es: 'Aguijón Onírico despierto', en: 'Awoken Dream Nail', art: 'abilities/dream2', to: 'c112:dreamNail:dream-awakened', has: id('dream-awakened') },   // INV_NAME_DREAMNAIL_B
    lurien: { ...D.COMPLETION_NAMES.lurien, pin: 'dreamer-lurien', to: 'c112:dreamers:lurien', has: id('lurien') },
    monomon: { ...D.COMPLETION_NAMES.monomon, pin: 'dreamer-monomon', to: 'c112:dreamers:monomon', has: id('monomon') },
    herrah: { ...D.COMPLETION_NAMES.herrah, pin: 'dreamer-herrah', to: 'c112:dreamers:herrah', has: id('herrah') },
    // Sly, dazed in the Forgotten Crossroads, before his shop opens: the site's words (the game names no such step).
    sly: { es: 'Rescatar a Sly', en: 'Rescue Sly', pin: 'vendor', to: 'npc:sly:0', has: (g) => g.met.has('slyRescued') },
  };
  /* A game as js/requires.js's needs read it, from what the site keeps: its progress (js/progress.js,
     normalized) and its decoded build. */
  const gameOf = (progress, build) => ({ ids: new Set(progress.ids || []), found: new Set(progress.found || []), met: new Set(progress.met || []), build });
  // A clause ('dash|wings') is met once any of its needs is.
  const met = (clause, g) => clause.split('|').some((k) => NEEDS[k] && NEEDS[k].has(g));
  HK.needs = { NEEDS, gameOf, met };
  if (typeof module !== 'undefined' && module.exports) module.exports = HK.needs;
})();
