// 📷 Fotó mód — minden szöveg három nyelven (2026-12-25). A kulcsok nyelvenként azonosak (core/foto-oldal.test.js őrzi).
// `szerk`: ami a közös szerkesztőlapon a videós szöveg HELYÉRE lép, amíg a fotó mód él (cím, gomb, adatvédelem).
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
  gyenge: { kerdes: 'This step needs a lot of memory (about 2 GB). On a phone with less memory the page may reload, and your edits would be lost. If you want to cut out a person, “Select the person” needs much less.', igen: 'Continue anyway', nem: 'Cancel' },
  kerdes: 'Start with a new file? Your edits to this photo will be lost.', igen: 'Yes, new file', nem: 'No, keep editing',
  mitKersz: 'Choose what you want with the icons.', inApp: "If it doesn't download: ⋯ → Open in Chrome.",
  ai: 'You changed this photo with an AI tool. If it shows a real person or event, say so in your post.',
  eszk: {
    reszek: { nev: 'Parts of the photo', rovid: 'Parts' }, hatter: { nev: 'Background', rovid: 'Background' }, feny: { nev: 'Light & color', rovid: 'Light' }
  },
  ki: 'Off', be: 'On', db: '{n} parts', nulla: 'None yet',
  reszek: {
    tipp: 'Tap anything in the photo that you want to handle separately, or let the AI look for the parts.',
    keres: 'Find the parts', keresUjra: 'Look again', meret: 'The first time, about {mb} MB downloads. Your photo goes nowhere.',
    modCim: 'What a tap does', mod: { uj: 'Select', add: 'Add', ki: 'Take away', mozgat: "Move" },
    modTipp: { uj: 'Tap a thing to select it. Tap it again if you only need a smaller piece.', add: 'Tap or paint over what is missing from the selected part.', ki: 'Tap or paint over what does not belong to the selected part.', mozgat: "Drag the selected part to its new place. The empty spot gets filled in." },
    helyere: "Put it back in its place", mozgatNyil: "Move the part: drag it, or use the arrow keys", ember: "Select the person", emberMeret: "The first time, about {mb} MB downloads.", emberNev: "Person",
    ecset: 'Brush size', lista: 'Parts', fo: 'Main subject', resz: 'Part {n}', hatter: 'Background', kivesz: 'Take out', visszatesz: 'Put back',
    eltuntet: 'Remove from the photo', visszahoz: 'Bring it back', fenye: 'Light', torol: 'Take it off the list',
    nagy: 'This is a large part, so the filled-in area may look blurry.', arnyek: 'If a shadow stays behind, add it to the part first.', arnyekUtan: 'Did the shadow stay? Tap Bring it back, then Add, paint over the shadow too, and remove it again.',
    kitoltMeret: 'The first time, about {mb} MB downloads.', vizjel: "Don't remove watermarks or credits from other people's photos."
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
    elobb: 'Select a part first.'
  },
  hiba: { kep: "This photo can't be opened in your browser. Try a JPG or PNG file.", modell: "The AI model couldn't start. Check your connection and try again.", kitolt: "The spot couldn't be filled in, so the part was put back. Try again.", ment: "The file couldn't be saved. Try again." }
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
  gyenge: { kerdes: 'Ez a lépés sok memóriát kér (kb. 2 GB). Kevesebb memóriájú telefonon az oldal újratöltődhet, és a módosításaid elvesznek. Ha embert vágnál ki, az „Ember kijelölése” sokkal kevesebbel beéri.', igen: 'Folytatom', nem: 'Mégse' },
  kerdes: 'Új fájllal kezded? A fotón végzett módosításaid elvesznek.', igen: 'Igen, új fájl', nem: 'Nem, folytatom',
  mitKersz: 'Válaszd ki az ikonokkal, mit szeretnél.', inApp: 'Ha nem töltődik le: ⋯ → Megnyitás a Chrome-ban.',
  ai: 'Ezt a képet MI-eszközzel módosítottad. Ha valódi emberről vagy eseményről szól, jelöld a posztban.',
  eszk: {
    reszek: { nev: 'Részek a képen', rovid: 'Részek' }, hatter: { nev: 'Háttér', rovid: 'Háttér' }, feny: { nev: 'Fény és szín', rovid: 'Fény' }
  },
  ki: 'Ki', be: 'Be', db: '{n} rész', nulla: 'Még nincs',
  reszek: {
    tipp: 'Koppints arra a képen, amit külön akarsz kezelni, vagy kerestesd meg a részeket az MI-vel.',
    keres: 'Részek megkeresése', keresUjra: 'Keresés újra', meret: 'Első alkalommal kb. {mb} MB-ot tölt le. A képed nem megy sehova.',
    modCim: 'Mit csináljon a koppintás', mod: { uj: 'Kijelöl', add: 'Hozzáad', ki: 'Elvesz', mozgat: "Mozgat" },
    modTipp: { uj: 'Koppints egy dologra, és kijelöli. Koppints rá még egyszer, ha csak egy kisebb darabja kell.', add: 'Koppints arra vagy fesd be azt, ami a kijelölt részből hiányzik.', ki: 'Koppints arra vagy fesd be azt, ami nem tartozik a kijelölt részhez.', mozgat: "Húzd a kijelölt részt az új helyére. Az üres helyét a gép kitölti." },
    helyere: "Vissza az eredeti helyére", mozgatNyil: "A rész mozgatása: húzd, vagy használd a nyílbillentyűket", ember: "Ember kijelölése", emberMeret: "Első alkalommal kb. {mb} MB-ot tölt le.", emberNev: "Ember",
    ecset: 'Ecset mérete', lista: 'Részek', fo: 'Fő téma', resz: '{n}. rész', hatter: 'Háttér', kivesz: 'Kivétel', visszatesz: 'Visszarakás',
    eltuntet: 'Eltüntetés a képről', visszahoz: 'Visszahozás', fenye: 'Fény', torol: 'Levétel a listáról',
    nagy: 'Ez nagy rész, ezért a kitöltött hely foltos lehet.', arnyek: 'Ha ott marad az árnyéka, előbb add hozzá a részhez.', arnyekUtan: 'Ott maradt az árnyéka? Visszahozás, majd Hozzáad: fesd be az árnyékot is, és tüntesd el újra.',
    kitoltMeret: 'Első alkalommal kb. {mb} MB-ot tölt le.', vizjel: 'Más fotójáról ne töröld le a vízjelet vagy a szerzői jelzést.'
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
    elobb: 'Előbb jelölj ki egy részt.'
  },
  hiba: { kep: 'Ezt a képet a böngésződ nem tudja megnyitni. Próbáld JPG vagy PNG fájllal.', modell: 'Az MI-modell nem indult el. Nézd meg az internetkapcsolatot, és próbáld újra.', kitolt: 'Nem sikerült kitölteni a helyét, ezért a rész visszakerült. Próbáld újra.', ment: 'Nem sikerült menteni a fájlt. Próbáld újra.' }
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
  gyenge: { kerdes: 'Este paso necesita mucha memoria (unos 2 GB). En un teléfono con menos memoria la página puede recargarse y perderías tus cambios. Si quieres recortar a una persona, «Seleccionar a la persona» necesita mucha menos.', igen: 'Continuar', nem: 'Cancelar' },
  kerdes: '¿Empezar con un archivo nuevo? Se perderán los cambios de esta foto.', igen: 'Sí, archivo nuevo', nem: 'No, seguir editando',
  mitKersz: 'Elige lo que quieras con los iconos.', inApp: 'Si no se descarga: ⋯ → Abrir en Chrome.',
  ai: 'Has modificado esta foto con una herramienta de IA. Si muestra a una persona o un hecho real, indícalo en tu publicación.',
  eszk: {
    reszek: { nev: 'Partes de la foto', rovid: 'Partes' }, hatter: { nev: 'Fondo', rovid: 'Fondo' }, feny: { nev: 'Luz y color', rovid: 'Luz' }
  },
  ki: 'No', be: 'Sí', db: '{n} partes', nulla: 'Ninguna aún',
  reszek: {
    tipp: 'Toca en la foto lo que quieras tratar por separado o deja que la IA busque las partes.',
    keres: 'Buscar las partes', keresUjra: 'Buscar otra vez', meret: 'La primera vez se descargan unos {mb} MB. Tu foto no va a ninguna parte.',
    modCim: 'Qué hace un toque', mod: { uj: 'Seleccionar', add: 'Añadir', ki: 'Quitar', mozgat: "Mover" },
    modTipp: { uj: 'Toca una cosa para seleccionarla. Tócala otra vez si solo necesitas un trozo más pequeño.', add: 'Toca o pinta lo que le falta a la parte seleccionada.', ki: 'Toca o pinta lo que no pertenece a la parte seleccionada.', mozgat: "Arrastra la parte seleccionada a su nuevo sitio. El hueco se rellena solo." },
    helyere: "Devolver a su sitio", mozgatNyil: "Mover la parte: arrástrala o usa las teclas de flecha", ember: "Seleccionar a la persona", emberMeret: "La primera vez se descargan unos {mb} MB.", emberNev: "Persona",
    ecset: 'Tamaño del pincel', lista: 'Partes', fo: 'Tema principal', resz: 'Parte {n}', hatter: 'Fondo', kivesz: 'Quitar', visszatesz: 'Restaurar',
    eltuntet: 'Eliminar de la foto', visszahoz: 'Recuperar', fenye: 'Luz', torol: 'Sacar de la lista',
    nagy: 'Es una parte grande, así que la zona rellenada puede verse borrosa.', arnyek: 'Si queda su sombra, añádela antes a la parte.', arnyekUtan: '¿Quedó la sombra? Toca «Recuperar», luego «Añadir», pinta también la sombra y vuelve a quitarla.',
    kitoltMeret: 'La primera vez se descargan unos {mb} MB.', vizjel: 'No borres marcas de agua ni créditos de fotos ajenas.'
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
    elobb: 'Primero selecciona una parte.'
  },
  hiba: { kep: 'Tu navegador no puede abrir esta foto. Prueba con un archivo JPG o PNG.', modell: 'El modelo de IA no ha podido iniciarse. Revisa tu conexión e inténtalo otra vez.', kitolt: 'No se ha podido rellenar el hueco, así que la parte ha vuelto a su sitio. Inténtalo otra vez.', ment: 'No se ha podido guardar el archivo. Inténtalo otra vez.' }
};
const MIND = { en, hu, es };
export const fotoSzoveg = lang => MIND[lang] || en;
export const FOTO_NYELVEK = Object.keys(MIND);
