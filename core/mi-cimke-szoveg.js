// ===================================================================
// 🏷️ „KELL-E MI-CÍMKE?” SEGÍTŐ — szövegek + ítélet-tábla (2026-12-08)
// ===================================================================
//
// MIÉRT VAN: a user 12-08: „a mi címke kikapcsolható legyen az mehet. Csináld!” — a Kreátor-műhely
// 8. lépése („Jelöld őszintén az MI-t”) eddig csak annyit mondott: „nézd meg a platform súgóját”.
// A Meta 2026-12-02 óta a jelöletlen, valósághű MI-tartalmat kiveheti az ajánlásokból (a forgalmunk
// ~82%-a Facebook). Terv: docs/superpowers/specs/2026-12-08-mi-cimke-segito-design.md
//
// ⚠️ MINDEN ÍTÉLET A HIVATALOS FORRÁSBÓL JÖN (12-08-án gépileg olvasva, user-jóváhagyott források):
//   YouTube: support.google.com/youtube/answer/14328491 — „kell” és „nem kell” példalista
//   TikTok:  tiktok.com/creator-academy/en/article/ai-generated-content-label — „kell” / „nem kell” + lépések
//   Meta:    about.fb.com/news/2024/04/… (2026-12-02-i frissítés) — „photorealistic images and videos,
//            as well as realistic-sounding audio”; LÉPÉSSORT NEM AD (a facebook.com/help és a
//            help.instagram.com gépnek üres JS-héj) → a lap ezt KIMONDJA, gombnevet nem találgatunk.
// Amit a forrás nem mond ki, az ❔ („kerdeses”), nem „valószínűleg”. Szabályváltozásnál: ITELET +
// az indok mindhárom nyelven + ELLENORIZVE.
//
// NYELV: hu = tegező; es = semleges spanyol (tú), ¿¡; en = amerikai. A hu/es szövegben nincs angol
// mondat — a platform angol felületi szavai idézőjelben, „angol felületen” jelzéssel (a lokalizált
// felület szavait nem ismerjük, nem találgatjuk). Ár, összehasonlítás, „lájkolj” NINCS.
// ===================================================================

/** Az utolsó kézi egyeztetés a hivatalos oldalakkal (ISO). A lap is mutatja. */
// 12-28: mindhárom oldal újraolvasva, ítélet NEM változott (TikTok „Last updated: Sep 26, 2026”, csak böngészőben olvasható,
// curl-lel üres JS-héj). Pótolva: TikTok — magánszemély képmása beleegyezés nélkül címkével sem engedett.
export const ELLENORIZVE = '2026-12-28';

export const PLATFORMOK = ['meta', 'tiktok', 'youtube'];
export const HELYZETEK = ['arc', 'jelenet', 'hang', 'zene', 'sajathang', 'narrator', 'rajz', 'szerk', 'segit'];

/** helyzet → platform → 'igen' | 'nem' | 'kerdeses' (a forrás szerint; lásd fent). */
export const ITELET = {
  arc:       { meta: 'igen',     tiktok: 'igen',     youtube: 'igen' },
  jelenet:   { meta: 'igen',     tiktok: 'igen',     youtube: 'igen' },
  hang:      { meta: 'igen',     tiktok: 'igen',     youtube: 'igen' },
  zene:      { meta: 'kerdeses', tiktok: 'kerdeses', youtube: 'igen' },
  sajathang: { meta: 'kerdeses', tiktok: 'kerdeses', youtube: 'nem' },
  narrator:  { meta: 'kerdeses', tiktok: 'nem',      youtube: 'kerdeses' },
  rajz:      { meta: 'nem',      tiktok: 'nem',      youtube: 'nem' },
  szerk:     { meta: 'nem',      tiktok: 'nem',      youtube: 'nem' },
  segit:     { meta: 'nem',      tiktok: 'nem',      youtube: 'nem' }
};

export const FORRASOK = {
  meta: 'https://about.fb.com/news/2024/04/metas-approach-to-labeling-ai-generated-content-and-manipulated-media/',
  tiktok: 'https://www.tiktok.com/creator-academy/en/article/ai-generated-content-label',
  youtube: 'https://support.google.com/youtube/answer/14328491?hl=en'
};

