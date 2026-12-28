// ===================================================================
// 🎬 VIDEÓVÁGÓ — a felület szövegei (2026-12-05, Task 5)
// ===================================================================
//
// MIÉRT VAN: a user 12-04-én: „csináljunk influenszereknek segítő oldalt MI-vel!” → a böngészős
// videóvágó (csendvágás + MI-felirat) felülete. Az oldal: core/videovago-oldal.js, a vezérlő:
// website/assets/free/vago/vago.js (a szövegeket JSON-ként kapja az oldalból).
// Terv: docs/superpowers/specs/2026-12-04-kreator-muhely-vago-design.md
//
// ÁLLAPOT: Task 6 — mindhárom nyelv teljes (`vago`, `muhely`, `priv`); 12-17 óta + `szerk` (a szerkesztőablak, 1. rész). A /hu és /es lap addig nincs
// kint, amíg KREATOR_MUHELY_BE = false.
// NYELV: hu = tegező, rövid mondatok, helyes ékezetek; es = semleges spanyol (tú), ¿¡; en = amerikai.
// A hu/es szövegben NINCS angol mondat — a videovago-oldal.test.js őrzi (kivétel: MP4, SRT, Whisper,
// Mediabunny, transformers.js és a licenc-nevek). Az ígéret és az MI-jelölés nyelvenként SZÓ SZERINT rögzített.
//
// SZABÁLY: ár, összehasonlítás, „lájkolj/oszd meg kérés” NINCS. A megosztás-gomb csak lehetőség.
// ===================================================================

