// 📷 Fotó mód — minden szöveg három nyelven (2026-12-25). A kulcsok nyelvenként azonosak (core/foto-oldal.test.js őrzi).
// `szerk`: ami a közös szerkesztőlapon a videós szöveg HELYÉRE lép, amíg a fotó mód él (cím, gomb, adatvédelem).
import { TARGY_NEVEK } from './foto-targy.js';
const en = {
  szerk: {
    fotohoz: 'Back to the photo',
    title: 'Video & Photo Editor in Your Browser: Captions, Backgrounds',
    h1: 'Edit your video or photo right in your browser',
    lead: 'Pick a video or a photo, then choose what you want with the icons. Everything happens on this page, and your file never leaves your device.',
    meta: 'Edit a video or photo in your browser: cut silences, add AI captions, remove a photo background or an object. Your file never leaves your device.',
    valassz: 'Choose a video or photo', huzd: 'or drag a video or photo here', sor2: '🖼 Photos: take out the background, remove an object',
    priv: 'Your video, photo and music are processed on your own device and are never uploaded. The first time you use captions or the photo tools, your browser downloads AI models from Hugging Face and the processing code from jsDelivr; like any website you visit, these services can see your IP address.'
  },
  igeret: { badge: 'Your video or photo never leaves your device', promise: 'Your video or photo never leaves your device.', promiseTail: 'Everything happens on this page. The only things that download are AI models (from Hugging Face) and their processing code (from jsDelivr), and only the first time you use captions or the photo tools.' },
  ablak: 'Photo editor', kep: 'Your photo', ujFajl: 'New file', letolt: 'Download', megoszt: 'Share', videohoz: 'Back to the video',
  teljesKi: 'Back to the page', teljesBe: 'Full view', vissza: 'Undo', elore: 'Redo', elotte: 'Hold to see the original',
  gyenge: { kerdes: 'This step needs a lot of memory (about 2 GB). On a phone with less memory the page may reload, and your edits would be lost. To handle the whole subject you don’t need this step.', igen: 'Continue anyway', nem: 'Cancel' },
  kerdes: 'Start with a new file? Your edits to this photo will be lost.', igen: 'Yes, new file', nem: 'No, keep editing',
  mitKersz: 'Choose what you want with the icons.', inApp: "If it doesn't download: ⋯ → Open in Chrome.",
  ai: 'You changed this photo with an AI tool. If it shows a real person or event, say so in your post.',
  eszk: {
    reszek: { nev: 'Parts of the photo', rovid: 'Parts' }, hatter: { nev: 'Swap the background', rovid: 'Swap background' }, feny: { nev: 'Light & color', rovid: 'Light' }
  },
  ki: 'Off', be: 'On', db: '{n} parts', nulla: 'None yet',
  gyors: { hatterKi: 'Remove background', hatterVissza: 'Background back', eltuntet: 'Erase it', visszahoz: 'Bring back', athuz: 'Move it', szebb: '✨ Better fill', szebbMeret: 'For grass, wood or busy backgrounds. The first time, about {mb} MB downloads; it can take up to a minute.' },
  reszek: {
    tipp: "Tap whatever you want to change in the photo.", tema: "Select the main subject", finom: "More options", lepes1: "1. Tap a thing", lepes2: "2. What should happen to it?",
    keres: "Find everything in the photo", szed: "Split it up: {x}", meretSzed: "The first time, about {mb} MB downloads.", meret: 'The first time, about {mb} MB downloads. Your photo goes nowhere.',
    modCim: 'What a tap does', mod: { uj: 'Select', add: 'Add', ki: 'Take away' },
    modTipp: { uj: 'Tap a thing to select it. Tap it again if you only need a smaller piece.', add: 'Tap or paint over what is missing from the selected part.', ki: 'Tap or paint over what does not belong to the selected part.', mozgat: "Drag it to its new place. The empty spot gets filled in." },
    helyere: "Put it back in its place", mozgatNyil: "Move the part: drag it, or use the arrow keys", ember: "Select the person", emberMeret: "The first time, about {mb} MB downloads.", emberNev: "Person",
    ecset: 'Brush size', lista: 'Parts', fo: "Main subject", resz: 'Part {n}', hatter: 'Background',
    rejtve: 'erased', torol: 'Take it off the list',
    arnyek: "Did a shadow stay behind? Bring the part back, choose Add, paint over the shadow too, then erase it again.", vizjel: "Don't remove watermarks or credits from other people's photos."
  },
  hatter: {
    tipp: 'Takes out or changes everything behind the parts you keep.', opc: { ki: 'Original', atlatszo: 'None', szin: 'Color', elmosas: 'Blur', kep: 'My photo' },
    marad: 'What stays in the photo', szin: 'Background color', ero: 'Blur strength', valassz: 'Choose a background photo', nincs: 'Nothing is marked to stay, so the background was left as it is.'
  },
  feny: { tipp: 'Applies to: {x}', egesz: 'the whole photo', egeszGomb: 'Whole photo', fenyero: 'Brightness', kontraszt: 'Contrast', szinek: 'Colors', alap: '↺ Reset' },
  allapot: {
    kesz: 'Done', letoltes: 'Downloading the AI model…', elokeszit: 'Getting the photo ready… (only once)', keres: 'Looking for the parts…', pont: 'Selecting…', kitolt: 'Filling in the empty spot…',
    ember: "Selecting the person…", nincsEmber: "No person was found in this photo. Tap whatever you want to select.",
    ment: 'Preparing the file…', kicsinyit: 'Large photo: it was scaled down to {n} pixels.', nincsResz: 'No separate part was found. Tap what you want to keep.', semmi: 'Nothing was found here. Try tapping a little further in.',
    tema: "Finding the main subject…", temaKesz: "Your main subject is selected. Drag it, or pick a button.", nincsTema: "Tap whatever you want to change in the photo.", reszekKesz: "Done. Tap a part in the photo or in the list.", megosztUjra: "Your photo is ready. Tap Share again.", szebb: "Making the filled spot look better…",
    elobb: 'Select a part first.'
  },
  hiba: { kep: "This photo can't be opened in your browser. Try a JPG or PNG file.", modell: "The AI model couldn't start. Check your connection and try again.", kitolt: "The spot couldn't be filled in. Undo, then try again.", szebb: "The better fill couldn't start, so the first one stays. Check your connection and try again.", ment: "The file couldn't be saved. Try again." }
};
const hu = {
  szerk: {
    fotohoz: 'Vissza a fotóhoz',
    title: 'Videó- és fotószerkesztő a böngésződben: felirat, háttér',
    h1: 'Szerkeszd a videódat vagy a fotódat a böngésződben',
    lead: 'Válassz egy videót vagy fotót, aztán az ikonokkal azt, amit szeretnél. Minden ezen az oldalon történik, a fájlod nem hagyja el az eszközödet.',
    meta: 'Szerkessz videót vagy fotót a böngésződben: csendek kivágása, MI-felirat, a fotó hátterének kivétele, tárgyak eltüntetése. A fájlod nálad marad.',
    valassz: 'Válassz videót vagy fotót', huzd: 'vagy húzd ide a videót vagy a fotót', sor2: '🖼 Fotón: a háttér kivétele, tárgyak eltüntetése',
    priv: 'A videódat, a fotódat és a zenédet a saját eszközöd dolgozza fel, egyik sem töltődik fel sehova. Amikor először használod a feliratot vagy a fotós eszközöket, a böngésződ MI-modelleket tölt le a Hugging Face-ről és a feldolgozó kódot a jsDelivrről; ezek a szolgáltatások – mint minden meglátogatott oldal – láthatják az IP-címedet.'
  },
  igeret: { badge: 'A videód és a fotód nem hagyja el az eszközödet', promise: 'A videód és a fotód nem hagyja el az eszközödet.', promiseTail: 'Minden ezen az oldalon történik. Csak MI-modellek (a Hugging Face-ről) és a feldolgozó kódjuk (a jsDelivrről) töltődnek le, és azok is csak akkor, amikor először használod a feliratot vagy a fotós eszközöket.' },
  ablak: 'Fotószerkesztő', kep: 'A fotód', ujFajl: 'Új fájl', letolt: 'Letöltés', megoszt: 'Megosztás', videohoz: 'Vissza a videóhoz',
  teljesKi: 'Vissza az oldalra', teljesBe: 'Teljes nézet', vissza: 'Visszavonás', elore: 'Újra', elotte: 'Tartsd nyomva: az eredeti',
  gyenge: { kerdes: 'Ez a lépés sok memóriát kér (kb. 2 GB). Kevesebb memóriájú telefonon az oldal újratöltődhet, és a módosításaid elvesznek. Ha az egész témával dolgozol, erre a lépésre nincs szükség.', igen: 'Folytatom', nem: 'Mégse' },
  kerdes: 'Új fájllal kezded? A fotón végzett módosításaid elvesznek.', igen: 'Igen, új fájl', nem: 'Nem, folytatom',
  mitKersz: 'Válaszd ki az ikonokkal, mit szeretnél.', inApp: 'Ha nem töltődik le: ⋯ → Megnyitás a Chrome-ban.',
  ai: 'Ezt a képet MI-eszközzel módosítottad. Ha valódi emberről vagy eseményről szól, jelöld a posztban.',
  eszk: {
    reszek: { nev: 'Részek a képen', rovid: 'Részek' }, hatter: { nev: 'Háttér cseréje', rovid: 'Háttércsere' }, feny: { nev: 'Fény és szín', rovid: 'Fény' }
  },
  ki: 'Ki', be: 'Be', db: '{n} rész', nulla: 'Még nincs',
  gyors: { hatterKi: 'Háttér ki', hatterVissza: 'Háttér vissza', eltuntet: 'Eltüntetem', visszahoz: 'Vissza', athuz: 'Áthúzom', szebb: '✨ Szebb kitöltés', szebbMeret: 'Füves, fás, mozgalmas háttérhez. Első alkalommal kb. {mb} MB-ot tölt le, és akár egy percig is tarthat.' },
  reszek: {
    tipp: "Koppints arra a képen, amin változtatni szeretnél.", tema: "Jelöld ki a fő témát", finom: "További lehetőségek", lepes1: "1. Bökj rá valamire", lepes2: "2. Mi legyen vele?",
    keres: "Keress meg mindent a képen", szed: "Szedd szét: {x}", meretSzed: "Első alkalommal kb. {mb} MB-ot tölt le.", meret: 'Első alkalommal kb. {mb} MB-ot tölt le. A képed nem megy sehova.',
    modCim: 'Mit csináljon a koppintás', mod: { uj: 'Kijelöl', add: 'Hozzáad', ki: 'Elvesz' },
    modTipp: { uj: 'Koppints egy dologra, és kijelöli. Koppints rá még egyszer, ha csak egy kisebb darabja kell.', add: 'Koppints arra vagy fesd be azt, ami a kijelölt részből hiányzik.', ki: 'Koppints arra vagy fesd be azt, ami nem tartozik a kijelölt részhez.', mozgat: "Húzd az új helyére. Az üres helyét a gép kitölti." },
    helyere: "Vissza az eredeti helyére", mozgatNyil: "A rész mozgatása: húzd, vagy használd a nyílbillentyűket", ember: "Ember kijelölése", emberMeret: "Első alkalommal kb. {mb} MB-ot tölt le.", emberNev: "Ember",
    ecset: 'Ecset mérete', lista: 'Részek', fo: "Fő téma", resz: '{n}. rész', hatter: 'Háttér',
    rejtve: 'eltüntetve', torol: 'Levétel a listáról',
    arnyek: "Ott maradt az árnyéka? Hozd vissza a részt, válaszd a Hozzáad gombot, fesd be az árnyékot is, és tüntesd el újra.", vizjel: 'Más fotójáról ne töröld le a vízjelet vagy a szerzői jelzést.'
  },
  hatter: {
    tipp: 'Kiveszi vagy lecseréli mindazt, ami a megtartott részek mögött van.', opc: { ki: 'Eredeti', atlatszo: 'Kivéve', szin: 'Szín', elmosas: 'Elmosás', kep: 'Saját kép' },
    marad: 'Mi maradjon a képen', szin: 'A háttér színe', ero: 'Az elmosás erőssége', valassz: 'Háttérkép választása', nincs: 'Nincs bejelölve, mi maradjon, ezért a háttér az eredeti.'
  },
  feny: { tipp: 'Erre hat: {x}', egesz: 'az egész kép', egeszGomb: 'Egész kép', fenyero: 'Fényerő', kontraszt: 'Kontraszt', szinek: 'Színek', alap: '↺ Alaphelyzet' },
  allapot: {
    kesz: 'Kész', letoltes: 'Az MI-modell letöltése…', elokeszit: 'A kép előkészítése… (csak egyszer)', keres: 'A részek keresése…', pont: 'Kijelölés…', kitolt: 'Az üres hely kitöltése…',
    ember: "Az ember kijelölése…", nincsEmber: "Ezen a képen nem találtam embert. Koppints arra, amit ki szeretnél jelölni.",
    ment: 'A fájl készítése…', kicsinyit: 'Nagy kép: {n} képpontosra kicsinyítettem.', nincsResz: 'Nem találtam külön részt. Koppints arra, amit meg akarsz tartani.', semmi: 'Itt nem találtam semmit. Próbáld kicsit beljebb.',
    tema: "A fő téma keresése…", temaKesz: "Kijelöltem a fő témát. Húzd arrébb, vagy válassz egy gombot.", nincsTema: "Koppints arra a képen, amin változtatni szeretnél.", reszekKesz: "Kész. Koppints egy részre a képen vagy a listában.", megosztUjra: "Kész a képed. Koppints újra a Megosztásra.", szebb: "Szebbre töltöm ki a helyét…",
    elobb: 'Előbb jelölj ki egy részt.'
  },
  hiba: { kep: 'Ezt a képet a böngésződ nem tudja megnyitni. Próbáld JPG vagy PNG fájllal.', modell: 'Az MI-modell nem indult el. Nézd meg az internetkapcsolatot, és próbáld újra.', kitolt: "Nem sikerült kitölteni a helyét. Vond vissza, és próbáld újra.", szebb: "A szebb kitöltés nem indult el, ezért az első maradt. Nézd meg az internetkapcsolatot, és próbáld újra.", ment: 'Nem sikerült menteni a fájlt. Próbáld újra.' }
};
const es = {
  szerk: {
    fotohoz: 'Volver a la foto',
    title: 'Editor de video y foto en tu navegador: subtítulos y fondos',
    h1: 'Edita tu vídeo o tu foto en el navegador',
    lead: 'Elige un vídeo o una foto y después lo que quieras con los iconos. Todo ocurre en esta página y tu archivo nunca sale de tu dispositivo.',
    meta: 'Edita un vídeo o una foto en tu navegador: corta silencios, añade subtítulos con IA, quita el fondo o un objeto. Tu archivo no sale de tu dispositivo.',
    valassz: 'Elige un vídeo o una foto', huzd: 'o arrastra aquí un vídeo o una foto', sor2: '🖼 Fotos: quita el fondo o un objeto',
    priv: 'Tu vídeo, tu foto y tu música se procesan en tu propio dispositivo y nunca se suben. La primera vez que usas los subtítulos o las herramientas de foto, tu navegador descarga modelos de IA desde Hugging Face y el código de procesamiento desde jsDelivr; como cualquier sitio web que visitas, estos servicios pueden ver tu dirección IP.'
  },
  igeret: { badge: 'Tu vídeo o tu foto nunca sale de tu dispositivo', promise: 'Tu vídeo o tu foto nunca sale de tu dispositivo.', promiseTail: 'Todo ocurre en esta página. Lo único que se descarga son modelos de IA (desde Hugging Face) y su código de procesamiento (desde jsDelivr), y solo la primera vez que usas los subtítulos o las herramientas de foto.' },
  ablak: 'Editor de fotos', kep: 'Tu foto', ujFajl: 'Archivo nuevo', letolt: 'Descargar', megoszt: 'Compartir', videohoz: 'Volver al vídeo',
  teljesKi: 'Volver a la página', teljesBe: 'Vista completa', vissza: 'Deshacer', elore: 'Rehacer', elotte: 'Mantén pulsado para ver el original',
  gyenge: { kerdes: 'Este paso necesita mucha memoria (unos 2 GB). En un teléfono con menos memoria la página puede recargarse y perderías tus cambios. Para trabajar con el tema entero no necesitas este paso.', igen: 'Continuar', nem: 'Cancelar' },
  kerdes: '¿Empezar con un archivo nuevo? Se perderán los cambios de esta foto.', igen: 'Sí, archivo nuevo', nem: 'No, seguir editando',
  mitKersz: 'Elige lo que quieras con los iconos.', inApp: 'Si no se descarga: ⋯ → Abrir en Chrome.',
  ai: 'Has modificado esta foto con una herramienta de IA. Si muestra a una persona o un hecho real, indícalo en tu publicación.',
  eszk: {
    reszek: { nev: 'Partes de la foto', rovid: 'Partes' }, hatter: { nev: 'Cambiar el fondo', rovid: 'Cambiar fondo' }, feny: { nev: 'Luz y color', rovid: 'Luz' }
  },
  ki: 'No', be: 'Sí', db: '{n} partes', nulla: 'Ninguna aún',
  gyors: { hatterKi: 'Quitar el fondo', hatterVissza: 'Devolver el fondo', eltuntet: 'Borrar', visszahoz: 'Recuperar', athuz: 'Mover', szebb: '✨ Mejor relleno', szebbMeret: 'Para césped, madera o fondos con mucho detalle. La primera vez se descargan unos {mb} MB y puede tardar hasta un minuto.' },
  reszek: {
    tipp: "Toca lo que quieras cambiar en la foto.", tema: "Seleccionar el tema principal", finom: "Más opciones", lepes1: "1. Toca una cosa", lepes2: "2. ¿Qué hacemos con ella?",
    keres: "Buscar todo lo que hay en la foto", szed: "Separar en partes: {x}", meretSzed: "La primera vez se descargan unos {mb} MB.", meret: 'La primera vez se descargan unos {mb} MB. Tu foto no va a ninguna parte.',
    modCim: 'Qué hace un toque', mod: { uj: 'Seleccionar', add: 'Añadir', ki: 'Quitar' },
    modTipp: { uj: 'Toca una cosa para seleccionarla. Tócala otra vez si solo necesitas un trozo más pequeño.', add: 'Toca o pinta lo que le falta a la parte seleccionada.', ki: 'Toca o pinta lo que no pertenece a la parte seleccionada.', mozgat: "Arrástrala a su nuevo sitio. El hueco se rellena solo." },
    helyere: "Devolver a su sitio", mozgatNyil: "Mover la parte: arrástrala o usa las teclas de flecha", ember: "Seleccionar a la persona", emberMeret: "La primera vez se descargan unos {mb} MB.", emberNev: "Persona",
    ecset: 'Tamaño del pincel', lista: 'Partes', fo: "Tema principal", resz: 'Parte {n}', hatter: 'Fondo',
    rejtve: 'borrado', torol: 'Sacar de la lista',
    arnyek: "¿Quedó la sombra? Recupera la parte, elige Añadir, pinta también la sombra y vuelve a borrarla.", vizjel: 'No borres marcas de agua ni créditos de fotos ajenas.'
  },
  hatter: {
    tipp: 'Quita o cambia todo lo que hay detrás de las partes que conservas.', opc: { ki: 'Original', atlatszo: 'Sin fondo', szin: 'Color', elmosas: 'Desenfoque', kep: 'Mi foto' },
    marad: 'Qué se queda en la foto', szin: 'Color del fondo', ero: 'Intensidad del desenfoque', valassz: 'Elegir una foto de fondo', nincs: 'No has marcado nada para conservar, así que el fondo sigue igual.'
  },
  feny: { tipp: 'Se aplica a: {x}', egesz: 'toda la foto', egeszGomb: 'Toda la foto', fenyero: 'Brillo', kontraszt: 'Contraste', szinek: 'Colores', alap: '↺ Restablecer' },
  allapot: {
    kesz: 'Listo', letoltes: 'Descargando el modelo de IA…', elokeszit: 'Preparando la foto… (solo una vez)', keres: 'Buscando las partes…', pont: 'Seleccionando…', kitolt: 'Rellenando el hueco…',
    ember: "Seleccionando a la persona…", nincsEmber: "No se ha encontrado a ninguna persona en esta foto. Toca lo que quieras seleccionar.",
    ment: 'Preparando el archivo…', kicsinyit: 'Foto grande: se ha reducido a {n} píxeles.', nincsResz: 'No se ha encontrado ninguna parte. Toca lo que quieras conservar.', semmi: 'Aquí no se ha encontrado nada. Prueba a tocar un poco más adentro.',
    tema: "Buscando el tema principal…", temaKesz: "El tema principal está seleccionado. Arrástralo o elige un botón.", nincsTema: "Toca lo que quieras cambiar en la foto.", reszekKesz: "Listo. Toca una parte en la foto o en la lista.", megosztUjra: "Tu foto está lista. Toca Compartir otra vez.", szebb: "Mejorando el relleno…",
    elobb: 'Primero selecciona una parte.'
  },
  hiba: { kep: 'Tu navegador no puede abrir esta foto. Prueba con un archivo JPG o PNG.', modell: 'El modelo de IA no ha podido iniciarse. Revisa tu conexión e inténtalo otra vez.', kitolt: "No se ha podido rellenar el hueco. Deshaz el cambio e inténtalo otra vez.", szebb: "El relleno mejorado no ha podido iniciarse, así que se queda el primero. Revisa tu conexión e inténtalo otra vez.", ment: 'No se ha podido guardar el archivo. Inténtalo otra vez.' }
};
const MIND = { en, hu, es };
for (const ny of Object.keys(MIND)) MIND[ny].targy = TARGY_NEVEK[ny];   // a felismert tárgyak nevei (core/foto-targy.js)
export const fotoSzoveg = lang => MIND[lang] || en;
export const FOTO_NYELVEK = Object.keys(MIND);
