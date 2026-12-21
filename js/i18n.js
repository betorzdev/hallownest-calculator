/* js/i18n.js — Hollow: the interface language (Spanish and English).
   Three pieces:
     t(key, vars)    interface strings; {x} is replaced by vars.x
     pick(v)         resolves any { es, en } from the data or the engine
     nf(decimals)    number formatter with the active locale
   The language lives in HK.i18n.lang; setLang() changes it and updates <html lang>.
   The game data (charms, nails, spells) carries its own { es, en } in js/data.js:
   only the texts the site writes are here. */
(() => {
  'use strict';
  const HK = globalThis.HK || (globalThis.HK = {});

  const UI = {
    /* Header */
    title:          { es: 'Calculadora de Hallownest', en: 'Hallownest Calculator' },
    goHome:         { es: 'Ir a Partida, la pantalla de inicio', en: 'Go to Your game, the home screen' },
    langGroup:      { es: 'Idioma', en: 'Language' },   // GAME_LANGUAGE
    // The tab and search-result title of the home, when you're in the other language: the same
    // as the page's own (tools/pages-text.js; test/pages.test.js keeps them together).
    docTitle:       { es: 'Tu partida de Hollow Knight en vivo, el 112 % y los amuletos · Calculadora de Hallownest',
                      en: 'Hollow Knight save tracker, 112% checklist and charms · Hallownest Calculator' },
    metaDescription:{ es: 'Importa tu partida de Hollow Knight y mira qué te falta para el 112 %, el mapa del juego con lo que queda y el Diario del Cazador, al día en cada banco. Y una calculadora de amuletos.',
                      en: 'Import your Hollow Knight save and see what\'s missing for 112%, the game\'s map with what\'s left and the Hunter\'s Journal, up to date at every bench. Plus a charm calculator.' },
    presetBase:     { es: 'Caballero base', en: 'Base Knight' },
    presetBaseHint: { es: 'Como al empezar la partida: Aguijón antiguo, 5 máscaras, 3 muescas, ningún amuleto conseguido, sin capa ni Aguijón Onírico, sin equipo, objetos ni geo',
                      en: 'As at the start of the game: Old Nail, 5 masks, 3 notches, no charms found, no cloak, no Dream Nail, no equipment, no items and no geo' },
    presetMax:      { es: 'Todo al máximo', en: 'Everything maxed' },
    presetMaxHint:  { es: 'Todas las mejoras permanentes al máximo, todos los amuletos conseguidos y todo el equipo y los objetos clave; conserva los amuletos que llevas', en: 'Every permanent upgrade maxed, every charm found and all the equipment and key items; keeps the charms you wear' },
    share:          { es: 'Compartir', en: 'Share' },
    shareHint:      { es: 'Copia el enlace a la web', en: 'Copy the link to the site' },
    // The donation link after Share (as the sister site, its design/03-redesign.md step 1d): the full
    // label on a wide screen, Ko-fi alone on a phone.
    // Short; what the money is for goes in its hint (ported from the Silksong sibling's design/121;
    // Hollow Knight's text has no donation, so written for context).
    support:        { es: 'Donar', en: 'Donate' },
    supportHint:    { es: 'Donar en Ko-fi para mantener la web al día', en: 'Donate on Ko-fi to keep the site up to date' },
    // The ask under Home's completion (js/app.js, askHtml): the word, then what it's for.
    supportAsk:     { es: 'Donar', en: 'Donate' },
    supportWhy:     { es: 'para mantener la web al día', en: 'to keep the site up to date' },
    // The sister site's link (js/app-sister.js): the game's title, as it's sold in both languages; its
    // hint names the sister in each (Telalejana is Pharloom in the game's Spanish: HEART_OF_PHARLOOM_NAME).
    sister:         { es: 'Silksong', en: 'Silksong' },
    sisterHint:     { es: 'Calculadora de Telalejana: tu partida de Silksong, el 100 %, el mapa y las herramientas', en: 'Pharloom Calculator: your Silksong save, the 100%, the map and the Tools' },

    /* Footer: the fan-project notice, the sources and the author (docs/guide.md, "Credits and licences",
       "Contact") */
    footLabel:      { es: 'Aviso, fuentes y contacto', en: 'Notice, sources and contact' },
    footFan:        { es: 'Proyecto de fans no oficial y gratuito, sin relación con {tc}. Hollow Knight y su arte son © Team Cherry.',
                      en: 'Unofficial, free fan project, not affiliated with {tc}. Hollow Knight and its artwork are © Team Cherry.' },
    footData:       { es: 'Datos de {wiki} y de la {wikiEs}, bajo {lic}.',
                      en: 'Data from {wiki} and the {wikiEs}, under {lic}.' },
    footWikiEs:     { es: 'wiki en español', en: 'Spanish wiki' },
    footMade:       { es: 'Hecho por Albert. ¿Un número mal, una traducción rara o un fallo? Escribe a {mail}.',
                      en: 'Made by Albert. A wrong number, an odd translation or a bug? Write to {mail}.' },
    footSupport:    { es: '¿Te es útil? Dona en {kofi} para mantener la web al día.', en: 'Is it useful to you? Donate on {kofi} to keep the site up to date.' },
    // The privacy notice under it, folded (docs/guide.md, "Privacy"). No game source: written for context.
    footPrivacy:    { es: 'Privacidad', en: 'Privacy' },
    // The legal notice, folded beside it (LSSI art. 10; docs/guide.md, "Privacy"): who runs the site, now that it takes donations.
    footLegal:      { es: 'Aviso legal', en: 'Legal notice' },
    footLegalOwner: { es: 'Responsable de esta web: {name}, España. Contacto: {mail}.',
                      en: 'This site is run by {name}, Spain. Contact: {mail}.' },
    footLegalKofi:  { es: 'Las donaciones en {kofi} son voluntarias y no dan acceso a nada más: la web es la misma para todos.',
                      en: 'Donations on {kofi} are voluntary and unlock nothing: the site is the same for everyone.' },
    footPrivNone:   { es: 'Esta web no usa cookies ni rastreadores.',
                      en: 'This site uses no cookies and no trackers.' },
    footPrivLocal:  { es: 'Lo que marcas (partidas, amuletos, diario, preferencias) se guarda solo en este navegador; si pones «Seguir al juego», también el acceso a tu archivo de guardado.',
                      en: 'What you mark (saves, charms, journal, preferences) is kept only in this browser; if you turn on "Follow the game", so is the access to your save file.' },
    footPrivSaves:  { es: 'Tus archivos de guardado se leen aquí mismo y no se suben a ningún sitio; el código que lleva tu partida al móvil la lleva en el propio enlace, que no llega a ningún servidor.',
                      en: 'Your save files are read right here and never uploaded anywhere; the code that takes your game to your phone carries it in the link itself, which reaches no server.' },
    footPrivCount:  { es: 'Las visitas se cuentan con {gc}: páginas, desde dónde llegas, navegador y sistema, ancho de pantalla, idioma, país, qué pantallas abres y qué botones y enlaces pulsas. Si has cargado una partida, cada uno de esos registros lleva también tu porcentaje de completado. El dueño las ve como recuentos por día y, las de hoy, una a una con la hora al minuto. No guarda tu IP ni usa cookies.',
                      en: 'Visits are counted with {gc}: pages, where you came from, browser and system, screen width, language, country, which screens you open and which buttons and links you press. If you have loaded a save, each of those also carries your completion percentage. The owner sees them as daily counts and, for today only, one by one with the time to the minute. It keeps no IP and uses no cookies.' },
    footPrivHost:   { es: 'La web está alojada en {gh}, que guarda registros técnicos de cada visita.',
                      en: 'The site is hosted on {gh}, which keeps technical logs of each visit.' },
    footPrivErase:  { es: 'Para borrarlo todo, borra los datos de este sitio en tu navegador.',
                      en: 'To erase it all, clear this site\'s data in your browser.' },

    /* The screen bar: the pages of the game's pause menu, and the Journal */
    navLabel:       { es: 'Pantallas', en: 'Screens' },
    navCharms:      { es: 'Amuletos', en: 'Charms' },          // PANE_CHARMS
    navGame:        { es: 'Inventario', en: 'Inventory' },   // PANE_INVENTORY
    navHome:        { es: 'Partida', en: 'Your game' },
    navMap:         { es: 'Mapa', en: 'Map' },   // INV_NAME_MAP
    navGodhome:     { es: 'Hogar de Dioses', en: 'Godhome' },   // GODHOME_MAIN
    // Your game, the start screen (js/app-home.js)
    homeRestingAt:  { es: 'Descansas en', en: 'Resting at' },
    homeRespawnAt:  { es: 'Reaparecerás en', en: 'You\'ll wake up in' },   // the save's respawn isn't a bench
    homeImported:   { es: 'Importada del juego, sin seguirlo', en: 'Imported from the game, not following it' },
    homeImportedOnly: { es: 'Importada del juego', en: 'Imported from the game' },   // where it can't be followed (a phone, Firefox, Linux): no «not following»
    homeHandedOver: { es: 'Copia de tu partida del PC', en: 'A copy of your game from your PC' },
    homeTime:       { es: 'Tiempo', en: 'Time' },
    homeSince:      { es: 'Desde la última vez', en: 'Since last time' },
    homeSinceNote:  { es: 'desde el guardado de {when}', en: 'since the save {when}' },
    homeSinceNone:  { es: 'Aún nada: cuando el juego vuelva a guardar con algo nuevo (al sentarte en un banco), aquí verás lo que hayas conseguido.',
                      en: 'Nothing yet: when the game saves again with something new (when you sit on a bench), what you got shows here.' },
    homeJournalSeen:{ es: 'Diario', en: 'Journal' },
    homeCharm:      { es: 'Amuleto', en: 'Charm' },
    homeJournalDone:{ es: 'Diario, completa', en: 'Journal, complete' },
    homeFeat:       { es: 'Logro', en: 'Achievement' },
    homeMore:       { es: 'y {n} más', en: 'and {n} more' },
    homeToastAt:    { es: 'Banco en {area}:', en: 'Bench in {area}:' },
    homeOnMap:      { es: 'Verlo en el mapa', en: 'See it on the map' },
    homeShadeLine:  { es: 'Tu sombra te espera en {area} con {geo} geo.', en: 'Your shade waits in {area} with {geo} geo.' },
    homeBuild:      { es: 'Lo que llevas', en: 'What you carry' },
    homeBuildNote:  { es: '{n} amuletos · {used}/{max} muescas', en: '{n} charms · {used}/{max} notches' },
    homeBuildNoteOne: { es: '1 amuleto · {used}/{max} muescas', en: '1 charm · {used}/{max} notches' },
    homeBuildNone:  { es: 'No llevas ningún amuleto.', en: "You aren't wearing any charm." },
    homeBuildNail:  { es: '{nail} · {n} por golpe', en: '{nail} · {n} a hit' },
    homeBuildBody:  { es: '{masks} máscaras · {soul} de alma', en: '{masks} masks · {soul} soul' },
    homeToCharms:   { es: 'Ver en Amuletos', en: 'See them on Charms' },
    homeNear:       { es: 'Te falta cerca', en: 'Missing nearby' },
    homeMapLabel:   { es: 'Mapa de {area}: tu banco, tu sombra y lo que te falta', en: 'Map of {area}: your bench, your shade and what you are missing' },
    homeMapLeft:    { es: '{n} por encontrar', en: '{n} left to find' },
    homeNearNone:   { es: 'Nada: ya lo tienes todo en esta zona.', en: 'Nothing: you have everything in this area.' },
    homeNearUnknown:{ es: 'Con tu partida importada, aquí verás lo que te falta en la zona donde descansas.', en: 'With your game imported, what you are missing in the area where you rest shows here.' },
    homeConnect:    { es: 'Conecta tu partida', en: 'Connect your game' },
    homeConnectLine:{ es: 'Importa tu partida y, con Chrome o Edge, se pone al día sola cada vez que te sientas en un banco.',
                      en: 'Import your game and, with Chrome or Edge, it catches up by itself every time you sit on a bench.' },
    homeConnectLineFile:{ es: 'Importa el archivo de tu partida y verás aquí todo lo que te falta.',
                      en: 'Import your save\'s file and see here everything you are missing.' },
    homeDrop:       { es: 'o suelta aquí tu user1.dat', en: 'or drop your user1.dat here' },
    // Free mode's card on Your game: the kingdom, as the game's texts name it in both (BANISHMENT_TEXT).
    homeKingdom:    { es: 'Hallownest', en: 'Hallownest' },
    homeExample:    { es: 'Ejemplo', en: 'Example' },
    homeFeatPct:    { es: 'Lo que te falta para el 112 %', en: 'What you are missing for 112%' },
    homeFeatMap:    { es: 'Dónde está, en el mapa del juego', en: 'Where it is, on the game\'s map' },
    homeFeatShade:  { es: 'Dónde te espera', en: 'Where it is waiting for you' },
    homeFeatJournal:{ es: 'El Diario del Cazador, entrada a entrada', en: 'The Hunter\'s Journal, entry by entry' },
    homeBuildsTitle:{ es: 'Solo probar builds', en: 'Just try builds' },
    homeBuildsText: { es: 'Todo desbloqueado: cómo cambia cada stat con cada amuleto.', en: 'Everything unlocked: how every stat changes with each charm.' },
    navFight:       { es: 'Combate', en: 'Combat' },
    navJournal:     { es: 'Diario', en: 'Journal' },           // PANE_JOURNAL
    presetsLbl:     { es: 'Empezar desde', en: 'Start from' },

    /* The save slots: the header's button and their screen, like the game's profile screen */
    saveSlot:       { es: 'Partida {n}', en: 'Save {n}' },
    saveSelect:     { es: 'Selecciona partida', en: 'Select save' },
    saveBtnHint:    { es: 'Elegir partida: cuatro, como en el juego, o el Modo libre', en: 'Choose a save: four, as in the game, or Free mode' },
    savesTitle:     { es: 'Partidas', en: 'Saves' },
    freeMode:       { es: 'Modo libre', en: 'Free mode' },
    freeModeNote:   { es: 'Todo desbloqueado, para probar builds: no es ninguna de tus partidas', en: 'Everything unlocked, to try builds: it isn\'t one of your saves' },
    saveImportHint: { es: 'Elige una partida (user1.dat…), no shared.dat ni una copia .bak.',
                      en: 'Pick a save (user1.dat…), not shared.dat or a .bak copy.' },   // no game text
    saveImportHintGp: { es: 'Elige el archivo de nombre largo y sin extensión, no container.1.',
                      en: 'Pick the file with a long name and no extension, not container.1.' },   // no game text
    saveClear:      { es: 'Borrar partida', en: 'Clear Save' },          // PROFILE_CLEAR_BUTTON
    saveClearAsk:   { es: '¿Borrar la partida?', en: 'Clear Save?' },    // PROFILE_CLEAR_PROMPT
    saveClearNote:  { es: 'Solo la copia de la web: el archivo del juego no se toca', en: 'Only the site\'s copy: the game\'s file isn\'t touched' },
    saveCurrent:    { es: 'Estás aquí', en: 'You\'re here' },
    saveContinue:   { es: 'Seguir con esta partida', en: 'Continue with this save' },
    saveLoad:       { es: 'Cargar esta partida', en: 'Load this save' },
    saveImport:     { es: 'Importar del juego', en: 'Import from the game' },
    saveImportShort: { es: 'Importar', en: 'Import' },                   // the same, on a phone
    /* Your game on your phone (js/app-handoff.js, ported from the sister): the computer shows a QR
       code, the phone keeps the game. No game text for any of it (the game knows no phones):
       written for context, a save in the site's words, as above. */
    handoff:        { es: 'Tu partida en el móvil', en: 'Your game on your phone' },
    handoffShort:   { es: 'En el móvil', en: 'On your phone' },
    handoffScan:    { es: 'Apunta la cámara del móvil al código', en: 'Point your phone\'s camera at it' },
    handoffCopy:    { es: 'Copiar enlace', en: 'Copy link' },
    handoffSaved:   { es: 'guardada el {when}', en: 'saved {when}' },
    handoffMaking:  { es: 'Preparando el código…', en: 'Making the code…' },
    handoffNoCode:  { es: 'No se ha podido preparar el código', en: 'The code couldn\'t be made' },
    handoffCodeAlt: { es: 'Código QR con tu partida', en: 'QR code with your game' },
    handoffClose:   { es: 'Cerrar', en: 'Close' },
    handoffFrom:    { es: 'Desde tu PC', en: 'From your PC' },
    handoffUpdate:  { es: 'Para ponerla al día, escanea otra vez el código del PC', en: 'To bring it up to date, scan the code on your PC again' },
    handoffArrived: { es: 'Tu partida, desde tu PC · {name}', en: 'Your game, from your PC · {name}' },
    handoffUpdated: { es: 'Tu partida, al día desde tu PC · {name}', en: 'Your game, up to date from your PC · {name}' },
    handoffStale:   { es: 'Este código es de otra versión de la web: recárgala en el PC y escanéalo otra vez', en: 'This code is from another version of the site: reload it on your PC and scan again' },
    handoffBad:     { es: 'No se puede leer este código: escanéalo otra vez', en: 'This code can\'t be read: scan it again' },
    handoffOld:     { es: 'Este navegador no puede leer el código: actualízalo o prueba con otro', en: 'This browser can\'t read the code: update it or try another one' },
    handoffAsk:     { es: 'Las cuatro partidas están ocupadas. ¿Cuál sustituye?', en: 'All four saves are taken. Which one does it replace?' },
    // Free mode's marks handed over (js/app-handoff.js): they replace the phone's Free mode's (as the sister's).
    handoffFreeAsk: { es: 'El Modo libre de este móvil ya tiene cosas marcadas. ¿Las sustituyes por las de tu PC?', en: 'Free mode on this phone already has things marked. Replace them with your PC\'s?' },
    handoffFreeReplace: { es: 'Sustituir', en: 'Replace' },
    handoffFreeArrived: { es: 'Modo libre, al día desde tu PC', en: 'Free mode, up to date from your PC' },
    cancel:         { es: 'Cancelar', en: 'Cancel' },   // CTRL_CANCEL
    /* The notice for a first visit on a computer */
    importHintTag:  { es: 'Tu partida real', en: 'Your real game' },
    importHintOff:  { es: 'Cerrar el aviso', en: 'Dismiss' },
    saveImportBad:  { es: 'Ese archivo no es una partida del juego: busca user1.dat, user2.dat…', en: 'That file isn\'t a save from the game: look for user1.dat, user2.dat…' },
    /* The import view: how to get the game's file, and the file itself */
    impTitle:       { es: 'Importar a la Partida {n}', en: 'Import into Save {n}' },
    /* For console players (no save file they can reach): Free mode is how they follow their game
       (design/47-free-mode-variants.html, 1 A). {pg} is the link to Progress (navProgress). */
    impConsole:     { es: '¿Juegas en consola? Marca tu partida a mano en el Modo libre: en {pg}, el Inventario y el Mapa.',
                      en: 'Playing on a console? Mark your game by hand in Free mode: on {pg}, the Inventory and the Map.' },
    impMobile:      { es: 'Tus partidas están en el ordenador donde juegas: abre esta web allí, importa tu partida y escanea su código con el móvil, o pásate el archivo a este dispositivo.',
                      en: 'Your saves are on the computer you play on: open this site there, import your game and scan its code with your phone, or send the file to this device.' },
    impOs:          { es: 'Tu sistema', en: 'Your system' },
    impStep1:       { es: 'Copia la carpeta', en: 'Copy the folder' },
    impCopy:        { es: 'Copiar', en: 'Copy' },
    impCopied:      { es: 'Copiada', en: 'Copied' },
    // No source: the game doesn't name its builds
    impProton:      { es: 'Steam con Proton', en: 'Steam with Proton' },
    impNative:      { es: 'Versión nativa', en: 'Native version' },
    /* The steps say it in few words (design/44, from the sister's design/121): the keys go in a row, not in a sentence. */
    impStep2:       { es: 'Pégala en el selector', en: 'Paste it in the picker' },
    impEnter:       { es: 'Intro', en: 'Enter' },
    impStep3:       { es: 'Elige el archivo de tu partida', en: 'Pick your save\'s file' },
    impFilesGp:     { es: 'Abre la carpeta con el número largo y, dentro, cada una hasta dar con un archivo de nombre largo y sin extensión: es una partida. container.1 no lo es.',
                      en: 'Open the folder with the long number, then each one inside it until you find a file with a long name and no extension: that\'s a save. container.1 isn\'t.' },   // no game text
    impFiles:       { es: 'Un archivo por partida.', en: 'One file per save.' },
    impDrop:        { es: 'Suelta aquí tu partida', en: 'Drop your save here' },
    impDropping:    { es: 'Suéltala', en: 'Let go' },
    impOr:          { es: 'o', en: 'or' },
    impChoose:      { es: 'Seleccionar archivo', en: 'Choose file' },
    impPrivate:     { es: 'Se lee en tu navegador: no se envía ni se cambia.', en: 'Read in your browser: never sent, never changed.' },
    impReading:     { es: 'Leyendo la partida…', en: 'Reading the save…' },
    impReplace:     { es: 'Sustituirá lo que tiene ahora la Partida {n}.', en: 'It will replace what Save {n} holds now.' },
    impOther:       { es: 'Elegir otro archivo', en: 'Choose another file' },
    impFound:       { es: 'Esta es tu partida. Impórtala para ver tu 112 %, el mapa con lo que te falta y el Diario.',
                      en: 'This is your game. Import it to see your 112%, the map with what\'s missing and the Journal.' },
    impTime:        { es: '{h} h {m} min', en: '{h} h {m} min' },
    impSteel:       { es: 'Alma de Acero', en: 'Steel Soul' },          // MODE_STEEL
    impCompletion:  { es: 'Finalización', en: 'Completion' },          // COMPLETION
    impGeo:         { es: 'Geo', en: 'Geo' },                          // INV_NAME_GEO
    /* Following the game, said by what it gives: «rest at a bench» is the game's (CHARM_REMINDER:
       «while resting at a bench» / «mientras descansas en un banco»); the rest written for context.
       Browsers are names, not translated. */
    impSync:        { es: 'Ponerla al día en cada banco', en: 'Update it at every bench' },
    impBench:       { es: 'La Partida {n} se pone al día sola cada vez que descansas en un banco', en: 'Save {n} updates itself every time you rest at a bench' },   // its «rest at a bench» is CHARM_REMINDER's
    impOnlyIn:      { es: 'Solo en', en: 'Only in' },
    /* Following the game (js/live.js): the slot's line, the notice and the toast */
    liveFollows:    { es: 'Sigue a {file}', en: 'Follows {file}' },
    liveState_live: { es: 'en vivo', en: 'live' },
    liveState_paused: { es: 'en pausa', en: 'paused' },
    liveState_lost: { es: 'sin archivo', en: 'file missing' },
    liveFollow:     { es: 'Seguir al juego', en: 'Follow the game' },
    liveFollowShort: { es: 'Seguir', en: 'Follow' },                 // the same, on a phone
    liveFollowHint: { es: 'Elige el archivo de esta partida: se pone al día con él ahora y cada vez que descanses en un banco',
                      en: 'Pick this save\'s file: it catches up with it now and each time you rest on a bench' },
    liveUnlink:     { es: 'Dejar de seguir', en: 'Stop following' },
    /* The option quoted is the label of Chrome's own prompt (IDS_PERMISSION_ALLOW_EVERY_VISIT, its
       es translation; es-419 says «Permitir en cada visita»). */
    livePaused:     { es: 'Esta partida sigue a {file}, pero el navegador vuelve a pedir permiso para leerlo. Elige «Permitir en todas las visitas» y no lo pedirá más.',
                      en: 'This save follows {file}, but the browser asks again for permission to read it. Choose "Allow on every visit" and it won\'t ask again.' },
    liveResume:     { es: 'Reanudar', en: 'Resume' },
    liveResumeNo:   { es: 'Sin permiso, la partida no sigue al juego', en: 'Without permission, the save doesn\'t follow the game' },
    liveLost:       { es: 'No se encuentra {file}: la partida conserva lo que tenía y vuelve a seguir al juego en cuanto el archivo aparezca.',
                      en: '{file} can\'t be found: the save keeps what it had and follows the game again as soon as the file is back.' },
    liveRelink:     { es: 'Volver a elegirlo', en: 'Pick it again' },
    liveUpdated:    { es: 'Tu partida se ha puesto al día con el juego', en: 'Your save caught up with the game' },
    savesNoStorage: { es: 'Este navegador no deja guardar datos: solo hay una partida', en: 'This browser doesn\'t let the site save data: there\'s only one save' },

    /* Sheet panel */
    heroLabel:      { es: 'Daño del aguijón', en: 'Nail damage' },
    dps:            { es: 'Daño por segundo', en: 'Damage per second' },
    dpsShort:       { es: 'DPS', en: 'DPS' },
    range:          { es: 'Alcance', en: 'Range' },
    bestHit:        { es: 'Golpe más fuerte', en: 'Strongest attack' },
    hitsToDie:      { es: 'Golpes hasta morir', en: 'Hits until you die' },
    soulPerHit:     { es: 'Alma por golpe', en: 'Soul per hit' },
    healing:        { es: 'Curación', en: 'Healing' },
    health:         { es: 'Salud', en: 'Health' },
    soul:           { es: 'Alma', en: 'Soul' },
    notches:        { es: 'Muescas', en: 'Notches' },          // CHARM_TXT_NOTCHES
    equipped:       { es: 'Equipado', en: 'Equipped' },        // CHARM_TXT_EQUIPPED
    spells:         { es: 'Hechizos', en: 'Spells' },
    arts:           { es: 'Artes del aguijón', en: 'Nail Arts' },
    goTo:           { es: 'Ir a {label}', en: 'Go to {label}' },

    hitNoBonus:     { es: 'Aguijón sin bonos de daño', en: 'Nail with no damage bonuses' },
    hitStrength:    { es: 'Con {charm}', en: 'With {charm}' },
    hitFury:        { es: 'Furia de los caídos ardiendo', en: 'Fury of the Fallen burning' },
    hitElegy:       { es: '{nail} de aguijón más {beam} del rayo de la Elegía', en: '{nail} from the nail plus {beam} from the Elegy beam' },
    apsNote:        { es: '{aps} golpes por segundo', en: '{aps} hits per second' },
    rangeBase:      { es: 'Alcance base', en: 'Base range' },
    noBurstYet:     { es: 'Sin artes ni hechizos', en: 'No Nail Arts or spells' },
    twoMaskHits:    { es: '{n} si te pegan 2 máscaras', en: '{n} if they hit for 2 masks' },
    hitsToHeal:     { es: '{n} golpes para curar', en: '{n} hits to heal' },
    notLearned:     { es: 'Sin aprender', en: 'Not learned' },
    /* Heads a stepper's preview: it says that what follows you don't have yet.
       The lines describing what you ALREADY have go without a heading. */
    ifOneMore:      { es: 'Si subes uno', en: 'With one more' },
    pieceOf:        { es: '{what}: {n} de {max}', en: '{what}: {n} of {max}' },
    notchesTrimmed: { es: 'Con {n} muescas no te caben: te quitas {charms}', en: 'With {n} notches they no longer fit: {charms} taken off' },
    notchesTrimmedOne: { es: 'Con {n} muescas no te cabe: te quitas {charms}', en: 'With {n} notches it no longer fits: {charms} taken off' },
    soulCost:       { es: '{n} de alma', en: '{n} soul' },
    noFocus:        { es: 'No puedes curarte', en: 'You cannot heal' },
    healNote:       { es: '{masks} por Concentración', en: '{masks} per Focus' },
    maskOne:        { es: '1 máscara', en: '1 mask' },
    maskMany:       { es: '{n} máscaras', en: '{n} masks' },
    soulNote:       { es: '{n} de alma', en: '{n} soul' },
    /* What the HUD's orb says on hover. The sheet's soul is spent by hand, like the masks;
       it's only for show, it changes no figure. */
    notchesFree:    { es: '{n} libres', en: '{n} free' },
    notchesFreeOne: { es: '1 libre', en: '1 free' },
    overcharmed:    { es: 'Sobrecarga', en: 'Overcharmed' },   // CHARM_TXT_OVERCHARMED
    overcharmedTo:  { es: 'sobrecarga', en: 'overcharmed' },
    notchLack:      { es: 'faltan {n}', en: '{n} short' },   // after the arrow: "0 free → 2 short"
    overcharmBanner:{ es: 'Has superado tus muescas disponibles: recibes el doble de daño de todas las fuentes y no puedes equipar ningún amuleto más.',
                      en: 'You have gone past your available notches: you take double damage from every source and cannot equip any more charms.' },
    seeAll:         { es: 'Ver todas las estadísticas', en: 'See every stat' },
    hideAll:        { es: 'Ocultar el detalle', en: 'Hide the detail' },
    charmEffects:   { es: 'Lo que te dan tus amuletos', en: 'What your charms give you' },
    noCharmsYet:    { es: 'No llevas ningún amuleto equipado todavía.', en: 'You are not wearing any charm yet.' },
    /* Effects: the plates below the charm band */
    effectsTitle:   { es: 'Efectos', en: 'Effects' },
    effectsHint:    { es: 'lo que hacen tus amuletos y no sale en las cifras', en: "what your charms do that the numbers don't show" },
    effectsNone:    { es: 'Todo lo que hacen tus amuletos ya está en las cifras de arriba.', en: 'Everything your charms do is already in the numbers above.' },
    fragileTitleOne:{ es: 'Se rompe', en: 'It breaks' },
    fragileTitle:   { es: 'Se rompen', en: 'They break' },
    fragileLineOne: { es: 'Se rompe {charms}; Comepiernas lo arregla', en: '{charms} breaks; Leg Eater repairs it' },
    fragileLine:    { es: 'Se rompen {charms}; Comepiernas los arregla', en: '{charms} break; Leg Eater repairs them' },

    /* Full sheet */
    sheetTitle:     { es: 'Ficha', en: 'Stat sheet' },
    rowHint:        { es: 'pulsa una fila para ver cómo se calcula', en: 'click a row to see how it is worked out' },
    howCalc:        { es: 'Cómo se calcula', en: 'How it is worked out' },
    breakdown:      { es: 'Desglose', en: 'Breakdown' },
    andMore:        { es: '+{n} más', en: '+{n} more' },
    compareWith:    { es: 'Comparar con', en: 'Compare with' },
    cmpBase:        { es: 'Caballero base', en: 'Base Knight' },
    cmpBaseHint:    { es: 'Aguijón antiguo, 5 máscaras, sin amuletos', en: 'Old Nail, 5 masks, no charms' },
    cmpNoCharms:    { es: 'Sin amuletos', en: 'No charms' },
    cmpNoCharmsHint:{ es: 'Tus mismas mejoras sin ningún amuleto', en: 'Your same upgrades with no charms' },
    cmpPinned:      { es: 'Build fijada', en: 'Pinned build' },
    cmpPinnedHint:  { es: 'La build que fijaste', en: 'The build you pinned' },
    cmpPinFirst:    { es: 'Fija primero una build', en: 'Pin a build first' },
    pin:            { es: 'Fijar build actual', en: 'Pin this build' },
    pinHint:        { es: 'Guarda la build actual como referencia', en: 'Saves the current build as the reference' },
    unpin:          { es: 'Quitar', en: 'Remove' },
    vsBase:         { es: 'Respecto al Caballero base', en: 'Against the base Knight' },
    vsNoCharms:     { es: 'Respecto a tu build sin amuletos', en: 'Against your build with no charms' },
    vsPinned:       { es: 'Respecto a la build fijada', en: 'Against the pinned build' },
    vsRef:          { es: 'Respecto a la referencia', en: 'Against the reference' },
    notApplicable:  { es: 'no aplica', en: 'not applicable' },

    /* The health you have left, set on the health meter */
    hpFull:         { es: 'Vida completa', en: 'Full health' },
    hpOne:          { es: '1 máscara', en: '1 mask' },
    hpSetTitle:     { es: 'Quedarte en {n} máscaras', en: 'Drop to {n} masks' },
    hpFullTitle:    { es: 'Volver a la vida completa', en: 'Back to full health' },

    /* Inventory (the screen was "Your game" until 26 September 2026) */
    theNail:        { es: 'El aguijón', en: 'The nail' },
    body:           { es: 'Cuerpo', en: 'Body' },
    charmsTitle:    { es: 'Amuletos', en: 'Charms' },
    clearCharms:    { es: 'Vaciar', en: 'Clear' },
    clearCharmsHint:{ es: 'Quita todos los amuletos', en: 'Removes every charm' },
    masksField:     { es: 'Máscaras', en: 'Masks' },
    masksNote:      { es: 'de 5 a 9', en: 'from 5 to 9' },
    vesselsField:   { es: 'Vasijas de alma', en: 'Soul vessels' },
    vesselsNote:    { es: 'de 0 a 3', en: 'from 0 to 3' },
    notchesField:   { es: 'Muescas de amuletos', en: 'Charm notches' },
    notchesNote:    { es: 'de 3 a 11', en: 'from 3 to 11' },
    abilities:      { es: 'Habilidades', en: 'Abilities' },
    notFound:       { es: 'Sin conseguir', en: 'Not found' },
    equipmentTitle: { es: 'Equipo', en: 'Equipment' },
    navProgress:    { es: 'Progreso', en: 'Progress' },
    pgCompletion:   { es: 'Finalización', en: 'Completion' },   // COMPLETION
    pgNavHint:      { es: 'Progreso: {pct} de finalización', en: 'Progress: {pct} completion' },
    pgInGame:       { es: 'En el Inventario', en: 'On the Inventory' },
    pgInGameHint:   { es: 'Se marca en el Inventario, porque cambia tus números', en: 'Marked on the Inventory, because it changes your figures' },
    pgMark:         { es: 'Marcar como conseguido', en: 'Mark as done' },
    pgUnmark:       { es: 'Quitar la marca', en: 'Unmark' },
    pgmGot:         { es: 'Conseguido en tu partida', en: 'Got in your game' },
    pgOpen:         { es: '{cat}: {got} de {max}', en: '{cat}: {got} of {max}' },
    pgCat_bosses:   { es: 'Jefes', en: 'Bosses' },
    pgCat_dreams:   { es: 'Guerreros de los sueños', en: 'Warrior Dreams' },
    pgCat_colosseum:{ es: 'Coliseo de los Insensatos', en: 'Colosseum of Fools' },
    pgCat_charms:   { es: 'Amuletos', en: 'Charms' },
    pgCat_equipment:{ es: 'Equipo', en: 'Equipment' },
    pgCat_spells:   { es: 'Hechizos', en: 'Spells' },
    pgCat_arts:     { es: 'Artes del aguijón', en: 'Nail Arts' },
    pgCat_masks:    { es: 'Fragmentos de máscara', en: 'Mask Shards' },
    pgCat_vessels:  { es: 'Fragmentos de vasija', en: 'Vessel Fragments' },
    pgCat_nail:     { es: 'Mejoras del aguijón', en: 'Nail Upgrades' },
    pgSeeAll:       { es: 'Ver los {n} en el mapa', en: 'See all {n} on the map' },
    pgByWorld:      { es: 'En el mundo', en: 'In the world' },
    pgByRewards:    { es: 'Recompensas', en: 'Rewards' },
    pgUpgrades:     { es: 'Mejoras', en: 'Upgrades' },
    pgNailCost:     { es: '{geo} geo · {ore} de Mineral Pálido', en: '{geo} geo · {ore} Pale Ore' },   // the ore's name as the game's (pgmL_pale-ore)
    pgCat_dreamNail:{ es: 'Aguijón Onírico y esencia', en: 'Dream Nail and Essence' },
    pgCat_dreamers: { es: 'Soñadores', en: 'Dreamers' },
    pgCat_grimm:    { es: 'La Compañía de Grimm', en: 'The Grimm Troupe' },   // UI_MENU_STYLE_GRIMM
    // The Troupe's two endings, one point: between them, and the one the other closed.
    pgOr:           { es: 'o', en: 'or' },
    pgClosed:       { es: 'Cerrado', en: 'Closed' },
    pgCat_godmaster:{ es: 'Buscador de Dioses', en: 'Godmaster' },   // UI_MENU_STYLE_GG
    // The achievements (js/achievements.js), Progress's second tab.
    pgFeats:        { es: 'Logros', en: 'Achievements' },   // SCREEN_ACHIEVEMENTS
    pgOnlyMissing:  { es: 'Solo lo que falta', en: "Only what's missing" },
    // The starting points under the figure (free mode), after presetsLbl: a new game, or all of it.
    pgStartZero:    { es: 'Partida nueva', en: 'New Game' },   // PROFILE_NEW_GAME
    pgStartZeroHint:{ es: 'Como al empezar la partida: nada de lo que cuenta para el 112 %, ni amuletos, ni entradas del Diario, ni mejoras',
                      en: 'As at the start of the game: nothing the 112% counts, no charms, no Journal entries, no upgrades' },
    pgStartAll:     { es: 'Todo conseguido', en: 'Everything done' },
    pgStartAllHint: { es: 'Todo lo que cuenta para el 112 % conseguido', en: 'Everything the 112% counts, done' },
    pgNothingMissing: { es: 'No te falta nada', en: 'Nothing missing' },
    featSecret:     { es: 'Secreto', en: 'Secret' },   // HIDDEN_ACHIEVEMENT_TITLE
    featSecretHint: { es: 'Este logro está oculto', en: 'This achievement is hidden' },   // HIDDEN_ACHIEVEMENT
    featLikely:     { es: 'Tu partida apunta a que sí', en: 'Your save points to yes' },
    featByHand:     { es: 'Se marca a mano', en: 'Marked by hand' },
    // What a plate warns of, in red: the site's label before the game's names.
    pgmFeat:        { es: 'Logro:', en: 'Achievement:' },
    featHandNote:   { es: 'El juego da estos al terminar la partida, con el tiempo y el porcentaje de ese momento, y la partida no los guarda: márcalos tú. Tus marcas siguen aunque la partida esté enlazada.', en: 'The game awards these when you finish, with the time and the completion of that moment, and the save doesn\'t keep them: mark them yourself. Your marks stay even with a linked save.' },
    featInInventory:{ es: 'Se marca en el Inventario', en: 'Marked on the Inventory' },
    featOnMap:      { es: 'Se marca en el Mapa', en: 'Marked on the Map' },
    featInJournal:  { es: 'Se marca en el Diario', en: 'Marked in the Journal' },
    featInCompletion:{ es: 'Se marca en Finalización', en: 'Marked on Completion' },
    featGroup_charms:   { es: 'Amuletos', en: 'Charms' },   // PANE_CHARMS
    featGroup_masks:    { es: 'Fragmentos de máscara', en: 'Mask Shards' },   // INV_NAME_HEARTPIECE_0
    featGroup_vessels:  { es: 'Fragmentos de vasija', en: 'Vessel Fragments' },   // INV_NAME_SOULORBS_0
    featGroup_bosses:   { es: 'Jefes', en: 'Bosses' },
    featGroup_essence:  { es: 'Esencia', en: 'Essence' },   // INV_NAME_DREAMCORE
    featGroup_grubs:    { es: 'Larvas', en: 'Grubs' },
    featGroup_stags:    { es: 'Estaciones de ciervos', en: 'Stag Stations' },
    featGroup_misc:     { es: 'Personajes y misiones', en: 'Characters and quests' },
    featGroup_challenges:{ es: 'Desafíos', en: 'Challenges' },
    featGroup_endings:  { es: 'Finales', en: 'Endings' },
    featGroup_dreams:   { es: 'Sueños Ocultos', en: 'Hidden Dreams' },   // UI_MENU_STYLE_HD
    featGroup_grimm:    { es: 'La Compañía de Grimm', en: 'The Grimm Troupe' },   // UI_MENU_STYLE_GRIMM
    featGroup_godmaster:{ es: 'Buscador de Dioses', en: 'Godmaster' },   // UI_MENU_STYLE_GG
    // Your account's achievements: Steam's file (js/steam.js) or by hand (js/app-progress.js).
    steamTitle:     { es: 'Logros de Steam', en: 'Achievements on Steam' },
    steamSaveTitle: { es: 'Esta partida', en: 'This save' },
    acctHandTitle:  { es: 'Tu cuenta, a mano', en: 'Your account, by hand' },
    steamScene:     { es: 'Suelta aquí el archivo de logros de Steam', en: 'Drop Steam\'s achievements file here' },
    steamChoose:    { es: 'Elegir el archivo', en: 'Choose the file' },
    acctNone:       { es: 'Sin enlazar', en: 'Not linked' },
    acctIdleHint:   { es: 'Los logros son de la cuenta, no de la partida', en: 'Achievements belong to the account, not to the save' },
    steamChooseFile:{ es: 'Elegir el archivo de Steam', en: 'Choose Steam\'s file' },
    acctHandBtn:    { es: 'Marcar a mano', en: 'Tick by hand' },
    steamDropHere:  { es: 'Suéltalo aquí', en: 'Drop it here' },
    steamStepsTitle:{ es: 'El archivo de logros de Steam', en: 'Steam\'s achievements file' },
    steamStepsLead: { es: 'Los logros son de tu cuenta, no de una partida. Steam los guarda en tu ordenador y el sitio lee ese archivo aquí, en tu navegador.', en: 'Achievements belong to your account, not to a save. Steam keeps them on your computer and the site reads that file here, in your browser.' },
    steamStep1:     { es: 'Copia la carpeta de Steam', en: 'Copy Steam\'s folder' },
    steamStep3:     { es: 'Elige el archivo de tu cuenta', en: 'Pick your account\'s file' },
    steamAccountId: { es: 'número de cuenta', en: 'account number' },
    steamPrivate:   { es: 'Se lee aquí, en tu navegador: no se envía a ningún sitio.', en: 'Read here, in your browser: it isn\'t sent anywhere.' },
    steamFileNote:  { es: 'Lleva el número de tu cuenta de Steam en medio. El otro, el que empieza por UserGameStatsSchema, no es este.', en: 'It carries your Steam account\'s number in the middle. The other one, starting with UserGameStatsSchema, isn\'t it.' },
    steamFlatpak:   { es: 'Steam de Flatpak', en: 'Flatpak Steam' },
    steamPick:      { es: 'Seleccionar archivo', en: 'Choose file' },
    steamOther:     { es: 'Elegir otro archivo', en: 'Choose another file' },
    steamFollow:    { es: 'Seguir el archivo', en: 'Follow the file' },
    steamFollowHint:{ es: 'Se pone al día cada vez que Steam lo escribe: al desbloquear un logro y al abrir el juego', en: 'Catches up each time Steam writes it: on unlocking an achievement and on opening the game' },
    steamFollowBlocked: { es: 'El navegador no deja seguir archivos de esa carpeta (Archivos de programa, Library). Elígelo con «Seleccionar archivo» y vuelve a elegirlo cuando cambie.', en: 'The browser won\'t follow files in that folder (Program Files, Library). Pick it with "Choose file" and pick it again when it changes.' },
    steamFollows:   { es: 'Sigue el archivo', en: 'Follows the file' },
    steamRead:      { es: 'Leído el {date}', en: 'Read on {date}' },
    steamBad:       { es: 'No es el archivo de logros de Hollow Knight de Steam', en: 'Not Steam\'s Hollow Knight achievements file' },
    steamReading:   { es: 'Leyendo el archivo…', en: 'Reading the file…' },
    steamToast:     { es: 'Steam: {n} de {max} logros', en: 'Steam: {n} of {max} achievements' },
    steamRemove:    { es: 'Quitar', en: 'Remove' },
    steamUnlink:    { es: 'Dejar de seguir', en: 'Stop following' },
    steamChange:    { es: 'Cambiar', en: 'Change' },
    steamLink:      { es: 'Enlazar Steam', en: 'Link Steam' },
    acctSteam:      { es: 'Cuenta de Steam', en: 'Steam account' },
    acctHand:       { es: 'Tu cuenta', en: 'Your account' },
    acctHandLine:   { es: 'Marcada a mano · {n} logros', en: 'Ticked by hand · {n} achievements' },
    acctHandHint:   { es: 'Toca un logro para marcarlo o quitarlo. Es tu cuenta, no esta partida: se queda al cambiar de partida.', en: 'Tap an achievement to tick or untick it. It\'s your account, not this save: it stays when you change saves.' },
    steamSaveDoes:  { es: 'Esta partida cumple {n}', en: 'This save fulfils {n}' },
    featUnlockedOn: { es: 'Conseguido el {date}', en: 'Unlocked on {date}' },
    featUnlocked:   { es: 'Conseguido', en: 'Unlocked' },
    pgSeerNote:     { es: '2400 de esencia', en: '2400 essence' },
    pgTab112:       { es: '112{pct}', en: '112{pct}' },
    pgTabMap:       { es: 'Mapa', en: 'Map' },   // INV_NAME_MAP
    pgMapKinds:     { es: 'Qué se ve en el mapa', en: 'What the map shows' },
    pgMapShowFound: { es: 'Ver también lo conseguido', en: 'Also show what you have' },
    pgMapWhole:     { es: 'Ver siempre el mapa entero', en: 'Always show the whole map' },
    pgMapNames:     { es: 'Ver los nombres de las zonas', en: 'Show the area names' },
    pgmEssence:     { es: '{n} de esencia', en: '{n} essence' },
    pgmGrubs:       { es: '{n} larvas', en: '{n} grubs' },
    pgmSearch:      { es: 'Buscar en el mapa', en: 'Search the map' },
    pgmSearchNone:  { es: 'Nada con ese nombre', en: 'Nothing by that name' },
    pgmSearchTitle: { es: 'Nombre del mapa', en: 'Map title' },
    pgmGrpShow:     { es: 'Mostrar todo el grupo', en: 'Show the whole group' },
    pgmGrpHide:     { es: 'Esconder todo el grupo', en: 'Hide the whole group' },
    pgmFoldOpen:    { es: 'Desplegar {g}', en: 'Open {g}' },
    pgmFoldClose:   { es: 'Plegar {g}', en: 'Close {g}' },
    pgmChoose:      { es: 'Elegir cuáles', en: 'Choose which' },
    pgmShowAll:     { es: 'Mostrar todo', en: 'Show all' },
    pgmHideAll:     { es: 'Esconder todo', en: 'Hide all' },
    pgmGoInv:       { es: 'Ir al Inventario', en: 'Go to the Inventory' },
    pgmG_collect:   { es: 'Coleccionables', en: 'Collectibles' },
    pgmG_c112:      { es: 'Del 112{pct}', en: 'Towards 112{pct}' },
    pgmG_places:    { es: 'Lugares', en: 'Places' },
    pgmG_mine:      { es: 'Tu partida', en: 'Your game' },
    'pgmG_c112':    { es: 'Para el 112{pct}', en: 'Towards 112{pct}' },
    pgmG_quests:    { es: 'Misiones', en: 'Quests' },
    'pgmL_mask-shard': { es: 'Fragmentos de máscara', en: 'Mask Shards' },
    'pgmL_vessel-fragment': { es: 'Fragmentos de vasija', en: 'Vessel Fragments' },
    'pgmL_pale-ore': { es: 'Mineral Pálido', en: 'Pale Ore' },   // INV_NAME_ORE
    pgmL_grub:      { es: 'Larvas cautivas', en: 'Captive Grubs' },
    'pgmL_charm-notch': { es: 'Muescas de amuleto', en: 'Charm Notches' },
    'pgmL_simple-key': { es: 'Llaves simples', en: 'Simple Keys' },
    'pgmL_rancid-egg': { es: 'Huevos podridos', en: 'Rancid Eggs' },
    pgmL_relics:    { es: 'Reliquias', en: 'Relics' },
    pgmL_map:       { es: 'Mapas', en: 'Maps' },
    'pgmL_whispering-root': { es: 'Raíces susurrantes', en: 'Whispering Roots' },
    'pgmL_grimmkin-flame': { es: 'Llamas de los Grimarios', en: 'Grimmkin Flames' },
    pgmL_stag:      { es: 'Estaciones de ciervo', en: 'Stag Stations' },
    pgmN_chest:     { es: 'Cofre de geo', en: 'Geo chest' },
    pgmN_rock:      { es: 'Roca de geo', en: 'Geo rock' },
    pgmN_totem:     { es: 'Tótem de alma', en: 'Soul totem' },
    pgmN_tablet:    { es: 'Tablilla', en: 'Lore tablet' },
    pgmL_charms:    { es: 'Amuletos', en: 'Charms' },   // PANE_CHARMS
    pgmL_equipment: { es: 'Equipo', en: 'Equipment' },
    pgmL_spells:    { es: 'Hechizos', en: 'Spells' },
    pgmL_arts:      { es: 'Artes del aguijón', en: 'Nail Arts' },
    'pgmL_dream-nail': { es: 'Aguijón Onírico', en: 'Dream Nail' },   // INV_NAME_DREAMNAIL_A
    pgmL_trials:    { es: 'Pruebas del Coliseo', en: 'Colosseum trials' },
    'pgmL_grimm-troupe': { es: 'La Compañía de Grimm', en: 'The Grimm Troupe' },   // UI_MENU_STYLE_GRIMM
    seeOnMap:       { es: 'Ver en el mapa', en: 'See on the map' },
    pgmFocusCount:  { es: '{n} en el mapa', en: '{n} on the map' },
    pgmFocusMissing: { es: 'te faltan {n}', en: '{n} missing' },
    pgmFocusOf:     { es: '{i} de {n}', en: '{i} of {n}' },
    pgmFocusPrev:   { es: 'Anterior', en: 'Previous' },
    pgmFocusNext:   { es: 'Siguiente', en: 'Next' },
    pgmFocusExit:   { es: 'Salir', en: 'Exit' },
    pgmRoute:       { es: 'Cómo llegar', en: 'How to get there' },
    pgmRouteHide:   { es: 'Quitar el camino', en: 'Hide the way' },
    pgmRouteNote:   { es: 'Desde tu banco, a pie por las puertas: no sabe qué habilidades tienes ni usa ciervos ni tranvías.', en: "From your bench, on foot through the doors: it doesn't know your abilities and takes no stag or tram." },
    pgmRouteNone:   { es: 'No hay camino a pie desde tu banco.', en: "There's no way on foot from your bench." },
    /* The Map's admin mode (js/app-map.js, #…&admin=1): for the maintainer, not a user's screen. */
    admTitle:       { es: 'Admin · Mapa', en: 'Admin · Map' },
    admCount:       { es: '{s} guardadas · {p} pendientes', en: '{s} saved · {p} pending' },
    admHint:        { es: 'Arrastra un pin a su sitio, o elígelo y muévelo con las flechas (Mayús: pasos grandes).', en: 'Drag a pin to where it goes, or pick it and nudge it with the arrow keys (Shift: big steps).' },
    admData:        { es: 'Datos', en: 'Data' },
    admNow:         { es: 'Ahora', en: 'Now' },
    admReset:       { es: 'Restablecer', en: 'Restore' },
    admUndo:        { es: 'Deshacer', en: 'Undo' },
    admSave:        { es: 'Guardar', en: 'Save' },
    admCopy:        { es: 'Copiar', en: 'Copy' },
    admSaved:       { es: 'Guardado en js/map-fixes.js', en: 'Saved to js/map-fixes.js' },
    admFail:        { es: 'No se pudo guardar: {e}', en: "Couldn't save: {e}" },
    admCopied:      { es: 'Líneas copiadas: pégalas dentro de FIXES en js/map-fixes.js', en: 'Lines copied: paste them inside FIXES in js/map-fixes.js' },
    admNoServer:    { es: 'Sin servidor (npm run admin): solo copiar', en: 'No server (npm run admin): copy only' },
    pgmG_hunt:      { es: 'Enemigos y jefes', en: 'Enemies and bosses' },
    pgmG_secrets:   { es: 'Secretos y geo', en: 'Secrets and geo' },
    pgmL_foes:      { es: 'Enemigos', en: 'Enemies' },
    'pgmL_other-bosses': { es: 'Otros jefes', en: 'Other bosses' },
    pgmL_npcs:      { es: 'Encuentros con personajes', en: 'Meetings with characters' },
    pgmL_walls:     { es: 'Muros y suelos que se rompen', en: 'Walls and floors that break' },
    pgmL_hidden:    { es: 'Zonas ocultas', en: 'Hidden places' },
    pgmL_chests:    { es: 'Cofres de geo', en: 'Geo chests' },
    pgmL_rocks:     { es: 'Rocas de geo', en: 'Geo rocks' },
    pgmL_totems:    { es: 'Tótems de alma', en: 'Soul totems' },
    pgmL_tablets:   { es: 'Tablillas', en: 'Lore tablets' },
    pgmS_wall:      { es: 'Muro que se rompe', en: 'Breakable wall' },
    pgmS_floor:     { es: 'Suelo que se rompe', en: 'Breakable floor' },
    pgmS_oneway:    { es: 'Muro de un solo lado', en: 'One-way wall' },
    pgmS_hidden:    { es: 'Zona oculta', en: 'Hidden place' },
    // A hidden place whose mask covers again once you step out: the save never keeps it found.
    pgmS_forgot:    { es: 'Tu partida no guarda si la has encontrado', en: "Your save doesn't keep whether you found it" },
    pgmFoeHere:     { es: '{n} en la sala', en: '{n} in the room' },
    pgmFoeLeft:     { es: 'Te faltan {n}', en: '{n} left' },
    pgmInJournal:   { es: 'Ver en el Diario', en: 'See in the Journal' },
    pgmMeet:        { es: 'Encuentro {i} de {n}', en: 'Meeting {i} of {n}' },
    pgmOpened:      { es: 'Abierto', en: 'Opened' },
    pgmNotOpened:   { es: 'Sin abrir', en: 'Not opened' },
    pgmBroken:      { es: 'Rota', en: 'Broken' },
    pgmNotBroken:   { es: 'Sin romper', en: 'Not broken' },
    pgmFoundPlace:  { es: 'Encontrada', en: 'Found' },
    pgmNotFoundPlace: { es: 'Sin encontrar', en: 'Not found' },
    pgmMet:         { es: 'Ya lo has visto aquí', en: "You've met them here" },
    pgmNotMet:      { es: 'Aún no', en: 'Not yet' },
    pgmL_keys:      { es: 'Objetos clave', en: 'Key items' },
    pgmL_bosses:    { es: 'Jefes', en: 'Bosses' },
    pgmL_graves:    { es: 'Tumbas de guerreros', en: 'Warriors\' graves' },
    pgmL_dreamers:  { es: 'Soñadores', en: 'Dreamers' },
    pgmL_benches:   { es: 'Bancos', en: 'Benches' },
    pgmL_people:    { es: 'Tiendas y personajes', en: 'Shops and characters' },
    pgmL_trams:     { es: 'Estaciones de tranvía', en: 'Tram Stations' },
    pgmL_lifts:     { es: 'Ascensores', en: 'Lifts' },
    pgmL_springs:   { es: 'Aguas termales', en: 'Hot Springs' },
    pgmL_cocoons:   { es: 'Capullos', en: 'Cocoons' },
    'pgmL_my-bench':{ es: 'Tu banco', en: 'Your bench' },
    pgmFragQueen:   { es: 'Te lo da la Dama Blanca', en: 'The White Lady gives it to you' },   // QUEEN_SUPER + QUEEN_MAIN
    pgmFragKing:    { es: 'En el cuerpo del Rey Pálido, al final del Palacio Blanco', en: "On the Pale King's body, at the end of the White Palace" },   // WHITE_PALACE; Rey Pálido as in WISHING_WELL_INSPECT
    pgmRespawn:     { es: 'Reaparecerás aquí', en: 'You\'ll wake up here' },   // not a bench: by a dreamer's body
    pgmL_shade:     { es: 'Tu sombra', en: 'Your shade' },
    pgmL_gate:      { es: 'Portal Onírico', en: 'Dreamgate' },   // INV_NAME_DREAMGATE
    pgmL_markers:   { es: 'Marcadores', en: 'Markers' },   // CTRL_MARKERS
    pgmP_bench:     { es: 'Banco', en: 'Bench' },   // KEY_BENCH
    pgmP_tram:      { es: 'Estación de tranvía', en: 'Tram Station' },   // KEY_TRAM
    pgmP_lift:      { es: 'Ascensor', en: 'Lift' },
    pgmOpen:        { es: 'Abierta en tu partida', en: 'Open in your game' },
    pgmClosed:      { es: 'Aún cerrada en tu partida', en: 'Still closed in your game' },
    pgmP_spa:       { es: 'Aguas termales', en: 'Hot Spring' },   // KEY_SPA
    pgmP_cocoon:    { es: 'Capullo', en: 'Cocoon' },   // KEY_COCOON
    pgmM_r:         { es: 'Marcador Acorazado', en: 'Shell Marker' },   // MARKER_R_NAME
    pgmM_b:         { es: 'Marcador Escarabajo', en: 'Scarab Marker' },   // MARKER_B_NAME
    pgmM_y:         { es: 'Marcador Ficha', en: 'Token Marker' },   // MARKER_Y_NAME
    pgmM_w:         { es: 'Marcador Brillante', en: 'Gleaming Marker' },   // MARKER_W_NAME
    pgmW_sly:       { es: 'Sly', en: 'Sly' },   // SLY_MAIN
    pgmW_iselda:    { es: 'Iselda', en: 'Iselda' },   // ISELDA_MAIN
    pgmW_salubra:   { es: 'Salubra', en: 'Salubra' },   // CHARM_SLUG_MAIN
    pgmW_legeater:  { es: 'Comepiernas', en: 'Leg Eater' },   // LEGEATER_MAIN
    pgmW_lemm:      { es: 'Lemm', en: 'Lemm' },   // RELICDEALER_MAIN
    pgmW_jiji:      { es: 'Jiji', en: 'Jiji' },   // JIJI_MAIN
    pgmW_nailsmith: { es: 'Forjaguijones', en: 'Nailsmith' },   // NAILSMITH_MAIN
    pgmW_seer:      { es: 'Vidente', en: 'Seer' },   // DREAM_MOTH_MAIN
    pgmW_grubfather:{ es: 'Padre Larva', en: 'Grubfather' },   // no game text: the Spanish wiki's name
    pgmW_colosseum: { es: 'Coliseo de los Insensatos', en: 'Colosseum of Fools' },   // COLOSSEUM
    pgmW_blackegg:  { es: 'Templo del Huevo Negro', en: 'Black Egg Temple' },   // KEY_BLACKEGG
    pgmW_godseeker: { es: 'Buscador de Dioses', en: 'Godseeker' },   // GODSEEKER_MAIN
    pgZoomIn:       { es: 'Acercar', en: 'Zoom in' },
    pgZoomOut:      { es: 'Alejar', en: 'Zoom out' },
    pgMapBig:       { es: 'Mapa grande', en: 'Large map' },
    pgMapSmall:     { es: 'Mapa normal', en: 'Normal map' },
    pgMapFull:      { es: 'Pantalla completa', en: 'Full Screen' },   // VIDEO_FULLSCREEN
    pgMapFullExit:  { es: 'Salir de pantalla completa', en: 'Exit full screen' },
    pgNkgOr:        { es: 'o el destierro', en: 'or the banishment' },
    shadeTag:       { es: 'Tu sombra', en: 'Your shade' },
    shadeBanner:    { es: 'Te espera en {area} con {geo} geo.', en: 'It waits in {area} with {geo} geo.' },
    shadeCard:      { es: 'Sombra en {area} · {geo} geo', en: 'Shade in {area} · {geo} geo' },
    impVersion:     { es: 'Guardada con la versión {v}', en: 'Saved with version {v}' },
    impMods:        { es: 'mods: {mods}', en: 'mods: {mods}' },
    itemsTitle:     { es: 'Objetos', en: 'Items' },
    relicsWorth:    { es: 'Lemm pagaría {geo} geo por tus reliquias', en: 'Lemm would pay {geo} geo for your relics' },
    bankNote:       { es: '+{geo} en el banco', en: '+{geo} in the bank' },
    countLess:      { es: '{what}: uno menos', en: '{what}: one less' },
    countMore:      { es: '{what}: uno más', en: '{what}: one more' },
    shardsNote:     { es: 'cuatro forman una máscara', en: 'four make a mask' },
    fragmentsNote:  { es: 'tres forman una vasija', en: 'three make a vessel' },
    cloakLbl:       { es: 'Capa', en: 'Cloak' },
    grimmPhase:     { es: 'Fase {n}', en: 'Phase {n}' },
    grimmNoAttack:  { es: 'No ataca', en: 'Does not attack' },
    grimmNeedsDream:{ es: 'Fase 4: se consigue venciendo al Rey Pesadilla Grimm, con el Aguijón Onírico', en: 'Phase 4: earned by defeating Nightmare King Grimm, with the Dream Nail' },
    inspMissing:    { es: 'Sin conseguir: haz clic para desbloquearlo', en: 'Not found: click to unlock it' },
    ownHere:        { es: 'Marcar como conseguido', en: 'Mark as found' },
    ownHereHint:    { es: 'Márcalo como conseguido en tu partida', en: 'Mark it as found in your game' },
    inspFixed:      { es: 'No se puede quitar', en: 'It cannot be removed' },
    hallLockedShort:{ es: 'Aún bloqueada en tu partida', en: 'Still locked in your game' },
    hallLocked:     { es: 'En tu partida esta estatua aún está bloqueada: se desbloquea venciendo a su jefe en el reino.', en: 'In your game this statue is still locked: it unlocks by beating its boss in the kingdom.' },
    fragBroken:     { es: 'Este amuleto se ha roto y el poder de su interior se ha apagado. No se puede equipar.', en: 'This charm has broken, and the power inside has been silenced. It can not be equipped.' }, // CHARM_DESC_23_BROKEN, its last line
    fragDivine:     { es: 'Lo tiene la Divina: te lo devolverá irrompible.', en: 'The Divine has it: she\'ll give it back unbreakable.' },
    fragRepaired:   { es: 'Ya está reparado', en: 'It\'s been repaired' },
    fragUnbreakable:{ es: 'Ya es irrompible', en: 'It\'s unbreakable now' },
    fragBreak:      { es: 'Se ha roto', en: 'It broke' },
    ownedTitle:     { es: 'Amuletos conseguidos', en: 'Charms found' },
    ownAll:         { es: 'Todos', en: 'All' },
    ownNone:        { es: 'Ninguno', en: 'None' },
    less:           { es: 'Menos', en: 'Less' },
    more:           { es: 'Más', en: 'More' },
    none:           { es: 'ninguna', en: 'none' },

    /* Charm grid */
    quickHintHover: { es: 'un clic equipa o quita', en: 'one click equips or removes' },
    quickHintTouch: { es: 'un toque equipa o quita', en: 'one tap equips or removes' },
    quickHintUnlock:{ es: 'los apagados se desbloquean', en: 'the dimmed ones can be unlocked' },
    detailMore:     { es: 'y {n} más en la ficha completa', en: 'and {n} more in the full sheet' },
    detailSumTitle: { es: 'Lo que suman tus amuletos', en: 'What your charms add up to' },
    detailHintHover:{ es: 'Pasa el ratón por un amuleto para ver qué cambiaría en tu build; un clic lo equipa o lo quita.',
                      en: 'Hover a charm to see what it would change in your build; one click equips or removes it.' },
    detailHintTouch:{ es: 'Toca un amuleto para equiparlo o quitarlo: aquí verás qué cambia en tu build.',
                      en: 'Tap a charm to equip or remove it: what it changes in your build shows up here.' },
    unequipTitle:   { es: 'Quitar {charm}', en: 'Remove {charm}' },
    equipTitle:     { es: 'Equipar {charm}', en: 'Equip {charm}' },
    swapTitle:      { es: 'Sustituir {old} por {new}', en: 'Swap {old} for {new}' },

    /* The charm's detail, next to the grid */
    inspBlocked:    { es: '{reason}. Esto es lo que haría si tuvieras muescas libres:', en: '{reason}. This is what it would do with free notches:' },
    inspSwap:       { es: 'Sustituiría a {charm}', en: 'It would replace {charm}' },
    inspSwapOver:   { es: ' · te dejaría sobrecargado', en: ' · it would leave you overcharmed' },
    inspOver:       { es: 'Te dejaría sobrecargado: recibirías el doble de daño', en: 'It would leave you overcharmed: you would take double damage' },
    inspCond:       { es: '{cond}: ahora mismo no está activo', en: '{cond}: it is not active right now' },
    inspNeeds:      { es: 'Necesita {what}', en: 'It needs {what}' },
    inspEffectIn:   { es: 'Efecto en tu build', en: 'Effect on your build' },
    inspEffectIf:   { es: 'Efecto si lo equipas', en: 'Effect if you equip it' },
    inspEmpty:      { es: 'No cambia ninguna estadística con tu build actual.', en: 'It changes no stat in your current build.' },
    notchOne:       { es: '1 muesca', en: '1 notch' },
    notchMany:      { es: '{n} muescas', en: '{n} notches' },
    notchFree:      { es: 'Sin coste de muescas', en: 'No notch cost' },
    breaksOnDeath:  { es: 'se rompe al morir', en: 'breaks on death' },
    withCharms:     { es: 'con {charms}', en: 'with {charms}' },


    /* Deltas */
    dNew:           { es: 'nuevo', en: 'new' },
    dGone:          { es: 'ya no', en: 'gone' },
    dNowYes:        { es: 'ahora sí', en: 'now on' },
    dNowNo:         { es: 'ahora no', en: 'now off' },
    dWas:           { es: 'Antes: {v}', en: 'Before: {v}' },
    yes:            { es: 'Sí', en: 'Yes' },
    no:             { es: 'No', en: 'No' },
    withoutShort:   { es: 'sin {what}', en: 'no {what}' },
    notShort:       { es: 'no {what}', en: 'no {what}' },
    becomesShort:   { es: 'pasan a ser {what}', en: 'becomes {what}' },

    /* Requirements (charm.needs) */
    needSpellVs:    { es: 'Espíritu vengativo', en: 'Vengeful Spirit' },
    needSpellAny:   { es: 'un hechizo', en: 'a spell' },
    needArtAny:     { es: 'un arte del aguijón', en: 'a Nail Art' },
    needCloak1:     { es: 'la Capa de ala de polilla', en: 'the Mothwing Cloak' },
    needCloak2:     { es: 'la Capa sombría', en: 'the Shade Cloak' },
    needDream:      { es: 'el Aguijón Onírico', en: 'the Dream Nail' },

    /* Notices */
    linkCopied:     { es: 'Enlace copiado', en: 'Link copied' },
    copyThis:       { es: 'Copia este enlace:', en: 'Copy this link:' },
    toastOvercharm: { es: 'Sobrecarga: recibes el doble de daño', en: 'Overcharmed: you take double damage' },
    toastPinned:    { es: 'Build fijada como referencia', en: 'Build pinned as the reference' },

    /* Combat simulator */
    fightPick:      { es: 'Elige un enemigo', en: 'Pick an enemy' },
    fightPickLabel: { es: 'Enemigo', en: 'Enemy' },
    fightBosses:    { es: 'Jefes', en: 'Bosses' },
    fightEnemies:   { es: 'Enemigos', en: 'Enemies' },
    fightNone:      { es: 'Elige arriba contra quién quieres pelear', en: 'Pick who you want to fight above' },
    fightNoFoe:     { es: 'Elige un enemigo para ver sus ataques.', en: 'Pick an enemy to see its attacks.' },
    fightNoTarget:  { es: 'Sin enemigo al que pegar', en: 'Nothing to hit yet' },
    fightCount:     { es: '{n} en la lista', en: '{n} on the list' },
    fightPhase:     { es: 'Fase {n} de {total}', en: 'Phase {n} of {total}' },
    fightStanding:  { es: '{n} en pie de {total}', en: '{n} standing of {total}' },
    fightTotal:     { es: '{n} en total', en: '{n} in total' },
    fightSummons:   { es: 'Invoca', en: 'Summons' },
    fightSummonOne: { es: 'Invocar {name}', en: 'Summon {name}' },
    fightMinions:   { es: 'Lo que ha salido', en: 'What it has summoned' },
    logPhase:       { es: 'Cae la fase {n}. Entra la {next}.', en: 'Phase {n} falls. Phase {next} begins.' },
    logNextIn:      { es: 'Entra otro. Quedan {left} por entrar.', en: 'Another steps in. {left} still to come.' },
    logFrenzy:      { es: 'Frenesí: el que queda sube a {n} y se cura.', en: 'Frenzy: the survivor goes up to {n} and heals.' },
    logDecisive:    { es: '{name} cae y con ella se acaba el combate.', en: '{name} falls and the fight ends with it.' },
    logSummon:      { es: 'Sale {name}: {n} de vida.', en: '{name} appears: {n} health.' },
    logMinion:      { es: '{name} cae. +{soul} de alma.', en: '{name} falls. +{soul} soul.' },
    logMinionNoSoul:{ es: '{name} cae. No da alma.', en: '{name} falls. It gives no soul.' },
    // Spells, impact by impact
    selHint:        { es: 'Qué impactos de {spell} entran', en: 'Which impacts of {spell} land' },
    selCount:       { es: '{n} de {max}', en: '{n} of {max}' },
    selTwice:       { es: 'Le da dos veces: {n}', en: 'Hits twice: {n}' },
    selLeft:        { es: 'izquierda', en: 'left' },
    selRight:       { es: 'derecha', en: 'right' },
    logSpellPartial:{ es: '{move}: {k} de {of} impactos, −{n}. Le quedan {left}', en: '{move}: {k} of {of} impacts, −{n}. {left} left' },
    logSpellTwice:  { es: '{move}: le da dos veces, −{n}. Le quedan {left}', en: '{move}: hits twice, −{n}. {left} left' },
    logSpellMiss:   { es: '{move}: no le da', en: '{move}: it misses' },
    fightClear:     { es: 'Sin enemigo', en: 'No enemy' },
    fightNoMatch:   { es: 'Nada con ese nombre', en: 'Nothing by that name' },
    /* The Hunter's Journal, which is the enemy picker */
    jrTitle:        { es: 'Diario del Cazador', en: 'Hunter\'s Journal' },   // INV_NAME_JOURNAL
    jrOpen:         { es: 'Seleccionar enemigo', en: 'Select enemy' },
    jrClose:        { es: 'Cerrar', en: 'Close' },
    jrSearch:       { es: 'Buscar en el Diario', en: 'Search the Journal' },
    jrAll:          { es: 'Todos', en: 'All' },
    jrEntry:        { es: 'Entrada', en: 'Entry' },
    jrHitsHead:     { es: 'Golpes', en: 'Hits' },
    jrOtherKind:    { es: 'Aquí no está: míralo en {kind}', en: 'Not here: look under {kind}' },
    jrBlank:        { es: 'Elige una entrada del Diario', en: 'Pick an entry from the Journal' },
    jrBack:         { es: 'Diario', en: 'Journal' },           // PANE_JOURNAL
    jrNum:          { es: 'Nº {n}', en: 'No. {n}' },
    jrBoss:         { es: 'Jefe', en: 'Boss' },
    jrEnemy:        { es: 'Enemigo', en: 'Enemy' },
    jrNoEntry:      { es: 'No tiene entrada propia en el Diario del Cazador.', en: 'It has no entry of its own in the Hunter\'s Journal.' },
    jrShared:       { es: 'Comparte entrada con {name}.', en: 'It shares its entry with {name}.' },
    jrHp:           { es: 'Vida', en: 'Health' },
    jrPhases:       { es: 'en {n} fases', en: 'across {n} phases' },
    jrNailHits:     { es: 'Golpes de aguijón', en: 'Nail hits' },
    jrNailNote:     { es: 'con tu aguijón de {n}', en: 'with your {n}-damage nail' },
    jrHitOf:        { es: 'si te pega de {n} máscaras', en: 'if it hits you for {n} masks' },
    jrHitOfOne:     { es: 'si te pega de 1 máscara', en: 'if it hits you for 1 mask' },
    knight:         { es: 'El Caballero', en: 'The Knight' },
    fightReset:     { es: 'Reiniciar', en: 'Reset' },
    fightResetHint: { es: 'Vuelve a empezar con la vida llena', en: 'Start again at full health' },
    yourMoves:      { es: 'Tus ataques', en: 'Your attacks' },
    foeMoves:       { es: 'Sus ataques', en: 'Its attacks' },
    fightLog:       { es: 'Registro', en: 'Log' },
    mvNail:         { es: 'Aguijón', en: 'Nail' },
    fightUndo:      { es: 'Deshacer', en: 'Undo' },
    fightUndoHint:  { es: 'Deshace tu última acción o su último golpe (Ctrl+Z)', en: 'Undo your last action or its last hit (Ctrl+Z)' },
    /* The scoreboard between the Knight and the enemy: hits left on each side. */
    vsLabel:        { es: 'Lo que queda', en: 'What is left' },
    vsToWin:        { es: 'golpes de aguijón para ganar', en: 'nail hits to win' },
    vsToWinOne:     { es: 'golpe de aguijón para ganar', en: 'nail hit to win' },
    vsToFall:       { es: 'golpes suyos para caer', en: 'of its hits to fall' },
    vsToFallOne:    { es: 'golpe suyo para caer', en: 'of its hits to fall' },
    vsFallHint:     { es: 'de su ataque más fuerte, que quita {n} máscaras', en: 'of its strongest attack, which takes {n} masks' },
    vsFallHintOne:  { es: 'de su ataque más fuerte, que quita 1 máscara', en: 'of its strongest attack, which takes 1 mask' },
    vsFallRadiant:  { es: 'en {diff}, un golpe te mata', en: 'on {diff}, one hit kills you' },
    /* The fight in figures, under its ending. */
    sumTime:        { es: 'Tiempo', en: 'Time' },
    sumHits:        { es: 'Golpes dados', en: 'Hits dealt' },
    sumTaken:       { es: 'Vida perdida', en: 'Health lost' },
    sumSoul:        { es: 'Alma gastada', en: 'Soul spent' },
    sumFocus:       { es: 'Curas', en: 'Heals' },
    contact:        { es: 'Contacto', en: 'Contact' },
    perHitNote:     { es: 'por golpe', en: 'per hit' },
    soulLower:      { es: 'alma', en: 'soul' },
    focusMove:      { es: 'Concentrarse', en: 'Focus' },
    fightInvuln:    { es: 'No se le puede dañar', en: 'Cannot be damaged' },
    maskUnit:       { es: 'máscaras', en: 'masks' },
    maskUnitOne:    { es: 'máscara', en: 'mask' },
    diffAt:         { es: 'Armonía', en: 'Attuned' },          // CHALLENGE_UI_LEVEL1
    diffAs:         { es: 'Ascendido', en: 'Ascended' },       // CHALLENGE_UI_LEVEL2
    diffRa:         { es: 'Radiante', en: 'Radiant' },         // CHALLENGE_UI_LEVEL3
    logHit:         { es: '{move}: −{n}. Le quedan {left}', en: '{move}: −{n}. {left} left' },
    logKill:        { es: '{foe} cae. {hits} golpes en total.', en: '{foe} falls. {hits} hits in total.' },
    logTake:        { es: '{move}: −{n}, te quedan {left}', en: '{move}: −{n}, you have {left} left' },
    logDown:        { es: 'Has caído. Le habías quitado {done} de {total}.', en: 'You are down. You had taken {done} of {total}.' },
    logRadiant:     { es: 'Radiante: {move} te mata de un golpe.', en: 'Radiant: {move} kills you in one hit.' },
    logFocus:       { es: 'Concentración: +{n}, tienes {left}', en: 'Focus: +{n}, you have {left}' },
    logStart:       { es: 'Contra {foe}: {hp} de vida.', en: 'Against {foe}: {hp} health.' },
    // Charms in the arena (design/04-charms-in-combat.md §3.3 and §3.4)
    moveDash:       { es: 'Avance rápido sombrío', en: 'Shadow Dash' },   // that's what CHARM_DESC_16 calls it
    moveDream:      { es: 'Aguijón Onírico', en: 'Dream Nail' },
    moveWeavers:    { es: 'Tejedoras', en: 'Weaverlings' },
    moveWait:       { es: 'Esperar {s} s', en: 'Wait {s} s' },
    waitFor:        { es: 'hasta lo próximo de {charm}', en: 'until the next {charm} tick' },
    moveNegate:     { es: '♪ Anulado', en: '♪ Negated' },
    noSoulNote:     { es: 'sin alma', en: 'no soul' },
    fightShell:     { es: 'coraza {n}/{max}', en: 'shell {n}/{max}' },
    fightMelody:    { es: 'Melodía {pct}', en: 'Melody {pct}' },
    fightClock:     { es: '{s} s', en: '{s} s' },
    fightFocusing:  { es: 'Concentrando… un golpe ahora te quita la cura', en: 'Focusing… a hit now costs you the heal' },
    fightFocusDone: { es: 'Listo', en: 'Done' },
    fightVoidCalm:  { es: 'Con el Corazón del Vacío no te ataca', en: 'With Void Heart it does not attack you' },
    fightNotes:     { es: 'Amuletos que aquí no se simulan', en: 'Charms not simulated here' },
    fightClockNote: { es: 'El tiempo cuenta lo que ocupan tus acciones, no la pelea: esquivar no está, y los hechizos van a 0 s porque la wiki no da su tiempo de lanzamiento.',
                      en: 'The clock counts what your actions take, not the fight: dodging is not in, and spells take 0 s because the wiki gives no cast time.' },
    logElegy:       { es: 'Elegía: −{n}. Le quedan {left}', en: 'Elegy: −{n}. {left} left' },
    logThorns:      { es: 'Espinas de agonía: −{n}. Le quedan {left} (pueden ser dos golpes)', en: 'Thorns of Agony: −{n}. {left} left (it can hit twice)' },
    logGrubsong:    { es: 'Canción de larvas: +{soul} de alma', en: 'Grubsong: +{soul} soul' },
    logNegated:     { es: 'Melodía: {move} anulado, −{n} evitado', en: 'Melody: {move} negated, −{n} avoided' },
    logShell:       { es: 'Coraza de baldur: absorbe {move}. Le quedan {left} golpes', en: 'Baldur Shell absorbs {move}. {left} hits left' },
    logFocusLost:   { es: 'Cura interrumpida: pierdes {n} y {soul} de alma', en: 'Focus interrupted: you lose {n} and {soul} soul' },
    logIframes:     { es: 'Invulnerable {s} s: te caben {hits} golpes', en: 'Invulnerable for {s} s: room for {hits} hits' },
    logFragile:     { es: 'Se rompe: {charms}', en: 'Broken: {charms}' },
    logSpore:       { es: 'Hongo con esporas: ~−{n}. Le quedan {left}', en: 'Spore Shroom: ~−{n}. {left} left' },
    logDash:        { es: 'Avance rápido sombrío: −{n}, sin alma. Le quedan {left}', en: 'Shadow Dash: −{n}, no soul. {left} left' },
    logDream:       { es: 'Aguijón Onírico: +{soul} de alma', en: 'Dream Nail: +{soul} soul' },
    logDreamNo:     { es: 'El Aguijón Onírico no le saca alma', en: 'The Dream Nail draws no soul from it' },
    logWeavers:     { es: 'Tejedoras: −{n}. Le quedan {left}', en: 'Weaverlings: −{n}. {left} left' },
    logWeaversSoul: { es: 'Tejedoras con Canción de larvas: +{soul} de alma', en: 'Weaverlings with Grubsong: +{soul} soul' },
    logWait:        { es: 'Esperas {s} s', en: 'You wait {s} s' },
    logKingsoul:    { es: 'Alma del Monarca: +{soul} de alma', en: 'Kingsoul: +{soul} soul' },
    logGrimm:       { es: 'Niño de Grimm: −{n} ({shots} disparos). Le quedan {left}', en: 'Grimmchild: −{n} ({shots} shots). {left} left' },
    logWomb:        { es: 'Útero brillante: −{n} y −{soul} de alma. Le quedan {left}', en: 'Glowing Womb: −{n} and −{soul} soul. {left} left' },
    logHiveblood:   { es: 'Sangrecolmena: +1, tienes {left}', en: 'Hiveblood: +1, you have {left}' },
    // Dreamshield (design/04 §3.5): the wiki's two lists of projectiles
    moveShield:     { es: 'Escudo Onírico', en: 'Dreamshield' },
    // Stagger, in hits (kb/01-mechanics.md §4; design/04 delivery 3)
    fightStaggerCount: { es: 'Aturdimiento {n}/{hits} · seguidos {combo}/{max}', en: 'Stagger {n}/{hits} · in a row {combo}/{max}' },
    fightStaggered: { es: 'Aturdido: tu próximo golpe lo levanta', en: 'Staggered: your next hit gets it back up' },
    fightBatsNow:   { es: 'Murciélagos: {s} s más · le puedes quitar {cap}', en: 'Bats: {s} s more · {cap} damage left to deal' },
    fightStaggeredToast: { es: 'Está aturdido: no ataca', en: 'It is staggered: it does not attack' },
    waitBats:       { es: 'hasta que se junten los murciélagos', en: 'until the bats gather again' },
    logStagger:     { es: '{name} se aturde ({n} golpes). Tu próximo golpe lo levanta', en: '{name} is staggered ({n} hits). Your next hit gets it back up' },
    logStaggerCombo:{ es: '{name} se aturde con {n} golpes seguidos. Tu próximo golpe lo levanta', en: '{name} is staggered by {n} hits in a row. Your next hit gets it back up' },
    logStaggerEnd:  { es: 'Se levanta', en: 'It gets back up' },
    logStaggerWait: { es: 'Mientras esperas, se levanta', en: 'While you wait, it gets back up' },
    logBats:        { es: '{name} se dispersa en murciélagos {s} s: golpearlo no lo levanta y como mucho le quitas {cap}', en: '{name} scatters into bats for {s} s: hitting does not end it and you can deal at most {cap}' },
    logBatsEnd:     { es: 'Los murciélagos se juntan: vuelve', en: 'The bats gather: it is back' },
    logBatsCap:     { es: 'Murciélagos: {move} solo le quita {n}', en: 'Bats: {move} only deals {n}' },
    logBatsNone:    { es: 'Murciélagos: {move} ya no le quita nada', en: 'Bats: {move} deals nothing more' },
    shieldNote:     { es: 'sin alma; se rompe al chocar y vuelve a los 2 s', en: 'no soul; it breaks on impact and returns after 2 s' },
    shieldBroken:   { es: 'Escudo roto: vuelve a los 2 s', en: 'Shield broken: it returns after 2 s' },
    moveBlock:      { es: 'Parado', en: 'Blocked' },
    projBlock:      { es: 'el Escudo lo para', en: 'the Dreamshield blocks it' },
    projPierce:     { es: 'atraviesa el Escudo', en: 'it pierces the Dreamshield' },
    fightShieldOn:  { es: 'escudo entero', en: 'shield up' },
    fightShieldOff: { es: 'escudo roto', en: 'shield broken' },
    logBlocked:     { es: 'El Escudo para {move}: −{n} evitado. Se rompe 2 s', en: 'The Dreamshield blocks {move}: −{n} avoided. It breaks for 2 s' },
    logShield:      { es: 'Escudo Onírico: −{n}, sin alma. Le quedan {left}. Se rompe 2 s', en: 'Dreamshield: −{n}, no soul. {left} left. It breaks for 2 s' },
    hitsToKill:     { es: '{n} golpes de aguijón', en: '{n} nail hits' },
    /* The arena's explanations (js/app-arena.js, "The arena's explanations"): the "?" of an
       attack and the legend on the enemy's side. Between asterisks, the term as it appears on
       screen, which goes in bone like the figures. Charm and impact names arrive through
       {charm} and {label} from js/data.js and the engine: they aren't written here. */
    selLands:       { es: 'entran', en: 'land' },
    selSideGroup:   { es: 'Dónde tienes al enemigo', en: 'Where the enemy is' },
    selLeftHint:    { es: 'El enemigo, a tu izquierda: {n}', en: 'The enemy on your left: {n}' },
    selRightHint:   { es: 'El enemigo, a tu derecha: {n}', en: 'The enemy on your right: {n}' },
    helpOf:         { es: 'Cómo funciona: {name}', en: 'How it works: {name}' },
    helpFoe:        { es: 'Cómo leer su lado', en: 'How to read its side' },
    // Figures with their unit, with a non-breaking space ("{w} s"): when they broke, the "s" dropped alone onto the next line.
    helpNotches:    { es: 'Cada muesca es un impacto: encendida entra, en anillo falla. Tócalas para decir cuáles entraron.',
                      en: 'Each notch is one impact: lit it lands, a ring it misses. Tap them to set which ones landed.' },
    helpBursts:     { es: '{n} ráfagas de {v} ({n} × {v} = {total}): contra un blanco grande y quieto entran todas; contra uno pequeño o que se aparta, menos.',
                      en: '{n} hits of {v} ({n} × {v} = {total}): against a big target that stays put they all land; against a small one, or one that moves away, fewer.' },
    helpFlukes:     { es: '{n} {label} de {v} ({n} × {v} = {total}): de cerca entran casi todos; de lejos se abren y fallan más.',
                      en: '{n} {label} of {v} ({n} × {v} = {total}): up close nearly all of them land; from afar they spread out and more of them miss.' },
    helpVolatile:   { es: 'Un solo trematodo que estalla: {a} del impacto y {b} de la nube si se queda dentro sus {s}\u00a0s. La nube no cuenta para aturdir.',
                      en: 'A single fluke that bursts: {a} from the impact and {b} from the cloud if it stays inside for its {s}\u00a0s. The cloud does not count towards stagger.' },
    helpTwice:      { es: 'Un proyectil de {v}. Este jefe se mueve con él, así que puede llevárselo dos veces: enciende *×2* y son {n}.',
                      en: 'One projectile of {v}. This boss moves along with it, so it can take it twice: light *×2* and it is {n}.' },
    helpImDive:     { es: '{label} {v}: solo si le caes encima.', en: '{label} {v}: only if you land on it.' },
    helpImBoth:     { es: '{label} {v}: a los dos lados.', en: '{label} {v}: to both sides.' },
    helpImSide:     { es: '{label}: {v} si lo tienes a tu izquierda, {alt} a tu derecha.',
                      en: '{label}: {v} if it is on your left, {alt} on your right.' },
    helpImPlain:    { es: '{label} {v}.', en: '{label} {v}.' },
    helpCyclone:    { es: 'La cifra es la de un giro, y cada toque es uno que le da. En el juego salen {a} ({a} × {v} = {ta}), y hasta {b} si machacas el ataque ({tb}).',
                      en: 'The number is one spin, and each tap is one that lands. In the game you get {a} ({a} × {v} = {ta}), and up to {b} if you mash attack ({tb}).' },
    helpFocus:      { es: 'Curar {n}\u00a0{unit} lleva {t}\u00a0s ({a} de arranque + {b}). Hasta entonces, un golpe suyo te quita la cura y los {soul} de alma: pulsa «{done}» si acabó antes.',
                      en: 'Healing {n}\u00a0{unit} takes {t}\u00a0s ({a} to start + {b}). Until then, a hit from it takes away the heal and the {soul} soul: press “{done}” if it finished first.' },
    helpFocusBaldur:{ es: 'Con la {charm}, ese golpe no te daña, pero la cura se pierde igual.', en: 'With {charm}, that hit does no damage, but the heal is lost all the same.' },
    helpDream:      { es: 'No hace daño: le saca {soul} de alma, y cargarlo lleva {s}\u00a0s. Es el alma que te queda donde el aguijón no da.',
                      en: 'It deals no damage: it draws {soul} soul from it, and charging it takes {s}\u00a0s. It is the soul left to you where the nail gives none.' },
    helpFoeRadiant: { es: '*☠*: en {diff} cualquier golpe te mata. Pulsa el ataque que te alcance.', en: '*☠*: on {diff} any hit kills you. Press the attack that hits you.' },
    helpStagger:    { es: '*Aturdimiento*: cuenta golpes, no daño, y cada impacto de un hechizo es uno. Con {hits} queda aturdido, o con {max} seguidos si entre uno y otro pasan menos de {w}\u00a0s. Aturdido no ataca, y tu próximo golpe lo levanta.',
                      en: '*Stagger*: it counts hits, not damage, and each spell impact is one. {hits} hits stagger it, or {max} in a row less than {w}\u00a0s apart. Staggered, it does not attack, and your next hit gets it back up.' },
    helpStaggerBats:{ es: '*Aturdimiento*: cuenta golpes, no daño, y cada impacto de un hechizo es uno. Con {hits}, o {max} seguidos a menos de {w}\u00a0s, se dispersa en murciélagos {s}\u00a0s: golpearlo no lo levanta y como mucho le quitas {cap}.',
                      en: '*Stagger*: it counts hits, not damage, and each spell impact is one. After {hits}, or {max} in a row less than {w}\u00a0s apart, it scatters into bats for {s}\u00a0s: hitting does not bring it back and you can deal at most {cap}.' },
    helpStaggerHeavy:{ es: '{charm} ya resta uno a cada cifra.', en: '{charm} already takes one off each number.' },
    helpMelody:     { es: '*{neg}*: tócalo si la {charm} paró ese golpe. Aquí no hay dados: el porcentaje es su probabilidad de ahora, que sube con cada golpe que te llevas ({steps}) y vuelve a 0 al anular.',
                      en: '*{neg}*: press it if {charm} stopped that hit. There are no dice here: the percentage is its chance right now, which rises with every hit you take ({steps}) and goes back to 0 when it negates.' },
    helpBlock:      { es: '*{blocked}*: tócalo si el {charm} paró el proyectil. No te toca ni te corta la cura, y el escudo se rompe {s}\u00a0s.',
                      en: '*{blocked}*: press it if the {charm} stopped the projectile. It does not touch you or cut your heal, and the shield breaks for {s}\u00a0s.' },
    helpTarget:     { es: 'Tus golpes van a la tarjeta marcada a la izquierda; toca otra para cambiar.', en: 'Your hits go to the card marked on its left; tap another to switch.' },
    fightFocusDoneHint: { es: 'La cura acabó antes de su siguiente golpe', en: 'The heal finished before its next hit' },
    negateHint:     { es: 'Si la {charm} paró este golpe', en: 'If {charm} stopped this hit' },
    /* The end of a fight: a title and a line below it. «Victoria» and not «Derrotado», which
       in Spanish would have to agree with each enemy, and "Victory" because "Defeated" on its
       own reads in English as if you were the one defeated. */
    fightWon:       { es: 'Victoria', en: 'Victory' },
    fightWonNote:   { es: '{foe} cae tras {n} golpes', en: '{foe} falls after {n} hits' },
    fightWonNoteOne:{ es: '{foe} cae de un golpe', en: '{foe} falls in one hit' },
    fightDead:      { es: 'Has caído', en: 'You fell' },
    fightNoMoves:   { es: 'No ataca', en: 'Does not attack' },
    fightDeadNote:  { es: 'Le habías quitado {done} de {total}', en: 'You had dealt {done} of {total}' },
    noSoulFor:      { es: 'No te llega el alma', en: 'Not enough soul' },
    fullHealth:     { es: 'Ya estás al máximo', en: 'Already at full health' },
    cannotFocus:    { es: 'No puedes curarte', en: 'You cannot heal' },

    /* Hall of Gods. "Hall of Gods" (GG_SUMMARY_TITLE) and "Void Idol" (NAME_VOID_IDOL_1) are
       the game's text, and so are Attuned, Ascended and Radiant (diffAt/diffAs/diffRa:
       CHALLENGE_UI_LEVEL_1..3) and "Dream Nail" (INV_NAME_DREAMNAIL_A).
       The rest is the site's text. */
    fightTabHall:   { es: 'Salón de los Dioses', en: 'Hall of Gods' },   // GG_SUMMARY_TITLE
    fightTabHallShort: { es: 'Salón', en: 'Hall' },
    hallIdol:       { es: 'Ídolo del Vacío', en: 'Void Idol' },   // NAME_VOID_IDOL_1
    hallIdolOff:    { es: 'Aparece al vencer a los {n} en alguna dificultad.', en: 'It appears once all {n} are beaten on some difficulty.' },
    hallIdolOn:     { es: 'Los {n}, vencidos en {diff} o más.', en: 'All {n} beaten on {diff} or higher.' },
    hallCountTitle: { es: 'Símbolos ganados por dificultad', en: 'Symbols won per difficulty' },
    hallRules:      { es: 'Entrar cura del todo y caer te devuelve a la estatua. Ascendido dobla el daño y en Radiante un golpe te mata. Los símbolos son los de tu partida: se marcan en la placa de cada estatua.',
                      en: 'Entering heals you fully and falling returns you to the statue. Ascended doubles the damage and on Radiant one hit kills you. The symbols are those of your own game: mark them on each statue\'s plaque.' },
    hallFilterBtn:  { es: 'Ver cuáles faltan en {diff}', en: 'See which are missing on {diff}' },
    hallFilterOn:   { es: 'Se atenúan las {won} vencidas en {diff}; faltan {left}.', en: 'The {won} beaten on {diff} are dimmed; {left} to go.' },
    hallFilterOnOne:{ es: 'Se atenúa la única vencida en {diff}; faltan {left}.', en: 'The one beaten on {diff} is dimmed; {left} to go.' },
    hallFilterNone: { es: 'Ninguna vencida en {diff} todavía: faltan las {left}.', en: 'None beaten on {diff} yet: all {left} to go.' },
    hallNoMarks:    { es: 'sin símbolos', en: 'no symbols' },
    hallViaLever:   { es: 'Pedestal con palanca: dos versiones', en: 'Pedestal with a lever: two versions' },
    hallViaDream:   { es: 'Pedestal con atrapasueños: su versión onírica', en: 'Pedestal with a dreamcatcher: its dream version' },
    hallLever:      { es: 'Palanca: {name}', en: 'Lever: {name}' },
    hallDream:      { es: 'Aguijón Onírico: {name}', en: 'Dream Nail: {name}' },
    hallMarkSet:    { es: 'Marcar {diff} como vencido en tu partida', en: 'Mark {diff} as beaten in your game' },
    hallMarkUnset:  { es: 'Quitar el símbolo de {diff}', en: 'Remove the {diff} symbol' },
    hallMarkHint:   { es: 'Toca una dificultad para poner su símbolo en tu partida.', en: 'Tap a difficulty to put its symbol in your game.' },
    /* Mark in bulk, on the Idol's panel: one symbol on all 44 at once. */
    hallBulk:       { es: 'Marcar en bloque', en: 'Mark in bulk' },
    hallBulkHint:   { es: 'Marcar o quitar un símbolo en las {n} estatuas a la vez', en: 'Mark or remove a symbol on all {n} statues at once' },
    hallBulkSet:    { es: 'Marcar todas', en: 'Mark all' },
    hallBulkUnset:  { es: 'Quitar todas', en: 'Remove all' },
    hallBulkSetDiff:   { es: 'Marcar las {n} en {diff}', en: 'Mark all {n} on {diff}' },
    hallBulkUnsetDiff: { es: 'Quitar {diff} de las {n}', en: 'Remove {diff} from all {n}' },
    hallBulkRule:   { es: 'marcar Radiante marca también Ascendido, y quitar Ascendido quita Radiante',
                      en: 'marking Radiant also marks Ascended, and removing Ascended removes Radiant' },
    hallBulkDoneSet:     { es: '{diff}: {n} marcadas.', en: '{diff}: {n} marked.' },
    hallBulkDoneSetOne:  { es: '{diff}: 1 marcada.', en: '{diff}: 1 marked.' },
    hallBulkDoneUnset:   { es: '{diff}: {n} quitadas.', en: '{diff}: {n} removed.' },
    hallBulkDoneUnsetOne:{ es: '{diff}: 1 quitada.', en: '{diff}: 1 removed.' },
    hallUndo:       { es: 'Deshacer', en: 'Undo' },
    hallColGame:    { es: 'En tu partida', en: 'In your game' },
    hallColHits:    { es: 'Tus golpes', en: 'Your hits' },
    hallColSurvive: { es: 'Aguantas', en: 'You survive' },
    hallFightLbl:   { es: 'Luchar en', en: 'Fight on' },
    hallNotePhases: { es: 'Vida en {n} fases.', en: 'Health across {n} phases.' },
    hallNoteHits:   { es: 'Tus golpes: de aguijón, con el tuyo de {n}.', en: 'Your hits: nail hits, with your {n}-damage nail.' },
    hallNoteSurvive:{ es: 'Aguantas: golpes de su ataque más fuerte con la vida llena, que quita {at} máscaras ({asra} en Ascendido); en Radiante, uno te mata.',
                      en: 'You survive: hits from its strongest attack at full health, which takes {at} masks ({asra} on Ascended); on Radiant, one kills you.' },
    hallNoteSurviveOne:{ es: 'Aguantas: golpes de su ataque más fuerte con la vida llena, que quita {at} máscara ({asra} en Ascendido); en Radiante, uno te mata.',
                      en: 'You survive: hits from its strongest attack at full health, which takes {at} mask ({asra} on Ascended); on Radiant, one kills you.' },
    hallArena:      { es: 'Qué cambia:', en: 'What changes:' },
    hallArenaSame:  { es: 'Como en la partida, en las tres dificultades.', en: 'As in the base game, on all three difficulties.' },
    hallArenaPantheon: { es: 'Como en el Panteón, en las tres dificultades.', en: 'As in the Pantheon, on all three difficulties.' },
    hallBack:       { es: 'Volver al salón', en: 'Back to the hall' },
    /* The entrance tablet. Its title is fightTabHall: "Hall of Gods" appears in the game
       precisely there (GG_SUMMARY_TITLE). */
    hallTablet:     { es: 'Leer la tablilla', en: 'Read the tablet' },
    hallTabletHint: { es: 'La lista de la entrada del Salón, con el símbolo más alto de cada jefe', en: 'The list at the entrance to the Hall, with each boss\'s highest symbol' },
    hallStatues:    { es: 'Estatuas', en: 'Statues' },
    hallDied:       { es: 'Le habías quitado {done} de {total}, y vuelves a la estatua', en: 'You had dealt {done} of {total}, and you return to the statue' },

    /* Pantheons. The game's terms are copied, not translated: in Spanish «Panteones»,
       «Vínculos» and each one's name, «Capullos de Saviavida» and «Buscador de Dioses» come
       from the Spanish wiki; «Aguas termales» and «germen de vida», from the English wiki's
       Localisation block; «Banco», from the title of its Spanish page. */
    // The standalone fight, on Normal: the Combat screen's arena (not a game term).
    fightTabCombat: { es: 'Arenal', en: 'Arena' },
    fightTabPantheon:{ es: 'Panteones', en: 'Pantheons' },
    lifebloodLower: { es: 'de saviavida', en: 'Lifeblood' },
    pantheonPick:   { es: 'Panteón', en: 'Pantheon' },
    runRooms:       { es: '{n} salas', en: '{n} rooms' },
    runBosses:      { es: '{n} jefes', en: '{n} bosses' },
    bindingsLabel:  { es: 'Vínculos', en: 'Bindings' },
    bind_nail:      { es: 'Aguijón', en: 'Nail Binding' },
    bind_shell:     { es: 'Coraza', en: 'Shell Binding' },
    bind_charms:    { es: 'Amuletos', en: 'Charms Binding' },
    bind_soul:      { es: 'Alma', en: 'Soul Binding' },
    bindNote_nail:  { es: 'daño ×0,8 y como mucho 13: 4/7/10/13/13', en: 'damage ×0.8, at most 13: 4/7/10/13/13' },
    bindNote_shell: { es: 'como mucho 4 máscaras', en: 'at most 4 masks' },
    bindNote_charms:{ es: 'sin amuletos', en: 'no charms' },
    bindNote_soul:  { es: '33 de alma, sin vasijas extra', en: '33 soul, no extra vessels' },
    cocoonLabel:    { es: 'Capullos de Saviavida en los bancos', en: 'Lifeblood Cocoons at the benches' },
    doorAllTip:     { es: 'Los cuatro a la vez (en el juego, sus marcas en oro)', en: 'All four at once (in the game, its marks turn gold)' },
    doorShut:       { es: 'Puerta cerrada: llevas {n} de {max} vínculos y te faltan {left} para abrirla.', en: 'Door locked: you have {n} of {max} bindings and need {left} more to open it.' },
    doorShutOne:    { es: 'Puerta cerrada: llevas {n} de {max} vínculos y te falta 1 para abrirla.', en: 'Door locked: you have {n} of {max} bindings and need 1 more to open it.' },
    doorOpenLine:   { es: 'Puerta abierta: llevas {n} de {max} vínculos.', en: 'Door open: you have {n} of {max} bindings.' },
    doorSeeds:      { es: 'El capullo de cada banco suelta {n} gérmenes: {n} máscaras de saviavida.', en: 'The cocoon at each bench releases {n} Lifeseeds: {n} Lifeblood masks.' },
    doorHelp:       { es: 'Cada vínculo con que terminas un panteón enciende una muesca; con 8, 12 y 16, el capullo de cada banco de los panteones da 3, 4 y 5 máscaras de saviavida.',
                      en: 'Each binding you complete a pantheon with lights a notch; with 8, 12 and 16, the cocoon at every pantheon bench gives 3, 4 and 5 Lifeblood masks.' },
    /* The tab's first part, your game: one row per pantheon. */
    ptHint:         { es: 'toca un vínculo o ×4 para marcarlo', en: 'tap a binding or ×4 to mark it' },
    ptHeld:         { es: 'lo que guarda tu partida', en: 'what your save keeps' },
    ptCocoon:       { es: 'Capullo', en: 'Cocoon' },
    ptOpen:         { es: 'Abierto', en: 'Open' },
    ptLocked:       { es: 'Cerrado', en: 'Locked' },
    ptNeeds:        { es: 'falta: {list}', en: 'needs: {list}' },
    ptNotBeaten:    { es: 'Sin vencer en el reino: {list}', en: 'Not beaten in the kingdom: {list}' },
    ptSimulate:     { es: 'Simular este panteón', en: 'Simulate this pantheon' },
    runRoom:        { es: 'Sala {n} de {total}', en: 'Room {n} of {total}' },
    runTimeline:    { es: 'Salas del panteón', en: 'Pantheon rooms' },
    runStartAtTip:  { es: 'Entrar en {room}', en: 'Enter at {room}' },
    runExit:        { es: 'Volver a tu partida', en: 'Back to your game' },
    runWonRoom:     { es: 'Sala superada', en: 'Room cleared' },
    runNext:        { es: 'Siguiente sala', en: 'Next room' },
    runWon:         { es: 'Completado', en: 'Completed' },
    runAgain:       { es: 'Otra vez', en: 'Again' },
    runJumpTo:      { es: 'Ir a {room}', en: 'Go to {room}' },
    restTitle:      { es: 'Aguas termales y banco', en: 'Hot Spring and Bench' },
    restGo:         { es: 'Continuar', en: 'Continue' },
    /* A save is the game's: nothing is changed by hand (App.saveLock, js/app.js) */
    aboutFold:      { es: 'Sobre esta web', en: 'About this site' },
    saveLock:       { es: 'La partida {n} es tu juego: aquí se ve, no se cambia. Para probar cosas, el Modo libre, en Partidas',
                      en: 'Save {n} is your game: it is seen here, not changed. To try things, Free mode, in Saves' },
    saveLockShort:  { es: 'bloqueados: es tu partida real', en: 'locked: it is your real game' },
    saveLockHover:  { es: 'pasa el ratón por uno para ver qué cambiaría', en: 'hover one to see what it would change' },
    saveLockUrl:    { es: 'El enlace traía otra build; se queda la de tu partida', en: 'The link had another build; your game\'s stays' },
    hallMarkHeld:   { es: 'Los símbolos son los de tu partida: se ganan en el juego.', en: 'The symbols are your game\'s: they are won in the game.' },
    godseeker:      { es: 'Buscador de Dioses', en: 'Godseeker' },   // GODSEEKER_MAIN

    /* Hunter's Journal: your game. What the game says comes from its texts (the dump of its
       TextAssets; the key goes alongside) and isn't translated: the game's Spanish carries its
       typos («estas empezando») and they stay. The title is jrTitle (INV_NAME_JOURNAL), the
       back button jrBack (PANE_JOURNAL). */
    hjSeen:         { es: 'Encontrado', en: 'Encountered' },                                  // ENCOUNTERED
    hjDone:         { es: 'Completado', en: 'Completed' },                                    // COMPLETED
    hjKill1:        { es: 'Derrota', en: 'Defeat' },                                          // KILL_COUNT_1
    hjKill2:        { es: 'más para descifrar las notas del Cazador.', en: 'more to decipher the Hunter\'s notes.' },   // KILL_COUNT_2
    hjNewEntry:     { es: 'Nueva entrada en el diario', en: 'New Journal Entry' },            // NOTIFICATION_HALF
    hjUpdated:      { es: 'Diario actualizado', en: 'Journal Updated' },                      // NOTIFICATION_FULL
    hjMarkKept:     { es: 'La marca se guardará en el Diario del Cazador.', en: 'The mark will be kept in the Hunter\'s Journal.' },   // GET_HUNTERMARK_2
    hjReward:       { es: '¿Listo para recibir la recompensa?', en: 'Ready to receive reward?' },   // HUNTER_REWARD
    hjSuper:        { es: 'El', en: 'The' },                                                  // HUNTER_SUPER
    hjMain:         { es: 'Cazador', en: 'Hunter' },                                          // HUNTER_MAIN
    hjKeen:         { es: 'Cazador entusiasta', en: 'Keen Hunter' },                          // HUNTER_1_TITLE
    hjKeenText:     { es: 'Registra todas las criaturas de Hallownest en el Diario del Cazador', en: 'Record all of Hallownest\'s creatures in the Hunter\'s Journal' },   // HUNTER_1_TEXT
    hjTrue:         { es: 'Cazador auténtico', en: 'True Hunter' },                           // HUNTER_2_TITLE
    hjTrueText:     { es: 'Recibe la Marca de cazador', en: 'Receive the Hunter\'s Mark' },   // HUNTER_2_TEXT
    /* What the Hunter tells you according to your progress (HK.hunter.hunterLine; thresholds from
       the wiki's "The Hunter" page). */
    hjSaysConvo1:   { es: '¡Pequeño enclenque! Puede que hayas derrotado a algunas criaturas, pero solo estas empezando.\n\n¡No te retrases, desciende al centro de este mundo y caza toda vida que veas!',
                      en: 'Little squib! You may have overcome a few creatures, but you are only just beginning.\n\nDon\'t delay, descend into the belly of this world and hunt down the life you find!' },   // HUNTER_CONVO_1
    hjSaysConvo2:   { es: 'Ahhh... Sabía que la había visto. Esa habilidad como cazador. Las criaturas de Hallownest caen a tu paso.\n\nNo pares ahora, pequeño enclenque, hay muchas más que encontrar, acechar y matar.',
                      en: 'Ahhh... I knew I\'d seen it right. That hunter\'s quality. Hallownest\'s creatures fall in your path.\n\nDon\'t stop now little squib, many more there are to find, and stalk, and kill.' },   // HUNTER_CONVO_2
    hjSaysConvo3:   { es: '¡Ajá! Tu diario se va agrandando y llenando. Solo quedan unas pocas bestias raras que acechar.\n\nBusca en cada esquina del reino. Completa el diario. Consigue tu merecida recompensa...',
                      en: 'Ah ha! Your journal grows fat and full. Only those last few, rare beasts remain left to stalk.\n\nSearch the kingdom\'s corners. Complete the journal. Earn your well deserved reward...' },   // HUNTER_CONVO_3
    hjSaysEntriesDone: { es: 'Así que te has enfrentado a todas las bestias de estas tierras. ¡Impresionante! Pero te queda una tarea, pequeño enclenque.\n\n¡Sigue cazando criaturas hasta que descifres mis notas! Solo entonces te reconoceré como compañero cazador y recibirás tu recompensa.',
                      en: 'So, you\'ve encountered all of the beasts in this land. Impressive! But one task remains, little squib.\n\nKeep hunting down creatures until you have deciphered all of my notes! Only then will I recognise you as my fellow Hunter and you shall receive your reward.' },   // HUNTER_ENTRIES_COMPLETED
    hjSaysComplete: { es: 'Tu diario... ¡déjame verlo!\n\nSí... ¡Sí! ¡El Diario del Cazador está completo!\n\nHas demostrado ser un verdadero cazador, un maestro de la muerte, y con gran placer te entrego la recompensa que mereces...',
                      en: 'Your journal... let me see it!\n\nYes... Yes! The Hunter\'s journal is complete!\n\nYou have proven yourself a true hunter, a master of killing, and so with great pleasure I will give you the reward you deserve...' },   // HUNTER_COMPLETE
    hjSaysGotMark:  { es: 'Posees mi marca y se te reconocerá como a uno de los míos. Compañero cazador, ya no tengo nada más que ofrecerte.',
                      en: 'You have my mark, and you shall be recognised as one of my rare caste. Fellow Hunter, I have nothing else to give you.' },   // GOT_MARK
    /* What the site writes */
    hjNav:          { es: '{title}: {done} de {total} completadas', en: '{title}: {done} of {total} completed' },
    hjUnseen:       { es: 'Sin encontrar', en: 'Not encountered' },
    hjStateLbl:     { es: 'En tu partida', en: 'In your game' },
    hjStepDown:     { es: 'Una muerte más', en: 'One more defeat' },
    hjStepUp:       { es: 'Una muerte menos', en: 'One defeat fewer' },
    hjLeftLbl:      { es: 'Muertes que te faltan', en: 'Defeats left' },
    hjLeftShort:    { es: 'Faltan {n}', en: '{n} left' },
    hjNotYet:       { es: 'Aún no la has encontrado.', en: 'You have not encountered it yet.' },
    hjStart:        { es: 'Viene completa con el Diario.', en: 'It comes complete with the Journal.' },
    hjInspect:      { es: 'Se consigue inspeccionándolo:', en: 'You get it by inspecting it:' },
    hjInspectOr:    { es: 'O inspeccionando su cadáver:', en: 'Or by inspecting its corpse:' },
    hjAuto:         { es: 'Se abre sola al recoger el Fragmento blanco, sin matar a ninguno.', en: 'It opens by itself when you pick up the White Fragment, without defeating any.' },
    hjMarkLocked:   { es: 'Te faltan {n} de las {total} para la Marca de cazador.', en: '{n} of the {total} still to go for the Hunter\'s Mark.' },
    hjMarkLockedOne:{ es: 'Te falta 1 de las {total} para la Marca de cazador.', en: '1 of the {total} still to go for the Hunter\'s Mark.' },
    hjMarkDropped:  { es: 'Ya no tienes las {total}: la Marca de cazador se va.', en: 'You no longer have all {total}: the Hunter\'s Mark goes.' },
    hjIdolFrom:     { es: 'Llega al vencer a los 44 del Salón de los Dioses, y sale de tus símbolos de allí.', en: 'It comes from beating all 44 in the Hall of Gods, and follows your symbols there.' },
    hjIdolTier:     { es: 'Tu Ídolo del Vacío: {diff}', en: 'Your Void Idol: {diff}' },
    hjCountsTitle:  { es: 'Recuentos del Diario', en: 'Journal counts' },
    hjShowLbl:      { es: 'Mostrar', en: 'Show' },
    hjShowAll:      { es: 'Todo', en: 'All' },
    hjTotalNote:    { es: 'El total empieza en {req} y sube hasta {max} con las opcionales que encuentras.', en: 'The total starts at {req} and grows to {max} with the optional entries you encounter.' },
    hjFolio:        { es: 'Nº {n}', en: 'No. {n}' },
    hjShowTip:      { es: 'Desde «Todo», deja solo esas; con otra elegida, se suma o se quita', en: 'From "All", shows only those; with another picked, adds or removes it' },
    hjRules:        { es: 'Es tu partida real: se marca a mano y el simulador no la toca. Como en el juego, el total empieza en las 146 que pide la Marca de cazador y sube con cada opcional que encuentras.',
                      en: 'This is your real game: you mark it by hand and the simulator never touches it. As in the game, the total starts at the 146 the Hunter\'s Mark asks for and grows with every optional entry you encounter.' },
    /* Mark in bulk: over whatever is in the list (with no filter, all 168) */
    hjBulk:         { es: 'Marcar en bloque', en: 'Mark in bulk' },
    hjBulkHint:     { es: 'Encontrar, completar o desmarcar a la vez las que elijas, o todas las de la lista', en: 'Encounter, complete or unmark at once the ones you pick, or every entry in the list' },
    hjBulkScope:    { es: 'En las {n} de la lista', en: 'On the {n} in the list' },
    hjBulkScopeOne: { es: 'En la única de la lista', en: 'On the only one in the list' },
    hjBulkSeen:     { es: 'Encontrar', en: 'Encounter' },
    hjBulkDone:     { es: 'Completar', en: 'Complete' },
    hjBulkNone:     { es: 'Desmarcar', en: 'Unmark' },
    hjBulkCount:    { es: '{n} cambiarían', en: '{n} would change' },
    hjBulkScopePicked: { es: 'En las {n} seleccionadas', en: 'On the {n} selected' },
    hjBulkScopePickedOne: { es: 'En la seleccionada', en: 'On the selected one' },
    hjPick:         { es: 'Seleccionar {name}', en: 'Select {name}' },
    hjPicked:       { es: 'seleccionada', en: 'selected' },
    hjPickAll:      { es: 'Todas', en: 'All' },
    hjPickNone:     { es: 'Ninguna', en: 'None' },
    hjBulkPickShort: { es: 'Marca casillas para elegir solo algunas.', en: 'Tick boxes to pick just some.' },
    hjBulkPickHint: { es: 'Marca casillas para elegir varias (Mayús: un tramo; desde el teclado, Espacio). Sin ninguna, va sobre la lista: busca o usa las pestañas para acotarla. La Marca de cazador solo entra al completar, si ya están las 146.',
                      en: 'Tick boxes to pick several (Shift: a run; from the keyboard, Space). With none ticked it works on the list: search or use the tabs to narrow it. The Hunter\'s Mark only comes in when completing, once all 146 are there.' },
    hjBulkDidSeen:  { es: '{n} entradas encontradas.', en: '{n} entries encountered.' },
    hjBulkDidSeenOne: { es: 'Una entrada encontrada.', en: 'One entry encountered.' },
    hjBulkDidDone:  { es: '{n} entradas completadas.', en: '{n} entries completed.' },
    hjBulkDidDoneOne: { es: 'Una entrada completada.', en: 'One entry completed.' },
    hjBulkDidNone:  { es: '{n} entradas desmarcadas.', en: '{n} entries unmarked.' },
    hjBulkDidNoneOne: { es: 'Una entrada desmarcada.', en: 'One entry unmarked.' },
  };

  let lang = 'en';   // English by default

  const pick = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? (v[lang] !== undefined ? v[lang] : v.es) : v);

  function t(key, vars) {
    const entry = UI[key];
    let s = entry ? pick(entry) : key;
    if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }

  const locale = () => (lang === 'en' ? 'en-GB' : 'es-ES');
  const nf = (max, min = 0) => new Intl.NumberFormat(locale(), { minimumFractionDigits: min, maximumFractionDigits: max });

  /* The languages the site speaks, in the selector's order (English first: it's the default).
     `tag` is the HTML language, `code` what a phone's header shows and `name` the language's own
     name, as the game writes it in its menu (its LANG_CURRENT): never translated. The selector
     (js/app.js, renderMasthead) lists them; a new language starts with a row here. */
  const LANGS = [
    { id: 'en', tag: 'en', code: 'EN', name: 'English' },   // EN: LANG_CURRENT
    { id: 'es', tag: 'es', code: 'ES', name: 'Español' },   // ES: LANG_CURRENT
  ];
  const speaks = (id) => LANGS.some((l) => l.id === id);

  function setLang(next) {
    lang = speaks(next) ? next : 'en';
    HK.i18n.lang = lang;
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
    return lang;
  }

  HK.i18n = { UI, LANGS, speaks, lang, t, pick, nf, setLang, get current() { return lang; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = HK.i18n;
})();