const EN = {
  beta: 'Beta · still in development',
  name: 'AI Label Check', emoji: '🏷️',
  title: 'Do I Need an AI Label? Facebook, Instagram, TikTok and YouTube',
  meta: 'Pick what AI did in your post and see, for Facebook and Instagram, TikTok and YouTube at once, whether you need to label it, how to do it and what happens if you skip it — from each platform’s official rules.',
  badge: 'From the platforms’ official rules',
  h1: 'Do I need an AI label?',
  lead: 'Pick what AI did in your post. You’ll see right away whether Facebook and Instagram, TikTok and YouTube expect a label, how to add it and what happens if you skip it.',
  back: 'Creator Workshop',
  s1: 'What did AI do in your post?',
  s2: 'What the platforms say',
  valassz: 'Pick one option above to see the answer for all three platforms.',
  helyzet: {
    arc: 'A real person seems to say or do something they didn’t, or a face is swapped',
    jelenet: 'A realistic scene, place or event that didn’t happen, or a person or object added or removed',
    hang: 'A realistic voice that sounds like a real person (not you)',
    zene: 'AI-made music',
    sajathang: 'My own voice, cloned for a voice-over or dub',
    narrator: 'A generic AI narrator voice (nobody’s real voice)',
    rajz: 'Cartoon, anime or clearly unreal images or video',
    szerk: 'Small edits: color, light, crop, filters, sharpening, sound cleanup',
    segit: 'AI helped with the idea, script, title or captions'
  },
  platform: { meta: 'Facebook & Instagram', tiktok: 'TikTok', youtube: 'YouTube' },
  itelet: { igen: 'Label it', nem: 'No label needed', kerdeses: 'Not spelled out' },
  ok: {
    arc: {
      meta: 'Meta asks people to disclose realistic AI content: photorealistic images and videos, and realistic-sounding audio.',
      tiktok: 'TikTok requires disclosure when a face is replaced with someone else’s, or when AI makes it look like someone said something they didn’t. A label isn’t enough for a private person: TikTok doesn’t allow AI content that shows them without their consent.',
      youtube: 'YouTube requires disclosure when AI makes a real person appear to say or do something they didn’t do.'
    },
    jelenet: {
      meta: 'Meta asks people to disclose realistic AI content: photorealistic images and videos, and realistic-sounding audio.',
      tiktok: 'TikTok requires disclosure for realistic-looking people or scenes, and when a background, object or person is added or removed in a misleading way.',
      youtube: 'YouTube requires disclosure when you alter footage of a real event or place, or generate a realistic scene that didn’t actually happen.'
    },
    hang: {
      meta: 'Meta asks people to disclose realistic-sounding AI audio.',
      tiktok: 'TikTok requires disclosure when AI-generated audio mimics the voice of a real person.',
      youtube: 'YouTube requires disclosure when AI makes a real person appear to say something they didn’t say.'
    },
    zene: {
      meta: 'Meta’s rule covers realistic-sounding audio, but its page doesn’t mention music on its own.',
      tiktok: 'TikTok’s page doesn’t mention music. Its rule is about realistic people and scenes, and about voices of real people.',
      youtube: 'YouTube requires disclosure when AI creates music that is the main focus of the video, and lists AI-generated music as an example.'
    },
    sajathang: {
      meta: 'Meta asks for a label on realistic-sounding AI audio. Its page doesn’t say whether your own cloned voice counts.',
      tiktok: 'TikTok’s page doesn’t mention cloning your own voice. It only says a generic text-to-speech voice is fine when it isn’t the recognizable voice of a known person.',
      youtube: 'YouTube lists cloning your own voice for voice-overs or dubs as something you don’t need to disclose.'
    },
    narrator: {
      meta: 'Meta asks for a label on realistic-sounding AI audio. Its page doesn’t say whether a generic narrator voice counts.',
      tiktok: 'TikTok says generic text-to-speech narration doesn’t need disclosure, as long as it isn’t the recognizable voice of a known person.',
      youtube: 'YouTube’s page doesn’t list a generic narrator voice. It asks for disclosure when content seems realistic and AI changed it in a meaningful way.'
    },
    rajz: {
      meta: 'Meta’s rule is about realistic content. Its systems can still add an “AI info” label on their own when they detect AI.',
      tiktok: 'TikTok says artistic styles, like anime, don’t need disclosure.',
      youtube: 'YouTube doesn’t require disclosure for content that isn’t realistic, such as someone riding a unicorn through a fantasy world.'
    },
    szerk: {
      meta: 'Meta’s rule is about content created with AI. If its systems detect that AI only edited a post, the “AI info” label goes into the post’s menu.',
      tiktok: 'TikTok says small edits like color correction, reframing or cropping don’t need disclosure.',
      youtube: 'YouTube lists beauty filters, color and lighting filters, background blur, sharpening, upscaling and voice or audio repair as edits you don’t need to disclose.'
    },
    segit: {
      meta: 'Meta’s rule covers images, video and audio made with AI, not text you write with AI’s help.',
      tiktok: 'TikTok’s rule is about images, video and audio made or changed by AI, not your ideas or script.',
      youtube: 'YouTube lists AI help with an outline, script, title, captions or ideas as production help you don’t need to disclose.'
    }
  },
  hogyanCim: 'How to label it',
  hogyan: {
    meta: 'Use Meta’s AI label when you share the post. Meta’s public pages don’t list the exact taps, so we don’t guess them here.',
    tiktok: 'Video: tap “Add post +”, record or upload, tap “Next”, then “More options” and turn on “AI-generated content”. Photo: tap “Add post +”, then “Post settings”, and turn the same setting on. You can’t change or remove the label after posting.',
    youtube: 'In YouTube Studio, start an upload. In the “Attributes” section, under “AI use”, tap “Yes”.'
  },
  haCim: 'If you skip it',
  ha: {
    meta: 'Since December 2, 2026, unlabeled realistic AI content, and in some cases the profile posting it, can be kept out of recommendations on Facebook and Instagram. You get a notice that your reach is limited. To fix it, label the post as made with AI, or request a review if you think Meta made a mistake.',
    tiktok: 'TikTok may take down AI-generated content that isn’t labeled. TikTok says the label itself won’t affect your video’s reach as long as the video follows its Community Guidelines.',
    youtube: 'Creators who keep skipping it may get a label added by YouTube or other penalties, up to removing the video or suspension from the YouTube Partner Program. YouTube says the label alone won’t limit a video’s audience or its ability to earn money.'
  },
  forras: 'Official source',
  tipp: 'Not sure? Label it. YouTube and TikTok both say the label on its own doesn’t reduce reach.',
  ellenorizve: d => `Checked against the platforms’ official pages on ${d}. These rules change often, so open the official source before you post. This is general information, not legal advice.`,
  datum: 'en-US',
  lapCim: 'Your post',
  masik: 'Pick something else',
};