const EN = {
  // 🧪 user 12-07: „írjuk bele, hogy próba verzió, fejlesztés alatt!” (a fejlécben, mint a Promptépítő béta-jelzése)
  beta: 'Beta · still in development',
  vago: {
    name: 'Video Cutter', emoji: '✂️',
    title: 'Video Cutter: Remove Silences and Add Captions',
    h1: 'Cut the silences. Add captions. Right in your browser.',
    lead: 'Pick a video and the tool trims the pauses and writes the captions for you. Fix any word, then download the finished MP4.',
    meta: 'Free video cutter that runs in your browser: remove silent pauses and add AI captions to your video, then download the MP4. Your video never leaves your device.',
    badge: 'Your video never leaves your device',
    promise: 'Your video never leaves your device.',
    promiseTail: 'Everything happens on this page. The only things that download are the speech-recognition model (from Hugging Face) and its processing code (from jsDelivr), and only the first time you add captions.',
    nyelvAlap: 'en',
    back: 'Creator workshop',
    tov: 'Editing a video? Try our free Video & Photo Editor',
    minta: { elotte: 'Before', utana: 'After', pelda: 'Hello and welcome!' },
    s1: 'Choose your video', pick: 'Choose a video',
    limits: 'Up to 3 minutes and 300 MB. MP4 and MOV from your phone work well.',
    s2: 'Choose your settings',
    ero: 'How much to cut',
    eroOpt: { enyhe: 'Gentle: long pauses only', kozepes: 'Medium', eros: 'Strong: short pauses too' },
    felirat: 'Add captions',
    tisztit: '🎧 Clean up the audio', tisztitInfo: 'Turns down background noise such as hum, fans and street sound.',
    nyelv: 'Language you speak', nyelvOpt: { auto: 'Detect automatically', en: 'English', hu: 'Hungarian', es: 'Spanish' },
    stilus: 'Caption style', stilusOpt: { klasszikus: 'Classic', doboz: 'Box', nagy: 'Big' }, stilusPelda: 'Hello world',
    start: 'Start',
    modellInfo: 'The first time you add captions, about {mb} MB downloads (the speech model). Wi-Fi is recommended.',
    haladCim: 'Working on your video',
    fazis: {
      hang: 'Reading audio…',
      csend: 'Finding pauses…',
      tisztit: 'Cleaning the audio…',
      modell: 'Downloading the speech model (only the first time)…',
      felirat: 'Writing captions…',
      render: 'Making your video…'
    },
    s3: 'Check your video',
    elonezet: 'Preview', play: 'Play', pause: 'Pause', pozicio: 'Position in the video',
    szavakH: 'Captions', szavakTip: 'Tap a word to fix it. Clear a word to remove it from the captions.',
    szoSzerk: 'Edit this word',
    vagasokH: 'Cuts', vagasInfo: 'Cut {n} pauses · {a} → {b}', nincsVagas: 'No pauses to cut in this video.',
    tartsd: 'Keep this pause', vagdKi: 'Cut it again',
    frissit: 'Updating your video…', kesz: 'Your video is ready.',
    letolt: 'Download MP4', srt: 'Captions (.srt)', megoszt: 'Share',
    nincsMegoszt: 'To post it, download the video and upload it from your gallery or files.',
    ai: 'Captions are made by AI — check them before you download.',
    ujra: 'Start over',
    hibak: {
      hosszu: 'This video is longer than 3 minutes. Please pick a shorter one.',
      nagy: 'This file is bigger than 300 MB. Please pick a smaller one.',
      nemVideo: "We couldn't read this file as a video. Try an MP4 or MOV.",
      kodek: "Your browser can't read this video's format (codec). Save or export the video as MP4 (H.264), then try again.",
      nincsBeszed: "We couldn't find any speech, so there are no captions. The pauses are still cut, and you can download the video.",
      nincsHang: 'This video has no sound, so there is nothing to cut or caption. You can still download it.',
      nincsFelirat: "Captions aren't available right now (the speech model could not be loaded). Your video is cut without captions.",
      tisztitHiba: "The audio cleanup didn't work on this device, so your video keeps its original sound.",
      hiba: 'Something went wrong while making the video. Please try again, or try a shorter clip.',
      nincsElonezet: "Your browser can't play this file in the preview, but your video will still be made."
    },
    hiany: "Your browser can't edit video. Open this page in Chrome or Safari: tap ⋯ → Open in browser.",
    inApp: 'You opened this page inside an app, where saving the finished video may not work. For the best result, open it in your browser: tap the ⋯ or ⋮ menu, then “Open in browser” (or “Open in Chrome” / “Open in Safari”).',
    inAppTovabb: 'Try here anyway',
    betoltesHiba: 'The video editor could not be loaded. Reload the page, or open it in Chrome or Safari.',
    lic: 'Open-source parts used here:'
  },
  // A Kreátor-műhely (/creators): 9 lépés, CSAK általános, platformfüggetlen gyakorlati tipp (terv 9/b 2.).
  // link: 'pb' = Promptépítő, 'vago' = a szerkesztő (/video-cutter). `szerk` = a szerkesztő-kártya a lap tetején; az ESZKÖZÖK nevét
  // nem itt írjuk: a kártya a szerkesztő saját listájából veszi (szerkeszto-oldal.js muhelySzerkKartya, 12-28). Lépésenként 2–4 mondat (nem vékony tartalom).
  muhely: {
    name: 'Creator Workshop', emoji: '🎬', menu: 'Make Videos',
    card: 'Nine simple steps from idea to finished video, with a free video and photo editor built in.',
    title: 'Creator Workshop: 9 Simple Steps From Idea to Finished Video',
    meta: 'Nine steps from idea to finished video: idea, recording, sound, cutting, captions, upright format, voice-over, AI label and posting — with practical tips.',
    h1: 'Creator workshop: from idea to finished video',
    lead: 'Whether you film with a phone or a camera, these nine steps take you from the first idea to posting. Each one has short, practical tips, and a few come with a free tool built right in.',
    szerk: { cim: 'Edit your video or photo right here', szoveg: 'Pick a file, tap what you want, and download the result. It is free, there is nothing to install, and your file never leaves your device.',
      foto: 'With a photo: take out the background or remove an object' },
    lepesCim: 'The nine steps',
    vagoBtn: 'Open the editor', pbBtn: 'Open the Prompt Builder', tisztitBtn: 'Try the audio cleanup', cimkeBtn: 'Check if you need an AI label',
    lepesek: [
      { ikon: '💡', cim: 'Start with one idea', link: 'pb',
        szoveg: 'Pick one idea for one video. Write it as a few short sentences you can say out loud, with the main point first. If you want help shaping the script, the Prompt Builder turns a rough idea into a clear request for an AI assistant.' },
      { ikon: '🎥', cim: 'Record in good light',
        szoveg: 'Film where the light is soft and even, ideally with the light in front of you and not behind you. Keep the camera steady and your face or subject well inside the frame. If you slip, pause for a moment and say the sentence again, because pauses are easy to cut out afterwards. If the picture still turns out too dark, the Light & color tool in the editor can brighten it.' },
      { ikon: '🎧', cim: 'Keep the sound clean', link: 'tisztit',
        szoveg: 'Good sound matters more than a sharp picture. Choose a quiet room, switch off fans, TVs and anything else that hums, and keep the microphone close to your mouth. Record ten seconds first and listen to them with headphones before you film the rest. If some background noise still gets through, the editor can turn it down for you.' },
      { ikon: '✂️', cim: 'Cut the silences', link: 'vago',
        szoveg: 'Long pauses make a video feel slow, and they are the easiest thing to remove. The editor finds the quiet stretches and cuts them for you, and you can keep any pause you want. Start with the gentle setting and make it stronger only if the video still drags.' },
      { ikon: '💬', cim: 'Add captions', link: 'vago',
        szoveg: 'Captions make speech easier to follow, especially for people watching without sound. The editor writes them with AI, and you can tap any word to fix it. Read them through once, because names and unusual words are easy to get wrong.' },
      { ikon: '📱', cim: 'Frame it upright',
        szoveg: 'Hold the camera upright so the picture is tall. Keep the important part, such as your face or the object you show, near the middle. Leave a little space above and below it, because captions and on-screen buttons can cover the edges. If the room behind you is distracting, the editor can blur or replace the background behind a person.' },
      { ikon: '🎙️', cim: 'Add a voice-over',
        szoveg: 'If you would rather not speak on camera, you can record only your voice and put it over footage or pictures. Write the words first and read them slowly in a quiet spot. Leave a short pause between sentences, which makes the editing easier. In the editor you can also put your own music under it, as long as you are allowed to use that music.' },
      { ikon: '🏷️', cim: 'Label AI honestly', link: 'cimke',
        szoveg: 'Be honest about what AI did in your video, such as a voice, pictures, clips or captions. The big platforms may require content made with AI to be labeled — check the platform’s help page before you post. It takes a minute and spares you trouble afterwards.' },
      { ikon: '📤', cim: 'Check it, then post',
        szoveg: 'Make sure the main point comes in the first two seconds. Watch the finished video once with the sound off and once with it on, and check that the captions are easy to read. Then write a short, clear title and post it when you are happy with it.' }
    ],
    haladok: {
      cim: 'For advanced creators',
      szoveg: 'With AI agents, a whole video can be produced: the script, the voice, the pictures and the editing, all from a single idea. It takes more setup than the steps above, but it shows how far the process can go.'
    }
  },
  // 🖼️ A szerkesztőablak (12-17, user: a régi vágó „bántja a szememet”, kezdőknek használhatatlan). 1. rész: csak VIDEÓ —
  // fotó-szerkesztést NEM ígérünk (az a 2. résszel jön). A hibák/ígéret/MI-jelölés a `vago` részből újrahasznosulnak.
  // Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 4)
  szerk: {
    title: 'Video Editor in Your Browser: Cut Silences, Add Captions',
    h1: 'Edit your video right in your browser',
    lead: 'Pick a video, then choose what you want with the icons. Everything happens on this page, and your video never leaves your device.',
    meta: 'Edit a video in your browser: cut silent pauses, add AI captions, turn down background noise and shape the sound. Your video never leaves your device.',
    ujFajl: 'New file',
    ujFajlKerdes: 'Start with a new file? Your edits to this video will be lost.',
    ujFajlIgen: 'Yes, new file',
    ujFajlNem: 'No, keep editing',
    valassz: 'Choose a video',
    huzd: 'or drag a video here',
    sor1: '✂ Cut silences and add captions',
    sor2: '🎧 Turn down noise and shape the sound',
    sor3: '🔒 Nothing is uploaded',
    rav1: '1 Choose what you want (icons)',
    rav2: '2 Take a look',
    rav3: '3 Download it',
    ravBezar: 'Got it', panelZar: 'Close this panel',
    priv: 'Your video and music are processed on your own device and are never uploaded. The first time you use it, your browser downloads a speech-recognition model from Hugging Face and the processing code from jsDelivr; like any website you visit, these services can see your IP address.',   // a /privacy kártyája, amint a szerkesztő él (website/build.js); addig a priv.p
    allas: { be: 'This is on.', ki: 'This is off. Choose an option above to turn it on.', zene: 'This is off. Choose a song to turn it on.' },
    sugo: 'Help',
    sugoSzoveg: '1 Add your video. 2 Turn on what you want with the icons. 3 Download the result. Everything stays on your device.',
    letolt: 'Download',
    varj: 'Wait, working… {p}%',
    keszul: 'Working… {p}%',
    megoszt: 'Share',
    srtLetolt: 'Download captions only (.srt)',
    elotte: 'Hold to see the original',
    vissza: 'Undo',
    elore: 'Redo',
    // teljes nézet (12-21, user: „látná a videóját … teljes képen is, mint egy rendes szerkesztőben”): ✕ kilépés, ⤢ vissza, ⛶ teljes képernyő
    teljesKi: 'Back to the page',
    teljesBe: 'Full view',
    teljesKep: 'Full screen', teljesKepKi: 'Exit full screen', tekero: 'Position in the video',
    play: 'Play',
    pause: 'Pause',
    mitKersz: 'Choose what you want with the icons.',
    allapotKesz: 'Done',
    eloHang: 'The preview sounds different right now. Your downloaded video will have the sound you set.',
    hangJelzes: {
      nincs: "This video has no sound, so there are no silences to cut and nothing to caption. All the other tools work.",
      nemOlvas: "Your browser can't read this video's sound. You can still edit the video, but the finished file won't have its original sound.",
      nemMentheto: "This browser can't save the video's sound, so the finished video is silent."
    },
    // ⚠️ sérült részek (12-27, serult-panel.js): {l} = időpontok az idősávon, pl. „0:12–0:13, 0:40–0:41”
    serult: {
      egy: 'Damaged part: {l}.', tobb: 'Damaged parts: {l}.', meg: '{l} and {n} more',
      gomb: 'Cut the damaged part', gombok: 'Cut the damaged parts', tipp: 'The picture freezes or the sound goes quiet there. You can undo the cut.',
      hianyos: 'This file is incomplete. It ends at {a}.'
    },
    csendInfo: '{n} parts cut · {a} → {b}', csakCsend: 'Only silence is left, so nothing is cut from it.',
    // az idősáv (website/assets/free/vago/idosav.js): sornevek + a kivágott csíkok felolvasott szövege
    ido: { video: 'Video', hang: 'Sound', poz: 'Position in the video', kivagva: '{a}–{b} cut — tap to keep it', megtartva: '{a}–{b} kept — tap to cut it' },
    // a darabos csík (12-24, a user: „egy hosszú egyenes és ezt lehessen feldarabolni és egérrel helyezgetni”); darab: a rész felolvasott neve
    csik: {
      csoport: 'Cut and arrange', reszek: 'Parts of the video', darab: 'Part {n}, {h}',
      nagyitas: 'Timeline zoom', nagyit: 'Zoom in', kicsinyit: 'Zoom out',
      vag: 'Cut here', duplaz: 'Duplicate', torol: 'Delete', balra: 'Earlier', jobbra: 'Later',
      kesz: 'Final length: {a}', keszCsend: 'Final length: {a} ({b} including silences)',
      tippVag: 'Move the red line to the right spot, then cut.', tippEger: 'Drag the parts into the order you want.', tippUjj: 'Hold a part, then drag it to its new place.',
      kivagvaKijelol: '{a}–{b} cut — tap to select this part', megtartvaKijelol: '{a}–{b} kept — tap to select this part',
      csendTipp: 'To keep a silence, tap its part first, then the striped area.',
      billentyu: 'Enter selects, Alt + left or right arrow moves, Delete removes.'
    },
    ki: 'Off',
    eszk: {
      csend: {
        nev: 'Silences',
        magyaraz: 'Cuts out the quiet pauses so your video moves along.',
        opc: { ki: 'Off', enyhe: 'Gentle', kozepes: 'Medium', eros: 'Strong' }
      },
      felirat: {
        nev: 'Captions',
        magyaraz: 'Writes what is said as text on your video. An AI makes it, so read it through.',
        opc: { ki: 'Off', beegetve: 'On the video', srt: 'Only a .srt file' },
        opcRovid: {"beegetve":"On video","srt":".srt"},   // az eszközlista keskeny jelvényén
        nincsBeszed: "We couldn't find any speech, so there are no captions. You can still download the video.",
        meret: 'The first time, about {mb} MB downloads, then it is faster. Your video goes nowhere.',
        ful: { szoveg: 'Text', kinezet: 'Look', nyelv: 'Language' },
        uresMondat: 'No captions yet.',
        mondatTipp: 'Tap a sentence to fix it. If you clear its text, it stays out of the captions.',
        mondatSzerk: 'Fix the sentence',
        hiba: 'The captions could not be made this time. Choose the caption option again to retry, or “Off” to go without captions.',
        hely: { lent: 'Bottom', kozep: 'Middle', fent: 'Top' }
      },
      zaj: {
        nev: 'Noise filter', rovid: 'Noise',   // rovid: a telefonos ikonsoré (hat eszköz 360 px-en)
        magyaraz: 'Turns down background noise such as hum, fans and street sound.',
        opc: { ki: 'Off', be: 'On' },
        hiba: "Noise reduction didn't work this time, so the original sound was kept. Tap “On” to try again.",
        eredeti: '▶ Play original',
        szurve: '▶ Play filtered',
        hallgatHiba: "The clip couldn't be played this time. Tap the button again to retry."
      },
      eq: {
        nev: 'Sound tone', rovid: 'Sound',
        magyaraz: 'Makes the sound clearer or deeper. You can also set it yourself.',
        opc: { ki: 'Off', tiszta: 'Clearer speech', mely: 'Deeper voice', sajat: 'Custom' }, opcRovid: { sajat: 'Custom' },
        savNev: ['Low', 'Low-mid', 'Mid', 'High-mid', 'High'],
        sajatTipp: 'Drag a slider up to raise that part of the sound, or down to lower it.',
        hibaHiba: "The sound tone couldn't be applied, so your video was exported without it."
      },
      zene: {
        nev: 'Music',
        magyaraz: 'Puts your own music under your video.',
        opc: { ki: 'Off', be: 'On' },
        valassz: 'Choose music',
        huzd: 'or drag the file here.',
        korlat: 'Up to {perc} minutes and {mb} MB.',
        tolt: 'Opening the music…',
        hibaKorlat: 'This music is too long or too large. Choose a file of up to {perc} minutes and {mb} MB.',
        hibaDekod: 'This file could not be opened as music. Try an MP3 or M4A file.',
        csere: 'Replace',
        torol: 'Remove',
        ablak: 'Which part of the song plays',
        resz: 'This part plays: {a}–{b}',
        tipp: 'Drag the marked part, or listen to the song and tap “Start here” at the right moment.',
        hallgat: 'Listen',
        leall: 'Stop',
        innen: 'Start here',
        videoHangero: 'Video sound',
        hangero: 'Music volume',
        csakZene: 'Music only',
        ismetles: 'Repeat',
        ismetlesTipp: 'From the part you chose, the music ends before your video does. Repeat starts it again from there.',
        eqCim: 'Music tone',
        eqOpc: { ki: 'Off', halk: 'Less bass', elenk: 'Brighter', sajat: 'Custom' },
        hibaKesz: 'The music was left out of the finished video. Tap “On” in the Music tool to try again.',
        jog: 'Only use music you have the rights to.',
        hatastalan: 'Only the music plays now, so this has no effect. Turn off “Music only” in the Music tool to use it.'
      },
      kep: {
        nev: 'Light & color', rovid: 'Light',
        magyaraz: 'Makes your video brighter, sharper or more colorful.',
        opc: { ki: 'Off', auto: 'Automatic', sajat: 'Custom' },
        fenyero: 'Brightness',
        elesseg: 'Sharpness',
        kontraszt: 'Contrast',
        szinek: 'Colors',
        alap: '↺ Reset',
        tipp: 'Applies to the whole video. Press and hold the ◫ button by the video to compare it with the original.',
        meri: 'Checking the picture…',
        nincsMit: 'The picture already looks good, so nothing was changed. You can still adjust it yourself.',
        hibaAuto: "The picture couldn't be checked this time. Use the sliders instead, or tap “Automatic” again.",
        hibaKesz: "The picture couldn't be adjusted, so the video isn't ready. Try again, or turn the Light & color tool off.",
        nincs: "Picture adjustments aren't available in this browser."
      }
    },
    inAppLetolt: "If it doesn't download: ⋯ → Open in Chrome."
  },
  // 🖼 háttércsere a videón: csak a VIDEO_HATTER_BE mögött kerül a lapra (szerkeszto-oldal.js szerkSzoveg → szerk.eszk.hatter)
  videoHatter: {
    nev: 'Background', rovid: 'Backdrop',
    ki: 'Off', elmosas: 'Blur', szin: 'Color', kep: 'My picture',
    ero: 'Blur strength',
    szinek: ['White', 'Black', 'Teal', 'Beige', 'Yellow', 'Light blue'],
    sajatSzin: 'Another color',
    valassz: 'Choose a background picture', mas: 'Choose another picture',
    leiras: 'Changes what is behind the person in your video. It only works well with people. An object held in the hand may disappear.',
    letolt: 'The first time, it downloads 4–19 MB (usually 4 on a phone). After that it starts faster.',
    toltes: 'Downloading… {x}%',
    indul: 'Getting the background tool ready…',
    nincsEmber: 'No person was found here, so only the new background is showing.',
    hiba: "The background tool couldn't start. Check your connection, then tap your choice again.",
    hibaKesz: "The background couldn't be changed, so the video isn't ready. Try again, or turn the Background tool off.",
    nincsGpu: "Changing the background isn't available in this browser.",
    rosszKep: "This picture can't be opened. Try a JPG or PNG file.",
    lassu: 'About {n} min. Keep this page open.',
    jeloles: "You changed the background with AI. If the video shows a real person or event, mention in your post that the background isn't real.",
    priv: 'The background tool for videos also runs on your device; the first time you use it, its AI model downloads from our own website.',
    igeret: 'The background tool for videos also downloads its AI model the first time you use it, from our own website.'
  },
  priv: {
    h: 'Video cutter',
    p: 'Your video is processed on your own device and is never uploaded. The first time you use it, your browser downloads a speech-recognition model from Hugging Face and the processing code from jsDelivr; like any website you visit, these services can see your IP address.'
  }
};

