// ===================================================================
// 🎬 VIDEÓVÁGÓ — a felület szövegei (2026-12-05, Task 5)
// ===================================================================
//
// MIÉRT VAN: a user 12-04-én: „csináljunk influenszereknek segítő oldalt MI-vel!” → a böngészős
// videóvágó (csendvágás + MI-felirat) felülete. Az oldal: core/videovago-oldal.js, a vezérlő:
// website/assets/free/vago/vago.js (a szövegeket JSON-ként kapja az oldalból).
// Terv: docs/superpowers/specs/2026-12-04-kreator-muhely-vago-design.md
//
// ÁLLAPOT: Task 5 — az `en` teljes a `vago` és a `priv` részre; a `hu` / `es` az `en` MÁSOLATA,
// a Task 6 cseréli (addig a /hu és /es lap nincs kint: KREATOR_MUHELY_BE = false).
// A `muhely` (Kreátor-műhely, 9 lépés) a Task 6 dolga — itt csak a váz.
//
// SZABÁLY: ár, összehasonlítás, „lájkolj/oszd meg kérés” NINCS. A megosztás-gomb csak lehetőség.
// ===================================================================

const EN = {
  vago: {
    name: 'Video Cutter', emoji: '✂️',
    title: 'Video Cutter: Remove Silences and Add Captions',
    h1: 'Cut the silences. Add captions. Right in your browser.',
    lead: 'Pick a video and the tool trims the pauses and writes the captions for you. Fix any word, then download the finished MP4.',
    meta: 'Free video cutter that runs in your browser: remove silent pauses and add AI captions to your video, then download the MP4. Your video never leaves your device.',
    badge: 'Your video never leaves your device',
    promise: 'Your video never leaves your device.',
    promiseTail: 'Everything happens on this page. The only thing that downloads is the speech-recognition model, and only the first time you add captions.',
    nyelvAlap: 'en',
    back: 'Creator workshop',
    minta: { elotte: 'Before', utana: 'After', pelda: 'Hello and welcome!' },
    s1: 'Choose your video', pick: 'Choose a video',
    limits: 'Up to 3 minutes and 300 MB. MP4 and MOV from your phone work well.',
    s2: 'Choose your settings',
    ero: 'How much to cut',
    eroOpt: { enyhe: 'Gentle: long pauses only', kozepes: 'Medium', eros: 'Strong: short pauses too' },
    felirat: 'Add captions',
    nyelv: 'Language you speak', nyelvOpt: { auto: 'Detect automatically', en: 'English', hu: 'Hungarian', es: 'Spanish' },
    stilus: 'Caption style', stilusOpt: { klasszikus: 'Classic', doboz: 'Box', nagy: 'Big' }, stilusPelda: 'Hello world',
    start: 'Start',
    haladCim: 'Working on your video',
    fazis: {
      hang: 'Reading audio…',
      csend: 'Finding pauses…',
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
      nincsBeszed: "We couldn't find any speech, so there are no captions. The pauses are still cut, and you can download the video.",
      nincsHang: 'This video has no sound, so there is nothing to cut or caption. You can still download it.',
      nincsFelirat: "Captions aren't available right now (the speech model could not be loaded). Your video is cut without captions.",
      hiba: 'Something went wrong while making the video. Please try again, or try a shorter clip.',
      nincsElonezet: "Your browser can't play this file in the preview, but your video will still be made."
    },
    hiany: "Your browser can't edit video. Open this page in Chrome or Safari: tap ⋯ → Open in browser.",
    betoltesHiba: 'The video editor could not be loaded. Reload the page, or open it in Chrome or Safari.',
    lic: 'Open-source parts used here:'
  },
  // A Kreátor-műhely (/creators) szövegei a Task 6 dolga.
  muhely: { h1: '', lead: '', lepesek: [], haladok: { cim: '', szoveg: '' } },
  priv: {
    h: 'Video cutter',
    p: 'Your video is processed on your own device and is never uploaded. The first time you use it, your browser downloads a speech-recognition model from Hugging Face, which can see your IP address, like any website you visit.'
  }
};

const MASOLAT = () => JSON.parse(JSON.stringify(EN));
// Task 5: a hu/es az en másolata — a Task 6 cseréli.
export const VAGO_SZ = { en: EN, hu: MASOLAT(), es: MASOLAT() };

/** A megjelenítés nyelvének szövegei (ismeretlen nyelvre angol). */
export function vagoSzoveg(lang) {
  return VAGO_SZ[lang] || VAGO_SZ.en;
}