const HU = {
  beta: 'Próbaverzió · fejlesztés alatt',
  name: 'MI-címke ellenőrző', emoji: '🏷️',
  title: 'Kell-e MI-címke? Facebook, Instagram, TikTok és YouTube',
  meta: 'Válaszd ki, mit csinált az MI a posztodban, és egyszerre látod a Facebookra és Instagramra, a TikTokra és a YouTube-ra: kell-e címke, hogyan teheted fel, és mi történik, ha kihagyod — a platformok hivatalos szabályai alapján.',
  badge: 'A platformok hivatalos szabályaiból',
  h1: 'Kell-e MI-címke?',
  lead: 'Válaszd ki, mit csinált az MI a posztodban. Azonnal látod, hogy a Facebook és az Instagram, a TikTok és a YouTube vár-e címkét, hogyan teheted fel, és mi történik, ha kihagyod.',
  back: 'Kreátor-műhely',
  s1: 'Mit csinált az MI a posztodban?',
  s2: 'Mit mondanak a platformok?',
  valassz: 'Válassz fent egy lehetőséget, és mindhárom platform válaszát látod.',
  helyzet: {
    arc: 'Egy valódi ember olyat mond vagy tesz, amit nem, vagy kicserélt arc',
    jelenet: 'Valósághű jelenet, hely vagy esemény, ami nem történt meg, vagy hozzáadott, eltüntetett ember vagy tárgy',
    hang: 'Valósághű hang, ami egy valódi emberére hasonlít (nem a tiéd)',
    zene: 'MI-vel készült zene',
    sajathang: 'A saját hangom, klónozva narrációhoz vagy szinkronhoz',
    narrator: 'Általános MI-narrátorhang (senki valódi hangja)',
    rajz: 'Rajzfilmes, animés vagy egyértelműen nem valós kép vagy videó',
    szerk: 'Apró szerkesztés: szín, fény, vágás, szűrő, élesítés, hangtisztítás',
    segit: 'Az MI az ötletben, a szövegben, a címben vagy a feliratban segített'
  },
  platform: { meta: 'Facebook és Instagram', tiktok: 'TikTok', youtube: 'YouTube' },
  itelet: { igen: 'Kell címke', nem: 'Nem kell címke', kerdeses: 'Nincs kimondva' },
  ok: {
    arc: {
      meta: 'A Meta kéri, hogy jelöld a valósághű MI-tartalmat: a fotószerű képeket és videókat, és a valósághű hangot.',
      tiktok: 'A TikTok megköveteli a jelölést, ha egy arcot valaki máséra cseréltél, vagy ha az MI miatt úgy tűnik, valaki olyat mondott, amit nem. Magánszemélynél a címke nem elég: a TikTok nem engedi, hogy a beleegyezése nélkül szerepeljen MI-tartalomban.',
      youtube: 'A YouTube megköveteli a jelölést, ha az MI miatt úgy tűnik, hogy egy valódi ember olyat mond vagy tesz, amit nem.'
    },
    jelenet: {
      meta: 'A Meta kéri, hogy jelöld a valósághű MI-tartalmat: a fotószerű képeket és videókat, és a valósághű hangot.',
      tiktok: 'A TikTok megköveteli a jelölést a valósághű embereknél és jeleneteknél, és akkor is, ha félrevezető módon adtál hozzá vagy tüntettél el hátteret, tárgyat vagy embert.',
      youtube: 'A YouTube megköveteli a jelölést, ha egy valódi esemény vagy hely felvételét módosítod, vagy olyan valósághű jelenetet készítesz, ami nem történt meg.'
    },
    hang: {
      meta: 'A Meta kéri, hogy jelöld a valósághű MI-hangot.',
      tiktok: 'A TikTok megköveteli a jelölést, ha az MI-vel készült hang egy valódi ember hangját utánozza.',
      youtube: 'A YouTube megköveteli a jelölést, ha az MI miatt úgy tűnik, hogy egy valódi ember olyat mond, amit nem mondott.'
    },
    zene: {
      meta: 'A Meta szabálya a valósághű hangra vonatkozik, de a zenét külön nem említi.',
      tiktok: 'A TikTok oldala nem említi a zenét. A szabálya a valósághű emberekről és jelenetekről, és a valódi emberek hangjáról szól.',
      youtube: 'A YouTube megköveteli a jelölést, ha az MI készíti a videó fő témáját adó zenét, és példaként is felsorolja az MI-vel készült zenét.'
    },
    sajathang: {
      meta: 'A Meta címkét kér a valósághű MI-hangra. Az oldala nem mondja meg, hogy a saját, klónozott hangod ide tartozik-e.',
      tiktok: 'A TikTok oldala nem említi a saját hang klónozását. Csak annyit mond, hogy az általános felolvasóhang rendben van, ha nem egy ismert ember felismerhető hangja.',
      youtube: 'A YouTube szerint nem kell jelölnöd, ha a saját hangodat klónozod narrációhoz vagy szinkronhoz.'
    },
    narrator: {
      meta: 'A Meta címkét kér a valósághű MI-hangra. Az oldala nem mondja meg, hogy az általános narrátorhang ide tartozik-e.',
      tiktok: 'A TikTok szerint az általános felolvasóhangot nem kell jelölni, ha nem egy ismert ember felismerhető hangja.',
      youtube: 'A YouTube oldala nem említi az általános narrátorhangot. Akkor kér jelölést, ha a tartalom valósághűnek tűnik, és az MI érdemben megváltoztatta.'
    },
    rajz: {
      meta: 'A Meta szabálya a valósághű tartalomra vonatkozik. A rendszere ettől még magától is feltehet egy „AI info” (angol felületen) címkét, ha MI-t észlel.',
      tiktok: 'A TikTok szerint a művészi stílusokat, például az animét, nem kell jelölni.',
      youtube: 'A YouTube nem kér jelölést a nem valósághű tartalomra, például ha valaki egyszarvún lovagol egy mesevilágban.'
    },
    szerk: {
      meta: 'A Meta szabálya az MI-vel létrehozott tartalomra vonatkozik. Ha a rendszere azt észleli, hogy az MI csak szerkesztette a posztot, az „AI info” (angol felületen) címke a poszt menüjébe kerül.',
      tiktok: 'A TikTok szerint az apró szerkesztéseket, például a színkorrekciót, a képkivágást vagy az átkeretezést nem kell jelölni.',
      youtube: 'A YouTube felsorolja: a szépítő szűrő, a szín- és fényszűrő, a háttér elmosása, az élesítés, a felskálázás és a hangjavítás nem igényel jelölést.'
    },
    segit: {
      meta: 'A Meta szabálya az MI-vel készült képekre, videókra és hangokra vonatkozik, nem az MI segítségével írt szövegre.',
      tiktok: 'A TikTok szabálya az MI-vel készült vagy módosított képekről, videókról és hangokról szól, nem az ötletedről vagy a szövegedről.',
      youtube: 'A YouTube szerint nem kell jelölnöd, ha az MI a vázlatban, a szövegben, a címben, a feliratban vagy az ötletelésben segített.'
    }
  },
  hogyanCim: 'Hogyan jelöld?',
  hogyan: {
    meta: 'Használd a Meta MI-címkéjét, amikor megosztod a posztot. A Meta nyilvános oldalai nem írják le a pontos lépéseket, ezért mi sem találgatjuk.',
    tiktok: 'Videónál koppints az „Add post +” gombra, vedd fel vagy töltsd fel a videót, koppints a „Next”, majd a „More options” pontra, és kapcsold be az „AI-generated content” beállítást. Fotónál az „Add post +” után a „Post settings” alatt kapcsold be ugyanezt (a nevek angol felületen). A címkét posztolás után nem tudod módosítani vagy levenni.',
    youtube: 'A YouTube Studióban kezdj el egy feltöltést. Az „Attributes” részben, az „AI use” alatt koppints a „Yes” lehetőségre (a nevek angol felületen).'
  },
  haCim: 'Ha kihagyod',
  ha: {
    meta: '2026. december 2. óta a jelöletlen, valósághű MI-tartalmat, és néha az azt posztoló profilt is, kiveheti a Facebook és az Instagram az ajánlásokból. Értesítést kapsz, hogy korlátozták az elérésedet. Megoldás: jelöld a posztot MI-vel készültnek, vagy kérj felülvizsgálatot, ha szerinted a Meta tévedett.',
    tiktok: 'A TikTok eltávolíthatja a jelöletlen MI-tartalmat. A TikTok szerint maga a címke nem csökkenti a videód elérését, ha a videó betartja a közösségi irányelveket.',
    youtube: 'Aki rendszeresen kihagyja, annál a YouTube maga teheti fel a címkét, vagy más büntetést adhat, akár a videó eltávolítását vagy a YouTube Partnerprogramból való felfüggesztést. A YouTube szerint maga a címke nem szűkíti a videó közönségét, és nem befolyásolja, hogy pénzt kereshess vele.'
  },
  forras: 'Hivatalos forrás',
  tipp: 'Nem vagy biztos benne? Jelöld. A YouTube és a TikTok is azt mondja, hogy maga a címke nem csökkenti az elérést.',
  ellenorizve: d => `A platformok hivatalos oldalaival egyeztetve: ${String(d).replace(/.$/, '')}. Ezek a szabályok gyakran változnak, ezért posztolás előtt nyisd meg a hivatalos forrást. Ez általános tájékoztatás, nem jogi tanács.`,
  datum: 'hu-HU',
  lapCim: 'A posztod',
  masik: 'Másikat választok',
};