const HU = {
  beta: 'Próbaverzió · fejlesztés alatt',
  vago: {
    name: 'Videóvágó', emoji: '✂️',
    title: 'Videóvágó: csendek kivágása és felirat a böngészőben',
    h1: 'Vágd ki a csendeket. Tedd rá a feliratot. Egyenesen a böngészőben.',
    lead: 'Válassz egy videót, az eszköz kivágja a szüneteket, és megírja a feliratot. Javítsd ki, ami nem stimmel, aztán töltsd le a kész MP4-et.',
    meta: 'Ingyenes videóvágó, amely a böngésződben fut: kivágja a néma szüneteket, MI-felirattal látja el a videódat, és letöltheted az MP4-et. A videód nem hagyja el a gépedet.',
    badge: 'A videód nem hagyja el a gépedet',
    promise: 'A videód nem hagyja el a gépedet.',
    promiseTail: 'Minden ezen az oldalon történik. Csak a beszédfelismerő modell (a Hugging Face-ről) és a feldolgozó kódja (a jsDelivrről) töltődik le, és az is csak az első alkalommal, amikor feliratot adsz hozzá.',
    nyelvAlap: 'hu',
    back: 'Kreátor-műhely',
    tov: 'Videót vágsz? Próbáld ki az ingyenes videó- és fotószerkesztőnket',
    minta: { elotte: 'Előtte', utana: 'Utána', pelda: 'Sziasztok, üdv itt!' },
    s1: 'Válaszd ki a videót', pick: 'Videó kiválasztása',
    limits: 'Legfeljebb 3 perc és 300 MB. A telefonról származó MP4 és MOV fájlok jól működnek.',
    s2: 'Válaszd ki a beállításokat',
    ero: 'Mennyit vágjon ki',
    eroOpt: { enyhe: 'Enyhe: csak a hosszú szünetek', kozepes: 'Közepes', eros: 'Erős: a rövid szüneteket is' },
    felirat: 'Felirat hozzáadása',
    tisztit: '🎧 Hang tisztítása', tisztitInfo: 'Halkítja a háttérzajt: zúgást, ventilátort, utcazajt.',
    nyelv: 'A beszélt nyelv', nyelvOpt: { auto: 'Felismerés automatikusan', en: 'Angol', hu: 'Magyar', es: 'Spanyol' },
    stilus: 'A felirat stílusa', stilusOpt: { klasszikus: 'Klasszikus', doboz: 'Dobozos', nagy: 'Nagy' }, stilusPelda: 'Helló világ',
    start: 'Indítás',
    modellInfo: 'Az első feliratozáskor kb. {mb} MB töltődik le (a beszédfelismerő modell). Wi-Fi ajánlott.',
    haladCim: 'A videód készül',
    fazis: {
      hang: 'Hang beolvasása…',
      csend: 'Szünetek keresése…',
      tisztit: 'Hang tisztítása…',
      modell: 'A beszédfelismerő modell letöltése (csak az első alkalommal)…',
      felirat: 'Felirat írása…',
      render: 'A videó elkészítése…'
    },
    s3: 'Nézd át a videót',
    elonezet: 'Előnézet', play: 'Lejátszás', pause: 'Megállítás', pozicio: 'Pozíció a videóban',
    szavakH: 'Felirat', szavakTip: 'Koppints egy szóra, ha ki akarod javítani. Ha kitörlöd a szót, kikerül a feliratból.',
    szoSzerk: 'Szó szerkesztése',
    vagasokH: 'Vágások', vagasInfo: '{n} szünet kivágva · {a} → {b}', nincsVagas: 'Ebben a videóban nincs kivágható szünet.',
    tartsd: 'Szünet megtartása', vagdKi: 'Kivágás újra',
    frissit: 'A videó frissítése…', kesz: 'A videód kész.',
    letolt: 'MP4 letöltése', srt: 'Felirat (.srt)', megoszt: 'Megosztás',
    nincsMegoszt: 'A posztoláshoz töltsd le a videót, és a galériából vagy a fájlok közül töltsd fel.',
    ai: 'A feliratot MI készíti — letöltés előtt ellenőrizd.',
    ujra: 'Újrakezdés',
    hibak: {
      hosszu: 'Ez a videó hosszabb 3 percnél. Válassz egy rövidebbet.',
      nagy: 'Ez a fájl nagyobb 300 MB-nál. Válassz egy kisebbet.',
      nemVideo: 'Ezt a fájlt nem tudtuk videóként beolvasni. Próbálkozz egy MP4 vagy MOV fájllal.',
      kodek: 'A böngésződ nem tudja beolvasni ennek a videónak a formátumát (kodekjét). Mentsd el vagy exportáld MP4 (H.264) formátumban, aztán próbáld újra.',
      nincsBeszed: 'Nem találtunk beszédet, ezért nincs felirat. A szüneteket így is kivágtuk, a videót letöltheted.',
      nincsHang: 'Ebben a videóban nincs hang, ezért nincs mit vágni vagy feliratozni. Letöltheted így is.',
      nincsFelirat: 'A felirat most nem érhető el (a beszédfelismerő modell nem töltődött be). A videót felirat nélkül vágtuk ki.',
      tisztitHiba: 'A hangtisztítás ezen az eszközön nem sikerült, ezért a videó megtartotta az eredeti hangot.',
      hiba: 'Hiba történt a videó készítése közben. Próbáld újra, vagy válassz egy rövidebb részletet.',
      nincsElonezet: 'A böngésződ nem tudja lejátszani ezt a fájlt az előnézetben, de a videód ettől még elkészül.'
    },
    hiany: 'A böngésződ nem tud videót szerkeszteni. Nyisd meg az oldalt Chrome-ban vagy Safariban: koppints a ⋯ → Megnyitás böngészőben pontra.',
    inApp: 'Ezt az oldalt egy alkalmazáson belül nyitottad meg, ahol a kész videó mentése nem mindig működik. A legjobb, ha a böngésződben nyitod meg: koppints a ⋯ vagy ⋮ menüre, majd a „Megnyitás böngészőben” (vagy „Megnyitás Chrome-ban” / „Megnyitás Safariban”) pontra.',
    inAppTovabb: 'Kipróbálom itt is',
    betoltesHiba: 'A videószerkesztő nem töltődött be. Töltsd újra az oldalt, vagy nyisd meg Chrome-ban vagy Safariban.',
    lic: 'Az itt használt nyílt forráskódú részek:'
  },
  muhely: {
    name: 'Kreátor-műhely', emoji: '🎬', menu: 'Videókészítés',
    card: 'Kilenc egyszerű lépés az ötlettől a kész videóig, beépített, ingyenes videó- és fotószerkesztővel.',
    title: 'Kreátor-műhely: 9 lépés az ötlettől a kész videóig',
    meta: 'Kilenc lépés az ötlettől a kész videóig: ötlet, felvétel, hang, vágás, felirat, álló formátum, narráció, MI-jelölés és posztolás — gyakorlati tippekkel.',
    h1: 'Kreátor-műhely: az ötlettől a kész videóig',
    lead: 'Akár telefonnal, akár kamerával forgatsz, ez a kilenc lépés végigvezet az ötlettől a posztolásig. Mindegyikhez rövid, gyakorlati tippet kapsz, néhányhoz pedig ingyenes, beépített eszközt is.',
    szerk: { cim: 'Szerkeszd itt a videódat vagy a fotódat', szoveg: 'Válassz egy fájlt, koppints arra, amit szeretnél, és töltsd le a kész változatot. Ingyenes, nem kell telepíteni semmit, és a fájlod nem hagyja el az eszközödet.',
      foto: 'Fotón: a háttér kivétele, tárgyak eltüntetése' },
    lepesCim: 'A kilenc lépés',
    vagoBtn: 'Megnyitom a szerkesztőt', pbBtn: 'Megnyitom a Promptépítőt', tisztitBtn: 'Kipróbálom a hangtisztítást', cimkeBtn: 'Megnézem, kell-e MI-címke',
    lepesek: [
      { ikon: '💡', cim: 'Indulj egyetlen ötlettel', link: 'pb',
        szoveg: 'Válassz egy ötletet egyetlen videóhoz. Írd le néhány rövid mondatban, amit hangosan is el tudsz mondani, és a lényeggel kezdj. Ha segítség kell a forgatókönyvhöz, a Promptépítő a nyers ötletedből világos kérést formál egy MI-asszisztensnek.' },
      { ikon: '🎥', cim: 'Forgass jó fényben',
        szoveg: 'Olyan helyen forgass, ahol a fény lágy és egyenletes, lehetőleg előtted van, nem a hátad mögött. Tartsd stabilan a kamerát, az arcod vagy a bemutatott tárgy pedig legyen jól bent a képben. Ha elhibázol egy mondatot, tarts egy kis szünetet, és mondd újra, mert a szünetet utána könnyű kivágni. Ha a kép mégis túl sötét lett, a szerkesztő Fény és szín eszközével világosíthatsz rajta.' },
      { ikon: '🎧', cim: 'Tartsd tisztán a hangot', link: 'tisztit',
        szoveg: 'A jó hang fontosabb az éles képnél. Válassz csendes helyiséget, kapcsold ki a ventilátort, a tévét és mindent, ami zümmög, a mikrofont pedig tartsd közel a szádhoz. Vegyél fel tíz másodpercet, és hallgasd meg fejhallgatóval, mielőtt a többit felveszed. Ha mégis marad háttérzaj, a szerkesztő le tudja halkítani.' },
      { ikon: '✂️', cim: 'Vágd ki a csendeket', link: 'vago',
        szoveg: 'A hosszú szünetek lassúvá teszik a videót, és ezeket a legkönnyebb kivágni. A szerkesztő megkeresi a néma szakaszokat, és kivágja őket helyetted — ha szeretnéd, bármelyik szünetet megtarthatod. Kezdd az enyhe beállítással, és csak akkor válts erősebbre, ha a videó még mindig vontatott.' },
      { ikon: '💬', cim: 'Tegyél rá feliratot', link: 'vago',
        szoveg: 'A felirat megkönnyíti a beszéd követését, különösen annak, aki hang nélkül nézi a videót. A szerkesztő MI-vel írja meg, és bármelyik szót kijavíthatod, ha rákoppintasz. Olvasd át egyszer, mert a neveket és a ritka szavakat könnyű eltéveszteni.' },
      { ikon: '📱', cim: 'Állítsd álló formátumba',
        szoveg: 'Tartsd álló helyzetben a kamerát, hogy a kép magas legyen. A fontos részt, például az arcodat vagy a bemutatott tárgyat, tartsd a kép közepe táján. Hagyj egy kis helyet fent és lent, mert a felirat és a képernyőn lévő gombok eltakarhatják a széleket. Ha zavaró, ami mögötted látszik, a szerkesztő el tudja mosni vagy le tudja cserélni az ember mögötti hátteret.' },
      { ikon: '🎙️', cim: 'Mondd rá a narrációt',
        szoveg: 'Ha nem szeretnél kamera előtt beszélni, felvehetsz csak hangot, és ráteheted képekre vagy mozgóképre. Előbb írd meg a szöveget, aztán olvasd fel lassan, csendes helyen. Hagyj rövid szünetet a mondatok között, így könnyebb lesz a vágás. A szerkesztőben saját zenét is tehetsz alá, ha szabad használnod azt a zenét.' },
      { ikon: '🏷️', cim: 'Jelöld őszintén az MI-t', link: 'cimke',
        szoveg: 'Légy őszinte abban, mit csinált az MI a videódban: hangot, képeket, jeleneteket vagy feliratot. A nagy platformok megkövetelhetik az MI-vel készült tartalom jelölését — nézd meg a platform súgóját, mielőtt posztolsz. Egy perc az egész, és megkímél a kellemetlenségektől.' },
      { ikon: '📤', cim: 'Ellenőrizd, aztán posztolj',
        szoveg: 'Az első két másodpercben legyen ott a lényeg. Nézd meg a kész videót egyszer hang nélkül, egyszer hanggal, és ellenőrizd, hogy a felirat jól olvasható. Aztán írj rövid, érthető címet, és posztold, amikor elégedett vagy vele.' }
    ],
    haladok: {
      cim: 'Haladóknak',
      szoveg: 'MI-ügynökökkel akár egy egész videót elkészíthetsz: a forgatókönyvet, a hangot, a képeket és a vágást is, egyetlen ötletből kiindulva. Ez több beállítást kér, mint a fenti lépések, de megmutatja, meddig mehet el a folyamat.'
    }
  },
  szerk: {
    title: 'Videószerkesztő a böngészőben: csendek kivágása, felirat',
    h1: 'Szerkeszd a videódat egyenesen a böngészőben',
    lead: 'Nyiss meg egy videót, aztán az ikonokkal válaszd ki, mit kérsz. Minden ezen az oldalon történik, a videód nem hagyja el a gépedet.',
    meta: 'Szerkeszd a videódat a böngészőben: vágd ki a néma szüneteket, tegyél rá MI-feliratot, halkítsd a háttérzajt, és formáld a hangszínt. A videód nem hagyja el a gépedet.',
    ujFajl: 'Új fájl',
    ujFajlKerdes: 'Új fájllal kezded? Az ezen a videón végzett módosításaid elvesznek.',
    ujFajlIgen: 'Igen, új fájl',
    ujFajlNem: 'Nem, folytatom',
    valassz: 'Videó választása',
    huzd: 'vagy húzd ide a videót',
    sor1: '✂ Csendek kivágása és felirat',
    sor2: '🎧 Zaj halkítása és hangszín',
    sor3: '🔒 Semmi nem töltődik fel',
    rav1: '1 Válaszd ki, mit kérsz (ikonok)',
    rav2: '2 Nézd meg',
    rav3: '3 Töltsd le',
    ravBezar: 'Értem', panelZar: 'A panel bezárása',
    priv: 'A videódat és a zenédet a saját eszközöd dolgozza fel, egyik sem töltődik fel sehova. Az első használatkor a böngésződ letölt egy beszédfelismerő modellt a Hugging Face-ről és a feldolgozó kódot a jsDelivrről; ezek a szolgáltatások — mint minden meglátogatott weboldal — látják az IP-címedet.',   // a /privacy kártyája, amint a szerkesztő él (website/build.js); addig a priv.p
    // 12-25, a user: „lehessen látni, melyik van bekapcsolva” — az ikon csak megnyitja az eszközt, ezt a panel ki is írja
    allas: { be: 'Be van kapcsolva.', ki: 'Most ki van kapcsolva. Válassz fent, és bekapcsol.', zene: 'Most ki van kapcsolva. Válassz egy zenét, és bekapcsol.' },
    sugo: 'Súgó',
    sugoSzoveg: '1 Add hozzá a videódat. 2 Az ikonokkal kapcsold be, amit kérsz. 3 Töltsd le az eredményt. Minden a gépeden marad.',
    letolt: 'Letöltés',
    varj: 'Várj, készül… {p}%',
    keszul: 'Készül… {p}%',
    megoszt: 'Megosztás',
    srtLetolt: 'Csak a felirat letöltése (.srt)',
    elotte: 'Tartsd nyomva, és az eredetit látod',
    vissza: 'Visszavonás',
    elore: 'Visszavont lépés újra',
    // teljes nézet (12-21, user: „látná a videóját … teljes képen is, mint egy rendes szerkesztőben”): ✕ kilépés, ⤢ vissza, ⛶ teljes képernyő
    teljesKi: 'Vissza az oldalra',
    teljesBe: 'Teljes nézet',
    teljesKep: 'Teljes képernyő', teljesKepKi: 'Kilépés a teljes képernyőből', tekero: 'Hely a videóban',
    play: 'Lejátszás',
    pause: 'Megállítás',
    mitKersz: 'Az ikonokkal válaszd ki, mit kérsz.',
    allapotKesz: 'Kész',
    eloHang: 'Az előnézet hangja most eltér attól, amit beállítottál. A letöltött videó a beállított hangot kapja.',
    hangJelzes: {
      nincs: 'Ebben a videóban nincs hang, ezért nincs kivágható csend és feliratozható beszéd. A többi eszköz működik.',
      nemOlvas: 'A böngésződ nem tudja beolvasni ennek a videónak a hangját. A videót így is szerkesztheted, de a kész fájlban nem lesz benne az eredeti hang.',
      nemMentheto: 'Ez a böngésző nem tudja elmenteni a videó hangját, ezért a kész videó néma.'
    },
    serult: {
      egy: 'Sérült rész: {l}.', tobb: 'Sérült részek: {l}.', meg: '{l} és még {n}',
      gomb: 'Sérült rész kivágása', gombok: 'Sérült részek kivágása', tipp: 'Ott a kép megáll, vagy csend van. A kivágás visszavonható.',
      hianyos: 'Ez a fájl hiányos: {a}-ig van meg belőle.'
    },
    csendInfo: '{n} rész kivágva · {a} → {b}', csakCsend: 'Csak csendes rész maradt, ezért ebből nem vágunk ki semmit.',
    ido: { video: 'Videó', hang: 'Hang', poz: 'Pozíció a videóban', kivagva: '{a}–{b} kivágva — koppints, ha maradjon', megtartva: '{a}–{b} megtartva — koppints, ha mégis kivágnád' },
    csik: {
      csoport: 'Vágás és sorrend', reszek: 'A videó részei', darab: '{n}. rész, {h}',
      nagyitas: 'Az idősáv nagyítása', nagyit: 'Nagyítás', kicsinyit: 'Kicsinyítés',
      vag: 'Vágás itt', duplaz: 'Duplázás', torol: 'Törlés', balra: 'Előrébb', jobbra: 'Hátrébb',
      kesz: 'Kész hossz: {a}', keszCsend: 'Kész hossz: {a} (a kivágott csendekkel együtt {b})',
      tippVag: 'Vidd a piros vonalat a jó helyre, aztán vágj.', tippEger: 'Húzd a részeket a kívánt sorrendbe.', tippUjj: 'Tartsd nyomva a részt, aztán húzd a helyére.',
      kivagvaKijelol: '{a}–{b} kivágva — koppints, hogy kijelöld a részt', megtartvaKijelol: '{a}–{b} megtartva — koppints, hogy kijelöld a részt',
      csendTipp: 'Ha egy csendet megtartanál: koppints a részre, aztán a csíkos sávra.',
      billentyu: 'Enter: kijelölés, Alt + balra vagy jobbra nyíl: áthelyezés, Delete: törlés.'
    },
    ki: 'Ki',
    eszk: {
      csend: {
        nev: 'Csendek',
        magyaraz: 'Kivágja a néma szüneteket, hogy a videó lendületesebb legyen.',
        opc: { ki: 'Ki', enyhe: 'Enyhe', kozepes: 'Közepes', eros: 'Erős' }
      },
      felirat: {
        nev: 'Felirat',
        magyaraz: 'Szövegként ráírja a videóra, ami elhangzik. MI készíti, ezért olvasd át.',
        opc: { ki: 'Ki', beegetve: 'Beleégetve', srt: 'Csak .srt fájl' },
        opcRovid: {"beegetve":"Beleégetve","srt":".srt"},   // az eszközlista keskeny jelvényén
        nincsBeszed: "Nem találtunk beszédet, ezért nincs felirat. A videót így is letöltheted.",
        meret: 'Első alkalommal kb. {mb} MB-ot tölt le, utána gyorsabb. A videód nem megy sehova.',
        ful: { szoveg: 'Szöveg', kinezet: 'Kinézet', nyelv: 'Nyelv' },
        uresMondat: 'Még nincs felirat.',
        mondatTipp: 'Koppints egy mondatra, ha kijavítanád. Ha kitörlöd a szövegét, kimarad a feliratból.',
        mondatSzerk: 'Mondat javítása',
        hiba: 'A felirat most nem készült el. Válaszd ki újra a felirat módját, ha megpróbálnád még egyszer, vagy a „Ki”-t, ha felirat nélkül is jó.',
        hely: { lent: 'Lent', kozep: 'Középen', fent: 'Fent' }
      },
      zaj: {
        nev: 'Zajszűrés', rovid: 'Zaj',
        magyaraz: 'Halkítja a háttérzajt: zúgást, ventilátort, utcazajt.',
        opc: { ki: 'Ki', be: 'Be' },
        hiba: "A zajszűrés most nem sikerült, ezért az eredeti hang maradt. Koppints újra a „Be” gombra, ha megpróbálnád még egyszer.",
        eredeti: '▶ Eredeti hang',
        szurve: '▶ Szűrt hang',
        hallgatHiba: 'A részletet most nem sikerült lejátszani. Koppints újra a gombra, ha megpróbálnád még egyszer.'
      },
      eq: {
        nev: 'Hangszín', rovid: 'Hangszín',
        magyaraz: 'Tisztábbá vagy mélyebbé teszi a hangot. Magad is beállíthatod.',
        opc: { ki: 'Ki', tiszta: 'Tisztább beszéd', mely: 'Mélyebb hang', sajat: 'Saját' }, opcRovid: { sajat: 'Saját' },
        savNev: ['Mély', 'Mély-közép', 'Közép', 'Magas-közép', 'Magas'],
        sajatTipp: 'Húzd följebb a csúszkát, ha erősíteni szeretnéd a hang azon részét, vagy lejjebb, ha halkítani.',
        hibaHiba: 'A hangszínt nem sikerült alkalmazni, ezért a videó hangszín nélkül készült el.'
      },
      zene: {
        nev: 'Zene',
        magyaraz: 'Saját zenét tesz a videód alá.',
        opc: { ki: 'Ki', be: 'Be' },
        valassz: 'Zene kiválasztása',
        huzd: 'vagy húzd ide a fájlt.',
        korlat: 'Legfeljebb {perc} perc és {mb} MB.',
        tolt: 'A zene megnyitása…',
        hibaKorlat: 'Ez a zene túl hosszú vagy túl nagy. Válassz legfeljebb {perc} perces és {mb} MB-os fájlt.',
        hibaDekod: 'Ezt a fájlt nem sikerült zeneként megnyitni. Próbáld MP3- vagy M4A-fájllal.',
        csere: 'Csere',
        torol: 'Eltávolítás',
        ablak: 'A dal melyik része szóljon',
        resz: 'Ez a rész szól: {a}–{b}',
        tipp: 'Húzd arrébb a kijelölt részt, vagy hallgasd meg a dalt, és a jó helyen koppints az „Innen kezdődjön” gombra.',
        hallgat: 'Meghallgatom',
        leall: 'Megállítom',
        innen: 'Innen kezdődjön',
        videoHangero: 'Videó hangja',
        hangero: 'Zene hangereje',
        csakZene: 'Csak a zene',
        ismetles: 'Ismétlés',
        ismetlesTipp: 'A kiválasztott résztől a zene nem tart ki a videó végéig. Az ismétlés onnan újraindítja.',
        eqCim: 'Zene hangszíne',
        eqOpc: { ki: 'Ki', halk: 'Halkabb mély', elenk: 'Élénkebb', sajat: 'Saját' },
        hibaKesz: 'A zene kimaradt a kész videóból. A Zene eszköznél koppints a „Be” gombra, és újrapróbáljuk.',
        jog: 'Csak olyan zenét használj, amihez jogod van.',
        hatastalan: 'Most csak a zene szól, ezért ennek nincs hatása. Ha mégis kell, a Zene eszköznél kapcsold ki a „Csak a zene” gombot.'
      },
      kep: {
        nev: 'Fény és szín', rovid: 'Fény',   // 12-25, a user: a „Kép” nem mondja meg, mire való
        magyaraz: 'Világosabbá, élesebbé vagy színesebbé teszi a videódat.',
        opc: { ki: 'Ki', auto: 'Automatikus', sajat: 'Saját' },
        fenyero: 'Fényerő',
        elesseg: 'Élesség',
        kontraszt: 'Kontraszt',
        szinek: 'Színek',
        alap: '↺ Alaphelyzet',
        tipp: 'Az egész videóra érvényes. Ha a videó melletti ◫ gombot nyomva tartod, az eredeti képet látod.',
        meri: 'A kép vizsgálata…',
        nincsMit: 'A kép így is jó, ezért nem változott semmi. Kézzel azért állíthatsz rajta.',
        hibaAuto: 'Most nem sikerült megvizsgálni a képet. Állítsd be a csúszkákkal, vagy koppints újra az „Automatikus” gombra.',
        hibaKesz: 'A képet nem sikerült kijavítani, ezért a videó nem készült el. Próbáld újra, vagy kapcsold ki a Fény és szín eszközt.',
        nincs: 'Ebben a böngészőben a képjavítás nem érhető el.'
      }
    },
    inAppLetolt: 'Ha nem töltődik le: ⋯ → Megnyitás Chrome-ban.'
  },
  // 🖼 háttércsere a videón: csak a VIDEO_HATTER_BE mögött kerül a lapra (szerkeszto-oldal.js szerkSzoveg → szerk.eszk.hatter)
  videoHatter: {
    nev: 'Háttér', rovid: 'Háttér',
    ki: 'Ki', elmosas: 'Elmosás', szin: 'Szín', kep: 'Saját kép',
    ero: 'Az elmosás erőssége',
    szinek: ['Fehér', 'Fekete', 'Türkiz', 'Bézs', 'Sárga', 'Világoskék'],
    sajatSzin: 'Másik szín',
    valassz: 'Háttérkép választása', mas: 'Másik kép választása',
    leiras: 'Lecseréli azt, ami a videódban az ember mögött van. Csak emberrel működik jól. A kézben tartott tárgy eltűnhet.',
    letolt: 'Első alkalommal 4–19 MB-ot tölt le (telefonon általában 4-et), utána gyorsabban indul.',
    toltes: 'Letöltés… {x}%',
    indul: 'A háttércsere előkészítése…',
    nincsEmber: 'Itt nem találtam embert, ezért csak az új háttér látszik.',
    hiba: 'A háttércsere nem indult el. Nézd meg az internetkapcsolatot, aztán koppints újra a választásodra.',
    hibaKesz: 'Nem sikerült lecserélni a hátteret, ezért a videó nem készült el. Próbáld újra, vagy kapcsold ki a Háttér eszközt.',
    nincsGpu: 'Ebben a böngészőben a háttércsere nem érhető el.',
    rosszKep: 'Ezt a képet nem lehet megnyitni. Próbáld JPG vagy PNG fájllal.',
    lassu: 'Kb. {n} perc, hagyd nyitva ezt a lapot.',
    jeloles: 'A hátteret MI-vel cserélted le. Ha a videó valódi emberről vagy eseményről szól, írd oda a posztodhoz, hogy a háttér nem valódi.',
    priv: 'A videó háttércseréje is a saját eszközödön fut; amikor először használod, az MI-modellje a saját oldalunkról töltődik le.',
    igeret: 'A videó háttércseréje is letölti az MI-modelljét, amikor először használod: ez a saját oldalunkról érkezik.'
  },
  priv: {
    h: 'Videóvágó',
    p: 'A videódat a saját eszközöd dolgozza fel, és soha nem töltődik fel sehova. Az első használatkor a böngésződ letölt egy beszédfelismerő modellt a Hugging Face-ről és a feldolgozó kódot a jsDelivrről; ezek a szolgáltatások — mint minden meglátogatott weboldal — látják az IP-címedet.'
  }
};

const ES = {
  beta: 'Versión de prueba · en desarrollo',
  vago: {
    name: 'Cortador de vídeo', emoji: '✂️',
    title: 'Cortador de vídeo: quita los silencios y añade subtítulos',
    h1: 'Quita los silencios. Añade subtítulos. Directamente en tu navegador.',
    lead: 'Elige un vídeo y la herramienta recorta las pausas y escribe los subtítulos por ti. Corrige cualquier palabra y descarga el MP4 terminado.',
    meta: 'Cortador de vídeo gratuito que funciona en tu navegador: quita las pausas en silencio, añade subtítulos con IA a tu vídeo y descarga el MP4. Tu vídeo nunca sale de tu dispositivo.',
    badge: 'Tu vídeo nunca sale de tu dispositivo',
    promise: 'Tu vídeo nunca sale de tu dispositivo.',
    promiseTail: 'Todo ocurre en esta página. Lo único que se descarga es el modelo de reconocimiento de voz (desde Hugging Face) y su código de procesamiento (desde jsDelivr), y solo la primera vez que añades subtítulos.',
    nyelvAlap: 'es',
    back: 'Taller para creadores',
    tov: '¿Editas un vídeo? Prueba nuestro editor gratuito de vídeo y foto',
    minta: { elotte: 'Antes', utana: 'Después', pelda: '¡Hola y bienvenidos!' },
    s1: 'Elige tu vídeo', pick: 'Elegir un vídeo',
    limits: 'Hasta 3 minutos y 300 MB. Los MP4 y MOV del teléfono funcionan bien.',
    s2: 'Elige tus ajustes',
    ero: '¿Cuánto cortar?',
    eroOpt: { enyhe: 'Suave: solo las pausas largas', kozepes: 'Medio', eros: 'Fuerte: también las pausas cortas' },
    felirat: 'Añadir subtítulos',
    tisztit: '🎧 Limpiar el audio', tisztitInfo: 'Reduce el ruido de fondo: zumbidos, ventiladores y ruido de la calle.',
    nyelv: 'Idioma que hablas', nyelvOpt: { auto: 'Detectar automáticamente', en: 'Inglés', hu: 'Húngaro', es: 'Español' },
    stilus: 'Estilo de los subtítulos', stilusOpt: { klasszikus: 'Clásico', doboz: 'Caja', nagy: 'Grande' }, stilusPelda: 'Hola mundo',
    start: 'Empezar',
    modellInfo: 'La primera vez que añades subtítulos se descargan unos {mb} MB (el modelo de voz). Se recomienda usar Wi-Fi.',
    haladCim: 'Preparando tu vídeo',
    fazis: {
      hang: 'Leyendo el audio…',
      csend: 'Buscando pausas…',
      tisztit: 'Limpiando el audio…',
      modell: 'Descargando el modelo de voz (solo la primera vez)…',
      felirat: 'Escribiendo los subtítulos…',
      render: 'Creando tu vídeo…'
    },
    s3: 'Revisa tu vídeo',
    elonezet: 'Vista previa', play: 'Reproducir', pause: 'Pausar', pozicio: 'Posición en el vídeo',
    szavakH: 'Subtítulos', szavakTip: 'Toca una palabra para corregirla. Borra una palabra para quitarla de los subtítulos.',
    szoSzerk: 'Editar esta palabra',
    vagasokH: 'Cortes', vagasInfo: '{n} pausas cortadas · {a} → {b}', nincsVagas: 'En este vídeo no hay pausas que cortar.',
    tartsd: 'Conservar esta pausa', vagdKi: 'Volver a cortarla',
    frissit: 'Actualizando tu vídeo…', kesz: 'Tu vídeo está listo.',
    letolt: 'Descargar MP4', srt: 'Subtítulos (.srt)', megoszt: 'Compartir',
    nincsMegoszt: 'Para publicarlo, descarga el vídeo y súbelo desde tu galería o tus archivos.',
    ai: 'Los subtítulos los crea una IA: revísalos antes de descargar.',
    ujra: 'Empezar de nuevo',
    hibak: {
      hosszu: 'Este vídeo dura más de 3 minutos. Elige uno más corto.',
      nagy: 'Este archivo pesa más de 300 MB. Elige uno más pequeño.',
      nemVideo: 'No hemos podido leer este archivo como vídeo. Prueba con un MP4 o MOV.',
      kodek: 'Tu navegador no puede leer el formato (códec) de este vídeo. Guárdalo o expórtalo como MP4 (H.264) y vuelve a intentarlo.',
      nincsBeszed: 'No hemos encontrado voz, así que no hay subtítulos. Las pausas se han cortado igualmente y puedes descargar el vídeo.',
      nincsHang: 'Este vídeo no tiene sonido, así que no hay nada que cortar ni subtitular. Aun así, puedes descargarlo.',
      nincsFelirat: 'Los subtítulos no están disponibles ahora (no se pudo cargar el modelo de voz). Tu vídeo se ha cortado sin subtítulos.',
      tisztitHiba: 'La limpieza del audio no funcionó en este dispositivo, así que tu vídeo conserva el sonido original.',
      hiba: 'Algo salió mal al crear el vídeo. Inténtalo de nuevo o prueba con un clip más corto.',
      nincsElonezet: 'Tu navegador no puede reproducir este archivo en la vista previa, pero tu vídeo se creará igualmente.'
    },
    hiany: 'Tu navegador no puede editar vídeo. Abre esta página en Chrome o Safari: toca ⋯ → Abrir en el navegador.',
    inApp: 'Abriste esta página dentro de una aplicación, donde es posible que no se pueda guardar el vídeo terminado. Para un mejor resultado, ábrela en tu navegador: toca el menú ⋯ o ⋮ y luego «Abrir en el navegador» (o «Abrir en Chrome» / «Abrir en Safari»).',
    inAppTovabb: 'Probar aquí de todos modos',
    betoltesHiba: 'No se pudo cargar el editor de vídeo. Recarga la página o ábrela en Chrome o Safari.',
    lic: 'Partes de código abierto que se usan aquí:'
  },
  muhely: {
    name: 'Taller para creadores', emoji: '🎬', menu: 'Crear vídeos',
    card: 'Nueve pasos sencillos de la idea al vídeo terminado, con un editor gratuito de vídeo y foto incluido.',
    title: 'Taller para creadores: 9 pasos de la idea al vídeo terminado',
    meta: 'Nueve pasos de la idea al vídeo terminado: idea, grabación, sonido, corte, subtítulos, formato vertical, locución, aviso de IA y publicación, con consejos prácticos.',
    h1: 'Taller para creadores: de la idea al vídeo terminado',
    lead: 'Ya sea que grabes con el teléfono o con una cámara, estos nueve pasos te acompañan desde la primera idea hasta la publicación. Cada uno trae consejos breves y prácticos, y algunos incluyen una herramienta gratuita integrada.',
    szerk: { cim: 'Edita aquí tu vídeo o tu foto', szoveg: 'Elige un archivo, toca lo que quieras hacer y descarga el resultado. Es gratis, no hay que instalar nada y tu archivo nunca sale de tu dispositivo.',
      foto: 'Con una foto: quita el fondo o elimina un objeto' },
    lepesCim: 'Los nueve pasos',
    vagoBtn: 'Abrir el editor', pbBtn: 'Abrir el Creador de prompts', tisztitBtn: 'Probar la limpieza del audio', cimkeBtn: 'Comprobar si necesito etiqueta de IA',
    lepesek: [
      { ikon: '💡', cim: 'Empieza con una sola idea', link: 'pb',
        szoveg: 'Elige una idea para un solo vídeo. Escríbela en unas frases cortas que puedas decir en voz alta, con lo más importante primero. Si quieres ayuda con el guion, el Creador de prompts convierte una idea sin pulir en una petición clara para un asistente de IA.' },
      { ikon: '🎥', cim: 'Graba con buena luz',
        szoveg: 'Graba donde la luz sea suave y pareja, mejor si la luz queda delante de ti y no detrás. Mantén la cámara firme y tu cara o el objeto bien dentro del encuadre. Si te equivocas, haz una pausa breve y repite la frase, porque las pausas son fáciles de cortar después. Si la imagen queda demasiado oscura, puedes aclararla con la herramienta Luz y color del editor.' },
      { ikon: '🎧', cim: 'Cuida el sonido', link: 'tisztit',
        szoveg: 'Un buen sonido importa más que una imagen nítida. Elige una sala tranquila, apaga ventiladores, televisores y todo lo que zumbe, y mantén el micrófono cerca de la boca. Graba diez segundos y escúchalos con auriculares antes de grabar el resto. Si aun así queda ruido de fondo, el editor puede reducirlo.' },
      { ikon: '✂️', cim: 'Quita los silencios', link: 'vago',
        szoveg: 'Las pausas largas hacen que un vídeo parezca lento, y son lo más fácil de quitar. El editor encuentra los tramos en silencio y los corta por ti, y puedes conservar la pausa que quieras. Empieza con el ajuste suave y súbelo solo si el vídeo sigue arrastrándose.' },
      { ikon: '💬', cim: 'Añade subtítulos', link: 'vago',
        szoveg: 'Los subtítulos hacen más fácil seguir lo que dices, sobre todo a quien ve el vídeo sin sonido. El editor los escribe con IA y puedes corregir cualquier palabra tocándola. Léelos una vez, porque los nombres y las palabras poco comunes se confunden con facilidad.' },
      { ikon: '📱', cim: 'Encuádralo en vertical',
        szoveg: 'Sujeta la cámara en vertical para que la imagen sea alta. Mantén lo importante, como tu cara o el objeto que enseñas, cerca del centro. Deja un poco de espacio arriba y abajo, porque los subtítulos y los botones de la pantalla pueden tapar los bordes. Si distrae lo que se ve detrás de ti, el editor puede desenfocar o cambiar el fondo detrás de una persona.' },
      { ikon: '🎙️', cim: 'Graba una locución',
        szoveg: 'Si prefieres no hablar a cámara, puedes grabar solo tu voz y ponerla sobre imágenes o vídeo. Escribe primero el texto y léelo despacio en un lugar tranquilo. Deja una pausa corta entre frases, así el montaje resulta más fácil. En el editor también puedes poner tu propia música de fondo, siempre que tengas permiso para usarla.' },
      { ikon: '🏷️', cim: 'Avisa del uso de IA', link: 'cimke',
        szoveg: 'Cuenta con honestidad lo que hizo la IA en tu vídeo: la voz, las imágenes, las escenas o los subtítulos. Las grandes plataformas pueden exigir que se señale el contenido creado con IA: consulta la ayuda de la plataforma antes de publicar. Solo lleva un minuto y te evita problemas.' },
      { ikon: '📤', cim: 'Revísalo y publícalo',
        szoveg: 'Haz que lo más importante llegue en los dos primeros segundos. Mira el vídeo terminado una vez sin sonido y otra con sonido, y comprueba que los subtítulos se leen bien. Después escribe un título breve y claro y publícalo cuando estés conforme.' }
    ],
    haladok: {
      cim: 'Para usuarios avanzados',
      szoveg: 'Con agentes de IA se puede producir un vídeo entero: el guion, la voz, las imágenes y el montaje, a partir de una sola idea. Requiere más preparación que los pasos de arriba, pero muestra hasta dónde puede llegar el proceso.'
    }
  },
  szerk: {
    title: 'Editor de vídeo en tu navegador: quita silencios y añade subtítulos',
    h1: 'Edita tu vídeo directamente en tu navegador',
    lead: 'Elige un vídeo y, con los iconos, escoge lo que quieres. Todo ocurre en esta página y tu vídeo nunca sale de tu dispositivo.',
    meta: 'Edita un vídeo en tu navegador: quita las pausas en silencio, añade subtítulos con IA, baja el ruido de fondo y ajusta el tono del sonido. Tu vídeo nunca sale de tu dispositivo.',
    ujFajl: 'Archivo nuevo',
    ujFajlKerdes: '¿Empezar con un archivo nuevo? Los cambios que hiciste en este vídeo se perderán.',
    ujFajlIgen: 'Sí, archivo nuevo',
    ujFajlNem: 'No, seguir editando',
    valassz: 'Elegir un vídeo',
    huzd: 'o arrastra un vídeo aquí',
    sor1: '✂ Quita silencios y añade subtítulos',
    sor2: '🎧 Baja el ruido y ajusta el sonido',
    sor3: '🔒 No se sube nada',
    rav1: '1 Elige lo que quieres (iconos)',
    rav2: '2 Míralo',
    rav3: '3 Descárgalo',
    ravBezar: 'Entendido', panelZar: 'Cerrar este panel',
    priv: 'Tu vídeo y tu música se procesan en tu propio dispositivo y nunca se suben. La primera vez que lo usas, tu navegador descarga un modelo de reconocimiento de voz desde Hugging Face y el código de procesamiento desde jsDelivr; como cualquier sitio web que visitas, estos servicios pueden ver tu dirección IP.',   // a /privacy kártyája, amint a szerkesztő él (website/build.js); addig a priv.p
    allas: { be: 'Está activado.', ki: 'Está desactivado. Elige una opción arriba para activarlo.', zene: 'Está desactivado. Elige una canción para activarlo.' },
    sugo: 'Ayuda',
    sugoSzoveg: '1 Añade tu vídeo. 2 Activa lo que quieras con los iconos. 3 Descarga el resultado. Todo se queda en tu dispositivo.',
    letolt: 'Descargar',
    varj: 'Espera… {p}%',
    keszul: 'Creando… {p}%',
    megoszt: 'Compartir',
    srtLetolt: 'Solo los subtítulos (.srt)',
    elotte: 'Mantén presionado para ver el original',
    vissza: 'Deshacer',
    elore: 'Rehacer',
    // teljes nézet (12-21, user: „látná a videóját … teljes képen is, mint egy rendes szerkesztőben”): ✕ kilépés, ⤢ vissza, ⛶ teljes képernyő
    teljesKi: 'Volver a la página',
    teljesBe: 'Vista completa',
    teljesKep: 'Pantalla completa', teljesKepKi: 'Salir de pantalla completa', tekero: 'Posición en el vídeo',
    play: 'Reproducir',
    pause: 'Pausar',
    mitKersz: 'Elige lo que quieres con los iconos.',
    allapotKesz: 'Listo',
    eloHang: 'Ahora mismo la vista previa suena diferente. El vídeo descargado tendrá el sonido que elegiste.',
    hangJelzes: {
      nincs: 'Este vídeo no tiene sonido, así que no hay silencios que cortar ni voz que subtitular. Las demás herramientas funcionan.',
      nemOlvas: 'Tu navegador no puede leer el sonido de este vídeo. Puedes editarlo igualmente, pero el archivo final no tendrá el sonido original.',
      nemMentheto: 'Este navegador no puede guardar el sonido del vídeo, así que el vídeo final no tiene sonido.'
    },
    serult: {
      egy: 'Parte dañada: {l}.', tobb: 'Partes dañadas: {l}.', meg: '{l} y {n} más',
      gomb: 'Cortar la parte dañada', gombok: 'Cortar las partes dañadas', tipp: 'Ahí la imagen se detiene o el sonido se corta. Puedes deshacer el corte.',
      hianyos: 'Este archivo está incompleto: solo llega hasta {a}.'
    },
    csendInfo: '{n} partes cortadas · {a} → {b}', csakCsend: 'Solo queda silencio, así que no se corta nada.',
    ido: { video: 'Imagen', hang: 'Sonido', poz: 'Posición en el vídeo', kivagva: '{a}–{b} cortado: toca para conservarlo', megtartva: '{a}–{b} conservado: toca para cortarlo' },
    csik: {
      csoport: 'Cortar y ordenar', reszek: 'Partes del vídeo', darab: 'Parte {n}, {h}',
      nagyitas: 'Zoom de la línea de tiempo', nagyit: 'Acercar', kicsinyit: 'Alejar',
      vag: 'Cortar', duplaz: 'Duplicar', torol: 'Eliminar', balra: 'Adelantar', jobbra: 'Atrasar',
      kesz: 'Duración final: {a}', keszCsend: 'Duración final: {a} ({b} contando los silencios)',
      tippVag: 'Lleva la línea roja al punto y corta.', tippEger: 'Arrastra las partes para ordenarlas.', tippUjj: 'Mantén presionada una parte y arrástrala a su sitio.',
      kivagvaKijelol: '{a}–{b} cortado: toca para seleccionar la parte', megtartvaKijelol: '{a}–{b} conservado: toca para seleccionar la parte',
      csendTipp: 'Para conservar un silencio, toca primero su parte y luego la franja rayada.',
      billentyu: 'Intro: seleccionar, Alt + flecha izquierda o derecha: mover, Supr: eliminar.'
    },
    ki: 'Desactivado',
    eszk: {
      csend: {
        nev: 'Silencios',
        magyaraz: 'Corta las pausas en silencio para que tu vídeo avance con más ritmo.',
        opc: { ki: 'Desactivado', enyhe: 'Suave', kozepes: 'Medio', eros: 'Fuerte' }
      },
      felirat: {
        nev: 'Subtítulos',
        magyaraz: 'Escribe sobre tu vídeo lo que se dice. Los crea una IA, así que léelos con calma.',
        opc: { ki: 'Desactivado', beegetve: 'Incrustados en el vídeo', srt: 'Solo un archivo .srt' },
        opcRovid: {"beegetve":"En el vídeo","srt":".srt"},   // az eszközlista keskeny jelvényén
        nincsBeszed: "No hemos encontrado voz, así que no hay subtítulos. Aun así, puedes descargar el vídeo.",
        meret: 'La primera vez se descargan unos {mb} MB y después va más rápido. Tu vídeo no sale de tu dispositivo.',
        ful: { szoveg: 'Texto', kinezet: 'Aspecto', nyelv: 'Idioma' },
        uresMondat: 'Todavía no hay subtítulos.',
        mondatTipp: 'Toca una frase para corregirla. Si borras su texto, no aparecerá en los subtítulos.',
        mondatSzerk: 'Corregir la frase',
        hiba: 'Esta vez no se pudieron crear los subtítulos. Vuelve a elegir la opción de subtítulos para intentarlo de nuevo, o «Desactivado» si no los necesitas.',
        hely: { lent: 'Abajo', kozep: 'En el centro', fent: 'Arriba' }
      },
      zaj: {
        nev: 'Filtro de ruido', rovid: 'Ruido',
        magyaraz: 'Reduce el ruido de fondo: zumbidos, ventiladores y ruido de la calle.',
        opc: { ki: 'Desactivado', be: 'Activado' },
        hiba: "La reducción de ruido no ha funcionado esta vez, así que se mantiene el sonido original. Toca «Activado» para volver a intentarlo.",
        eredeti: '▶ Oír el original',
        szurve: '▶ Oír el filtrado',
        hallgatHiba: 'Esta vez no se pudo reproducir el fragmento. Toca el botón otra vez para volver a intentarlo.'
      },
      eq: {
        nev: 'Tono del sonido', rovid: 'Tono',
        magyaraz: 'Hace el sonido más claro o más grave. También puedes ajustarlo tú.',
        opc: { ki: 'Desactivado', tiszta: 'Voz más clara', mely: 'Voz más grave', sajat: 'Personalizado' },
        opcRovid: { sajat: 'Propio' },
        savNev: ['Graves', 'Medios-graves', 'Medios', 'Medios-agudos', 'Agudos'],
        sajatTipp: 'Sube el control deslizante para realzar esa parte del sonido, o bájalo para reducirla.',
        hibaHiba: 'No se pudo aplicar el tono del sonido, así que tu vídeo se exportó sin él.'
      },
      zene: {
        nev: 'Música',
        magyaraz: 'Pone tu propia música de fondo en el vídeo.',
        opc: { ki: 'Desactivado', be: 'Activado' },
        valassz: 'Elegir música',
        huzd: 'o arrastra el archivo aquí.',
        korlat: 'Hasta {perc} minutos y {mb} MB.',
        tolt: 'Abriendo la música…',
        hibaKorlat: 'Esta música es demasiado larga o pesada. Elige un archivo de hasta {perc} minutos y {mb} MB.',
        hibaDekod: 'No se pudo abrir este archivo como música. Prueba con un archivo MP3 o M4A.',
        csere: 'Cambiar',
        torol: 'Quitar',
        ablak: 'Qué parte de la canción suena',
        resz: 'Suena esta parte: {a}–{b}',
        tipp: 'Arrastra la parte marcada, o escucha la canción y toca «Empezar aquí» en el momento justo.',
        hallgat: 'Escuchar',
        leall: 'Parar',
        innen: 'Empezar aquí',
        videoHangero: 'Sonido del vídeo',
        hangero: 'Volumen de la música',
        csakZene: 'Solo la música',
        ismetles: 'Repetir',
        ismetlesTipp: 'Desde la parte elegida, la música termina antes que tu vídeo. Al repetirla, vuelve a empezar desde ahí.',
        eqCim: 'Tono de la música',
        eqOpc: { ki: 'Desactivado', halk: 'Menos graves', elenk: 'Más viva', sajat: 'Personalizado' },
        hibaKesz: 'La música quedó fuera del vídeo final. Toca «Activado» en la herramienta Música para volver a intentarlo.',
        jog: 'Usa solo música para la que tengas derechos.',
        hatastalan: 'Ahora solo suena la música, así que esto no tiene efecto. Si lo necesitas, desactiva «Solo la música» en la herramienta Música.'
      },
      kep: {
        nev: 'Luz y color', rovid: 'Luz',
        magyaraz: 'Hace que tu vídeo se vea más claro, nítido o colorido.',
        opc: { ki: 'Desactivado', auto: 'Automático', sajat: 'Personalizado' },
        fenyero: 'Brillo',
        elesseg: 'Nitidez',
        kontraszt: 'Contraste',
        szinek: 'Colores',
        alap: '↺ Restablecer',
        tipp: 'Se aplica a todo el vídeo. Mantén presionado el botón ◫ junto al vídeo para compararlo con el original.',
        meri: 'Revisando la imagen…',
        nincsMit: 'La imagen ya se ve bien, así que no cambió nada. Aun así, puedes ajustarla tú.',
        hibaAuto: 'Esta vez no se pudo revisar la imagen. Usa los controles deslizantes o toca «Automático» otra vez.',
        hibaKesz: 'No se pudo ajustar la imagen, así que el vídeo no está listo. Inténtalo de nuevo o desactiva la herramienta Luz y color.',
        nincs: 'Los ajustes de imagen no están disponibles en este navegador.'
      }
    },
    inAppLetolt: 'Si no se descarga: ⋯ → Abrir en Chrome.'
  },
  // 🖼 háttércsere a videón: csak a VIDEO_HATTER_BE mögött kerül a lapra (szerkeszto-oldal.js szerkSzoveg → szerk.eszk.hatter)
  videoHatter: {
    nev: 'Fondo', rovid: 'Fondo',
    ki: 'No', elmosas: 'Desenfoque', szin: 'Color', kep: 'Mi imagen',
    ero: 'Intensidad del desenfoque',
    szinek: ['Blanco', 'Negro', 'Turquesa', 'Beige', 'Amarillo', 'Azul claro'],
    sajatSzin: 'Otro color',
    valassz: 'Elegir una imagen de fondo', mas: 'Elegir otra imagen',
    leiras: 'Cambia lo que hay detrás de la persona en tu vídeo. Solo funciona bien con personas. Un objeto que tengas en la mano puede desaparecer.',
    letolt: 'La primera vez descarga entre 4 y 19 MB (en el móvil suelen ser 4). Después se abre más rápido.',
    toltes: 'Descargando… {x} %',
    indul: 'Preparando el cambio de fondo…',
    nincsEmber: 'Aquí no se ha encontrado a ninguna persona, así que solo se ve el fondo nuevo.',
    hiba: 'El cambio de fondo no ha podido iniciarse. Revisa tu conexión y vuelve a tocar tu opción.',
    hibaKesz: 'No se ha podido cambiar el fondo, así que el vídeo no está listo. Inténtalo otra vez o desactiva la herramienta Fondo.',
    nincsGpu: 'El cambio de fondo no está disponible en este navegador.',
    rosszKep: 'No se puede abrir esta imagen. Prueba con un archivo JPG o PNG.',
    lassu: 'Unos {n} min. Deja esta página abierta.',
    jeloles: 'Has cambiado el fondo con IA. Si el vídeo muestra a una persona o un hecho real, indica en tu publicación que el fondo no es real.',
    priv: 'El cambio de fondo de los vídeos también funciona en tu dispositivo; la primera vez que lo usas, su modelo de IA se descarga desde nuestro propio sitio web.',
    igeret: 'El cambio de fondo de los vídeos también descarga su modelo de IA la primera vez que lo usas, desde nuestro propio sitio web.'
  },
  priv: {
    h: 'Cortador de vídeo',
    p: 'Tu vídeo se procesa en tu propio dispositivo y nunca se sube. La primera vez que lo usas, tu navegador descarga un modelo de reconocimiento de voz desde Hugging Face y el código de procesamiento desde jsDelivr; como cualquier sitio web que visitas, estos servicios pueden ver tu dirección IP.'
  }
};

export const VAGO_SZ = { en: EN, hu: HU, es: ES };

/** A megjelenítés nyelvének szövegei (ismeretlen nyelvre angol). */
export function vagoSzoveg(lang) {
  return VAGO_SZ[lang] || VAGO_SZ.en;
}