const ES = {
  beta: 'Versión de prueba · en desarrollo',
  name: 'Comprobador de etiqueta de IA', emoji: '🏷️',
  title: '¿Necesito una etiqueta de IA? Facebook, Instagram, TikTok y YouTube',
  meta: 'Elige qué hizo la IA en tu publicación y ve a la vez, para Facebook e Instagram, TikTok y YouTube, si debes etiquetarla, cómo hacerlo y qué pasa si no lo haces, según las normas oficiales de cada plataforma.',
  badge: 'Según las normas oficiales de las plataformas',
  h1: '¿Necesito una etiqueta de IA?',
  lead: 'Elige qué hizo la IA en tu publicación. Verás al instante si Facebook e Instagram, TikTok y YouTube esperan una etiqueta, cómo añadirla y qué pasa si no lo haces.',
  back: 'Taller para creadores',
  s1: '¿Qué hizo la IA en tu publicación?',
  s2: 'Lo que dicen las plataformas',
  valassz: 'Elige una opción arriba para ver la respuesta de las tres plataformas.',
  helyzet: {
    arc: 'Una persona real parece decir o hacer algo que no hizo, o se cambió una cara',
    jelenet: 'Una escena, un lugar o un suceso realista que no ocurrió, o se añadió o quitó una persona u objeto',
    hang: 'Una voz realista que suena como una persona real (no tú)',
    zene: 'Música hecha con IA',
    sajathang: 'Mi propia voz, clonada para una narración o un doblaje',
    narrator: 'Una voz de narrador de IA genérica (no es la voz de nadie)',
    rajz: 'Imágenes o vídeos de dibujos animados, anime o claramente irreales',
    szerk: 'Retoques pequeños: color, luz, recorte, filtros, nitidez, limpieza de sonido',
    segit: 'La IA ayudó con la idea, el guion, el título o los subtítulos'
  },
  platform: { meta: 'Facebook e Instagram', tiktok: 'TikTok', youtube: 'YouTube' },
  itelet: { igen: 'Etiquétalo', nem: 'No hace falta etiqueta', kerdeses: 'No lo dice claro' },
  ok: {
    arc: {
      meta: 'Meta pide indicar el contenido de IA realista: imágenes y vídeos fotorrealistas y audio que suena real.',
      tiktok: 'TikTok exige indicarlo cuando se cambia una cara por la de otra persona o cuando la IA hace parecer que alguien dijo algo que no dijo. Con una persona particular, la etiqueta no basta: TikTok no permite contenido de IA que la muestre sin su consentimiento.',
      youtube: 'YouTube exige indicarlo cuando la IA hace parecer que una persona real dice o hace algo que no hizo.'
    },
    jelenet: {
      meta: 'Meta pide indicar el contenido de IA realista: imágenes y vídeos fotorrealistas y audio que suena real.',
      tiktok: 'TikTok exige indicarlo con personas o escenas de aspecto realista, y cuando se añade o se quita un fondo, un objeto o una persona de forma engañosa.',
      youtube: 'YouTube exige indicarlo cuando modificas imágenes de un suceso o lugar real, o creas una escena realista que no ocurrió.'
    },
    hang: {
      meta: 'Meta pide indicar el audio de IA que suena real.',
      tiktok: 'TikTok exige indicarlo cuando el audio hecho con IA imita la voz de una persona real.',
      youtube: 'YouTube exige indicarlo cuando la IA hace parecer que una persona real dice algo que no dijo.'
    },
    zene: {
      meta: 'La norma de Meta cubre el audio que suena real, pero su página no menciona la música por separado.',
      tiktok: 'La página de TikTok no menciona la música. Su norma trata de personas y escenas realistas y de voces de personas reales.',
      youtube: 'YouTube exige indicarlo cuando la IA crea la música principal del vídeo, y pone la música hecha con IA como ejemplo.'
    },
    sajathang: {
      meta: 'Meta pide etiquetar el audio de IA que suena real. Su página no dice si tu propia voz clonada cuenta.',
      tiktok: 'La página de TikTok no menciona clonar tu propia voz. Solo dice que una voz genérica de texto a voz está bien si no es la voz reconocible de una persona conocida.',
      youtube: 'YouTube dice que no hace falta indicarlo si clonas tu propia voz para narraciones o doblajes.'
    },
    narrator: {
      meta: 'Meta pide etiquetar el audio de IA que suena real. Su página no dice si una voz de narrador genérica cuenta.',
      tiktok: 'TikTok dice que la narración genérica de texto a voz no necesita indicarse, siempre que no sea la voz reconocible de una persona conocida.',
      youtube: 'La página de YouTube no menciona una voz de narrador genérica. Pide indicarlo cuando el contenido parece real y la IA lo cambió de forma importante.'
    },
    rajz: {
      meta: 'La norma de Meta trata del contenido realista. Aun así, sus sistemas pueden añadir por su cuenta una etiqueta «AI info» (en la interfaz en inglés) si detectan IA.',
      tiktok: 'TikTok dice que los estilos artísticos, como el anime, no necesitan indicarse.',
      youtube: 'YouTube no pide indicarlo en contenido que no es realista, como alguien montando un unicornio en un mundo de fantasía.'
    },
    szerk: {
      meta: 'La norma de Meta trata del contenido creado con IA. Si sus sistemas detectan que la IA solo editó una publicación, la etiqueta «AI info» (en la interfaz en inglés) pasa al menú de la publicación.',
      tiktok: 'TikTok dice que los retoques pequeños, como corregir el color, reencuadrar o recortar, no necesitan indicarse.',
      youtube: 'YouTube enumera los filtros de belleza, los filtros de color y luz, el desenfoque del fondo, la nitidez, el reescalado y la reparación de voz o audio como retoques que no hace falta indicar.'
    },
    segit: {
      meta: 'La norma de Meta cubre imágenes, vídeos y audio hechos con IA, no el texto que escribes con su ayuda.',
      tiktok: 'La norma de TikTok trata de imágenes, vídeos y audio hechos o cambiados con IA, no de tus ideas ni de tu guion.',
      youtube: 'YouTube dice que no hace falta indicarlo si la IA te ayudó con el esquema, el guion, el título, los subtítulos o las ideas.'
    }
  },
  hogyanCim: 'Cómo etiquetarlo',
  hogyan: {
    meta: 'Usa la etiqueta de IA de Meta al compartir la publicación. Las páginas públicas de Meta no detallan los pasos exactos, así que no los adivinamos.',
    tiktok: 'En un vídeo, toca «Add post +», graba o sube el vídeo, toca «Next», luego «More options» y activa «AI-generated content». En una foto, después de «Add post +», activa lo mismo en «Post settings» (los nombres, en la interfaz en inglés). No puedes cambiar ni quitar la etiqueta después de publicar.',
    youtube: 'En YouTube Studio, empieza una subida. En la sección «Attributes», en «AI use», toca «Yes» (los nombres, en la interfaz en inglés).'
  },
  haCim: 'Si no lo haces',
  ha: {
    meta: 'Desde el 2 de diciembre de 2026, Facebook e Instagram pueden dejar fuera de las recomendaciones el contenido de IA realista sin etiquetar y, a veces, el perfil que lo publica. Recibirás un aviso de que tu alcance está limitado. Para arreglarlo, marca la publicación como hecha con IA o pide una revisión si crees que Meta se equivocó.',
    tiktok: 'TikTok puede retirar el contenido de IA sin etiquetar. TikTok dice que la etiqueta en sí no afecta al alcance de tu vídeo si este cumple sus Normas de la Comunidad.',
    youtube: 'Si sigues sin indicarlo, YouTube puede añadir la etiqueta por su cuenta o aplicar otras sanciones, hasta retirar el vídeo o suspenderte del Programa de Socios de YouTube. YouTube dice que la etiqueta sola no limita la audiencia del vídeo ni su capacidad de generar ingresos.'
  },
  forras: 'Fuente oficial',
  tipp: '¿No estás seguro? Etiquétalo. YouTube y TikTok dicen que la etiqueta en sí no reduce el alcance.',
  ellenorizve: d => `Comprobado con las páginas oficiales de las plataformas el ${d}. Estas normas cambian a menudo, así que abre la fuente oficial antes de publicar. Esto es información general, no asesoramiento legal.`,
  datum: 'es-ES',
  lapCim: 'Tu publicación',
  masik: 'Elegir otra opción',
};

export const MI_CIMKE_SZ = { en: EN, hu: HU, es: ES };

/** A megjelenítés nyelvének szövegei (ismeretlen nyelvre angol). */
export function miCimkeSzoveg(lang) {
  return MI_CIMKE_SZ[lang] || MI_CIMKE_SZ.en;
}
