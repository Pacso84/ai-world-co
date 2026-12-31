// core/prompt-library.js — a Prompt-tár (2026-10-16, user: „jó lenne ilyen extrával rendelkezni,
// mint a nagyobb oldalak” → „ezt inkább a trendeknél kéne megnézni”). Ingyenes, hálózat nélküli.
import { varhatoUtmutato } from './elo-cikkszam.js';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { promptokCikkbol, promptTar, promptTarHtml, KIEMELT_MAX, CIKKENKENT_MAX } from './prompt-library.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
console.log('\n🧪 prompt-library');

const MD = `## Step 1 — Open the app
💬 Example: don't type anything yet — just make sure the chat is open and empty.

## Step 2 — Paste the prompt
💬 Example (copy the whole block):

\`\`\`
Look at the attached selfie. Generate a new image of me as a professional
LinkedIn headshot. Keep my face the same.
\`\`\`

## Step 3 — Ask for an email
💬 Example: "Write a polite email asking my manager for a one-hour meeting next week to discuss project updates."

## Step 4 — Give the details
💬 Example: "Theme: dinosaur dig. Budget total $200. Food $80, decor and activities $90, surprises $30."

\`\`\`
Pantry: rice, tomatoes, pesto — a code block WITHOUT the 💬 example line before it
\`\`\`

💬 Example: "Too short to be a prompt."
💬 Example: **"Can you turn these meeting notes into a checklist with three columns: decision, owner, deadline?"**
💬 Example: "Write a polite email asking my manager for a one-hour meeting next week to discuss project updates."
`;

t('🔎 kinyeri a „💬 Example” utáni kódblokkot és a hosszú, idézőjeles példát; a többit nem', () => {
  const p = promptokCikkbol(MD);
  assert.equal(p.length, 3, JSON.stringify(p, null, 1));
  assert.match(p[0], /^Look at the attached selfie\. Generate a new image/);
  assert.ok(p[0].includes('professional LinkedIn headshot'), 'a kódblokk MONDATKÖZI tördelése összefűzve (élő előnézetben „Generate a new / image of me”)');
  assert.ok(!p[0].includes('\n'));
  assert.equal(p[1], 'Write a polite email asking my manager for a one-hour meeting next week to discuss project updates.');
  assert.match(p[2], /^Can you turn these meeting notes/, 'a **kiemelés** és az idézőjel lekerül');
  assert.ok(!p.some(x => /^Theme:/.test(x)), 'a példa-ADAT („Theme: …”) nem prompt');
  assert.ok(!p.some(x => /Pantry/.test(x)), '💬 nélküli kódblokk nem prompt');
  assert.ok(!p.some(x => /don't type/.test(x)), 'az „ne írj semmit” példa nem prompt');
});

t('🔎 hangparancs-előtag (Alexa, …) után is felszólítás vagy kérdés kell; üres bemenet → üres lista', () => {
  assert.deepEqual(promptokCikkbol('💬 Example: "Alexa, what should I wear today if it rains and I have a long walk to the office?"'),
    ['Alexa, what should I wear today if it rains and I have a long walk to the office?']);
  assert.deepEqual(promptokCikkbol('💬 Example: "Alexa, kitchen lights are on the left side of the counter near the window."'), []);
  assert.deepEqual(promptokCikkbol(''), []);
  assert.deepEqual(promptokCikkbol(null), []);
});

t('🔎 10-16 előnézet, 2. kör: kijelentés, kész szöveg, levélfejléc és ÖSSZEHASONLÍTÁS nem kerül a tárba', () => {
  for (const nem of [
    "I'll paste the plan into my calendar as 20-minute events on weekdays, and a 60-minute block on Saturday.",
    'I keep thinking about how he always had the right tool in his truck and a coffee in his hand.',
    'When you described how the marketing team rebuilt the volunteer newsletter last spring, that stayed with me.',
    'From: Amazon Support — Dear customer, your account has been suspended. Click here to verify, please respond.',
    'What does Stripe do, who are its main customers, and how is it different from PayPal and Adyen?',
    'Which is better for a beginner, ChatGPT vs Gemini, if I only want to write short emails each week?'
  ]) assert.deepEqual(promptokCikkbol(`💬 Example: "${nem}"`), [], nem);
  assert.equal(promptokCikkbol('💬 Example: "I\'m uploading a contract. Please don\'t analyze it yet — I\'ll ask my questions one at a time."').length, 1);
  assert.equal(promptokCikkbol('💬 Example: "What types of personal information should I never share with you when I use an AI chat?"').length, 1);
});

t('🔎 10-16 előnézet: az „I have / I\'m …” háttér-mondat KÉRÉS vagy kérdőjel nélkül nem prompt; a felsorolás sorai megmaradnak', () => {
  assert.deepEqual(promptokCikkbol('💬 Example: "I have meetings until 3 p.m., then I\'m picking up the kids. I\'m usually in business casual."'), []);
  assert.equal(promptokCikkbol('💬 Example: "I have some leftover roast pumpkin and spinach in the fridge. What is a quick lunch I can make?"').length, 1);
  assert.equal(promptokCikkbol('💬 Example: "I\'d like to practice a salary conversation. Please play the role of my manager the whole time."').length, 1);
  const lista = promptokCikkbol('💬 Example (copy):\n\n```\nWrite a packing list for a beach weekend with these sections:\n- clothes\n- toiletries\n- snacks for the car\n```');
  assert.equal(lista[0], 'Write a packing list for a beach weekend with these sections:\n- clothes\n- toiletries\n- snacks for the car');
});

const NAP = 864e5, MOST = Date.parse('2026-10-16T12:00:00Z');
const cikk = (slug, korNap, { trend = false, cim = 'How to plan a trip', promptok = 1 } = {}) => ({
  slug, title: cim, titleEn: cim, tool: 'Gemini', trend, publishedAt: new Date(MOST - korNap * NAP).toISOString(),
  md: Array.from({ length: promptok }, (_, i) => `💬 Example: "Write a short packing list for a ${slug} weekend trip, version ${i}, grouped by bag."`).join('\n')
});

t('⭐ kiemelt: a TREND-útmutatók elöl, utána a friss (≤14 nap) — a régi nem; a kiemelt a témák közt nem ismétlődik', () => {
  const tar = promptTar([cikk('regi', 60), cikk('friss', 3), cikk('trend', 1, { trend: true }), cikk('trend-regi', 40, { trend: true })], { now: MOST });
  assert.deepEqual(tar.kiemelt.map(e => e.slug), ['trend', 'trend-regi', 'friss']);
  const temakban = [...tar.temak.flatMap(x => x.lista), ...tar.egyeb].map(e => e.slug);
  assert.deepEqual(temakban, ['regi'], 'a kiemelt nem ismétlődik lent');
  assert.equal(tar.ossz, 4);
  const sokPromptos = promptTar([cikk('t3', 1, { trend: true, promptok: 3 }), cikk('f', 2)], { now: MOST });
  assert.deepEqual(sokPromptos.kiemelt.map(e => e.slug), ['t3', 'f'], '🔴 a kiemelt sorban útmutatónként EGY (előnézet: egy útmutató 3 kártyát foglalt)');
  assert.equal([...sokPromptos.temak.flatMap(x => x.lista), ...sokPromptos.egyeb].filter(e => e.slug === 't3').length, 2, 'a többi a témák közé kerül');
  const folytatas = { ...cikk('fo', 1), md: '💬 Example: "Now give me a stronger version with a clearer opening line and a shorter ending."\n💬 Example: "Write a short packing list for a beach weekend trip, grouped by bag, with snacks."' };
  const k = promptTar([folytatas], { now: MOST }).kiemelt;
  assert.equal(k.length, 1);
  assert.match(k[0].szoveg, /^Write a short packing list/, '🔴 a kirakatba előzmény nélküli folytatás („Now give me…”) került');
});

t('⚖️ útmutatónként legfeljebb CIKKENKENT_MAX prompt, és a kiemelt sor legfeljebb KIEMELT_MAX hosszú; azonos szöveg csak egyszer', () => {
  const tar = promptTar([cikk('sok', 50, { promptok: 7 })], { now: MOST });
  assert.equal(tar.ossz, CIKKENKENT_MAX);
  const sokFriss = Array.from({ length: 20 }, (_, i) => cikk('f' + i, 2));
  assert.equal(promptTar(sokFriss, { now: MOST }).kiemelt.length, KIEMELT_MAX);
  const dupla = { ...cikk('a', 50), md: cikk('x', 50).md }, dupla2 = { ...cikk('b', 50), md: cikk('x', 50).md };
  assert.equal(promptTar([dupla, dupla2], { now: MOST }).ossz, 1, 'két útmutató azonos promptja egyszer');
});

t('🗂️ témák: a core/topics.js szerint (az ANGOL címből), ismeretlen téma → „egyéb”', () => {
  const tar = promptTar([cikk('ut', 50, { cim: 'Plan a weekend trip with Gemini' }), cikk('ism', 50, { cim: 'Zorbify the quux' })], { now: MOST });
  assert.ok(tar.temak.some(x => x.id === 'home' && x.lista[0].slug === 'ut'), JSON.stringify(tar.temak.map(x => x.id)));
  assert.equal(tar.egyeb[0].slug, 'ism');
});

const SZ = { kicker: 'Prompts', cim: 'AI Prompt Library', tag: 'Copy-ready prompts.', kiemeltCim: 'Trending & new', egyebCim: 'More prompts',
  masol: 'Copy', masolva: 'Copied!', utmutato: 'Full guide', db: n => `${n} prompts`, kereses: 'Search prompts…' };

t('🧱 HTML: minden kártyán másolás-gomb, eszköz és link a teljes útmutatóra; a szöveg ESCAPE-elve; a [kitöltendő] kiemelve', () => {
  const tar = promptTar([{ ...cikk('ut', 2), md: '💬 Example: "Write a polite <b>complaint</b> email. Facts: [paste your five facts here]. Keep it under 150 words."' }], { now: MOST });
  const h = promptTarHtml(tar, { sz: SZ, temaNev: id => id, nyelvTipp: '' });
  // 10-20 új megjelenés: ikon + felirat a gombban (a szkript a .pl-copy-l feliratot cseréli)
  assert.match(h, /<button class="pl-copy" type="button" data-copied="Copied!"><svg[^>]*class="pl-copy-i"|<button class="pl-copy" type="button" data-copied="Copied!"><svg class="pl-copy-i"/);
  assert.match(h, /<span class="pl-copy-l">Copy<\/span><\/button>/);
  assert.match(h, /<h3 class="pl-goal"><a href="article\/ut">/, 'a kártya fölött, mire jó (az útmutató címe)');
  assert.match(h, /href="article\/ut"/);
  assert.ok(h.includes('&lt;b&gt;complaint&lt;/b&gt;') && !h.includes('<b>complaint'), 'a prompt HTML-je nem futhat le');
  assert.match(h, /<span class="pl-fill">\[paste your five facts here\]<\/span>/);
  assert.match(h, />1 prompts</);
  assert.equal((h.match(/<script>/g) || []).length, 1, 'egy közös szkript (másolás + keresés)');
  assert.ok(!h.includes('pl-tip'), 'tipp nélkül nincs tipp-sor');
  assert.match(promptTarHtml(tar, { sz: SZ, temaNev: id => id, nyelvTipp: 'Tipp: <x>' }), /<p class="pl-tip">Tipp: &lt;x&gt;<\/p>/);
});

t('📊 VALÓDI útmutatókon: útmutatónként legalább 0,85 prompt (mérve 10-16: 431/428, 10-18: 375/382), és egyik sem példa-adat („Theme: …”, „Pantry: …”)', () => {
  const DIR = join(ROOT, 'content', 'articles');
  const cikkek = readdirSync(DIR).filter(f => f.startsWith('ARTICLE_GUIDE_')).map(f => {
    const j = JSON.parse(readFileSync(join(DIR, f), 'utf-8'));
    return { slug: j._meta?.slug || f, title: 'x', titleEn: 'x', tool: '', trend: !!j._meta?.trend, publishedAt: j._meta?.published_at || '', md: j.article_markdown || '' };
  });
  const tar = promptTar(cikkek, { now: MOST });
  const mind = [...tar.kiemelt, ...tar.temak.flatMap(x => x.lista), ...tar.egyeb];
  const adat = mind.filter(e => /^(Theme|Pantry|Fridge|Freezer|Name|Budget|Me|Facts|Notes|Subject|Date|Day \d+|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Out of)\b[^.\n]{0,24}:/i.test(e.szoveg));
  const kesz = mind.filter(e => /^(thanks|thank you|hi|hello|dear)\b/i.test(e.szoveg));
  console.log(`     ${tar.ossz} prompt ${cikkek.length} útmutatóból · kiemelt ${tar.kiemelt.length}`);
  // ARÁNY, nem darabszám: a napi útmutató-törlés (core/guide-prune.js) a darabszámot csökkenti —
  // a rögzített „≥ 400” 10-18-án így bukott el, pedig a kinyerés ép volt.
  assert.ok(tar.ossz >= 0.85 * cikkek.length, `túl kevés (elromlott a kinyerés?): ${tar.ossz} / ${cikkek.length} útmutató`);
  assert.deepEqual(kesz.map(e => e.szoveg.slice(0, 50)), [], 'kész levél/üdvözlés csúszott át');
  assert.deepEqual(adat.map(e => e.szoveg.slice(0, 50)), [], 'példa-adat csúszott át');
});

t('🔌 build.js: az oldal minden nyelven elkészül, a webhelytérképben van, a lábléc, a „Kezdd itt” és az útmutató-oldal linkel rá', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.match(b, /import \{ promptTar, promptTarHtml \} from '\.\.\/core\/prompt-library\.js';/);
  assert.match(b, /writeFileSync\(join\(outBase, 'prompts\.html'\), buildPromptsPage\(articles, loc\)/, 'a nyelvi ciklusban kell — különben a nyelvváltó halott linkre mutat');
  assert.match(b, /sitemapUrls\.push\(\{ loc: `\$\{SITE\.url\}\$\{lp\}\/prompts`/);
  assert.match(b, /<a href="\$\{LP\}\/prompts">📋 \$\{tr\('plNav'\)\}<\/a>/, 'lábléc-link');
  assert.equal((b.match(/<a href="prompts">📋 \$\{escapeHtml\(tr\('plBanner'\)\)\}<\/a>/g) || []).length, 2, '„Kezdd itt” + útmutató-oldal');
  assert.match(b, /trend: !!data\._meta\?\.trend,/, 'a trend-jelölés nélkül a kiemelt sor csak a frisseket mutatná');
  const ui = b.slice(b.indexOf('const UI_PROMPTS = {'), b.indexOf('for (const l of SITE_LANGS) Object.assign(UI[l], UI_PROMPTS'));
  for (const k of ['plNav', 'plTitle', 'plTag', 'plTrending', 'plMore', 'plCopy', 'plCopied', 'plGuide', 'plCount', 'plSearch', 'plTip', 'plBanner']) {
    assert.equal((ui.match(new RegExp('\\b' + k + ':', 'g')) || []).length, 3, k + ' nincs meg mind a 3 nyelven');
  }
});

t('🎨 stílus: a kártya, a másolás-gomb és a kereső megvan a style.css-ben', () => {
  const css = readFileSync(join(ROOT, 'website', 'assets', 'style.css'), 'utf-8');
  for (const s of ['.pl-card', '.pl-copy', '.pl-search', '.pl-grid', '.pl-fill', '.pl-tip']) assert.ok(css.includes(s + ' {'), s + ' hiányzik');
});

// ===================================================================
// 💬 12-10: AZ ÖSSZES ALAK (user: „a hibák ne csak javítva legyenek, hanem többet ne forduljanak elő!”)
// Minden minta VALÓDI útmutatóból, betűhíven; a régi kinyerő mindegyiknél üres listát adott.
// ===================================================================
{
  const { promptJeloltek, ismeretlenPromptForma, helyiPromptok, forditatlanSor, kepLeiras } = await import('./prompt-library.js');
  const VALODI = {
    // how-to-ask-chatgpt-to-explain-any-ai-news-headline-in-plain-: idézetblokk, ANYAG (hírcím) + KÉRÉS
    hircim: '💬 Example full prompt to paste:\n> Anthropic\'s Claude gets a 1M-token context window with extended thinking mode\n> Explain this headline in plain English, like I\'m not a tech expert. Keep it under 100 words.\n',
    // copilot-office: idézetblokk, első sora az OLVASÓNAK szól
    copilot: '💬 Example:\n> In the Copilot box, type:\n> "Write a three-paragraph project proposal for a new staff wellness initiative, including a suggested timeline and a bulleted list of benefits."\n',
    // how-to-turn-a-selfie-into-a-polaroid-style-portrait-with-a-g: KÉPLEÍRÁS (nem felszólítás)
    polaroid: '💬 Example: *"Polaroid photo of a young woman with shoulder-length wavy hair and a small nose ring, soft half-smile. She is wearing a cream knit sweater and silver hoop earrings. Direct on-camera flash against a dark indoor background, slight red-eye, no fill light. White Polaroid 600 border with a handwritten caption \'spring break \'98\' in blue pen across the bottom. Soft focus, slightly overexposed, faded 90s film colors, square 1:1."*\n',
    // land-your-dream-job-use-ai-for-resumes-and-interviews: BEHÚZOTT kódblokk
    behuzott: '💬 **Example:**\n    ```\n    I’m preparing for an interview for a Customer Service Representative role. Ask me 5 common interview questions for this position, one at a time. After I answer each one, give me specific feedback on how I can improve, being encouraging.\n    ```\n',
    // claude-getting-started: KÖVETKEZŐ sorban dőlt+idézőjeles
    kovetkezo: '💬 Example:\n*"Please summarize the text above into three simple, easy-to-read bullet points. Highlight any action steps I need to take."*\n',
    // use-qwen-to-write-a-short-clear-project-update-email-for-you: JELÖLÉS NÉLKÜLI sor
    sima: '💬 Example:\nTurn these notes into a short project update email to my manager. Keep it under 120 words, friendly-professional tone, one short paragraph for each section (Done, Stuck, Next). No subject line needed.\n\nYou\'ll know it worked when…',
    // ai-meeting-notes: FELSOROLÁS idézőjeles elemmel
    lista: '💬 Example:\n- *"Can you make the action items list shorter and focus only on Dave\'s tasks, ignoring Sarah\'s for now?"*\n'
  };
  t('💬 12-10: mind a 7 valódi alakból kijön a prompt (a régi kinyerő mindegyiknél üres volt)', () => {
    assert.equal(promptokCikkbol(VALODI.hircim)[0], 'Anthropic\'s Claude gets a 1M-token context window with extended thinking mode\nExplain this headline in plain English, like I\'m not a tech expert. Keep it under 100 words.');
    assert.equal(promptokCikkbol(VALODI.copilot)[0], 'Write a three-paragraph project proposal for a new staff wellness initiative, including a suggested timeline and a bulleted list of benefits.', 'az olvasónak szóló sor nem lehet a prompt része');
    assert.match(promptokCikkbol(VALODI.polaroid)[0] || '', /^Polaroid photo of a young woman/);
    assert.match(promptokCikkbol(VALODI.behuzott)[0] || '', /^I’m preparing for an interview/);
    assert.match(promptokCikkbol(VALODI.kovetkezo)[0] || '', /^Please summarize the text above/);
    assert.match(promptokCikkbol(VALODI.sima)[0] || '', /^Turn these notes into a short project update/);
    assert.match(promptokCikkbol(VALODI.lista)[0] || '', /^Can you make the action items list shorter/);
  });
  t('💬 12-10: ami NEM bemásolható, az kimarad (két alternatíva egybefolyva, menü-útvonal, mintaválasz, lista-adat)', () => {
    // how-to-turn-your-notes-into-a-polished-…: „A?" or "B.” — egyben nem másolható; az ELSŐ alternatíva tisztán kijön
    assert.deepEqual(promptokCikkbol('💬 Example:\n*"Can you make the executive summary shorter and focus only on the decisions?" or "Please add a section about budget implications using the figures I provided."*\n'),
      ['Can you make the executive summary shorter and focus only on the decisions?']);
    // set-up-a-family-photo-sorting-assistant: menü-útvonal
    assert.deepEqual(promptokCikkbol('💬 Example:\n**Add** → **Album** → **Select people & pets** → tap **Select** on Mom, Dad, and Liam → **Confirm**.\n'), []);
    // summarise-long-research-pdfs: MINTAVÁLASZ, nem prompt
    assert.deepEqual(promptokCikkbol('💬 Example output:\n> **Key Findings:**\n> - The study tested 500 participants over twelve months.\n> - Using AI tools reduced administrative tasks by 40%.\n'), []);
    // a sima „→” (beillesztett útiterv) MARAD — plan-a-budget-friendly-vacation
    assert.equal(promptokCikkbol('💬 Example:\n```\nHere\'s the Day 2 plan you gave me: Alfama walking tour → Sé cathedral → lunch in Graça. Please add a rainy-day backup for each stop.\n```\n').length, 1);
    assert.equal(kepLeiras('Project X Meeting - Oct 6 Attendees: Sarah, Ben, Chloe. Discussed: photo shoot, lighting budget, background music.'), false);
  });
  t('💬 12-10: a prompt BELSEJÉBEN idézett szöveg záró idézőjele megmarad (getting-started-cohere)', () => {
    assert.equal(promptokCikkbol('💬 Example:\n```\nSummarize these three points of customer feedback: "The product was easy to use. Shipping took longer than expected. Customer service was helpful but slow to respond."\n```\n')[0],
      'Summarize these three points of customer feedback: "The product was easy to use. Shipping took longer than expected. Customer service was helpful but slow to respond."');
  });
  t('🌐 12-10: hu/es — angolul maradt KÉRÉS-sor nem kerül ki; a bemásolandó ANYAG (hírcím, olasz szöveg) maradhat', () => {
    const en = VALODI.hircim;
    const es = '💬 Ejemplo de prompt completo para pegar:\n> Anthropic\'s Claude gets a 1M-token context window with extended thinking mode\n> Explain this headline in plain English, like I\'m not a tech expert. Keep it under 100 words.\n';
    const hu = '💬 Példa a teljes beillesztendő promptra:\n> Anthropic\'s Claude gets a 1M-token context window with extended thinking mode\n> Magyarázd el ezt a címet közérthetően, mintha nem lennék tech-szakértő. Tartsd 100 szó alatt.\n';
    assert.equal(helyiPromptok(en, es)[0].helyi, null, 'a spanyol oldalra angol kérés került volna');
    assert.match(helyiPromptok(en, hu)[0].helyi || '', /Magyarázd el ezt a címet/);
    assert.equal(forditatlanSor('Translate this into English:\nCiao! Come stai? Ci vediamo domani al bar.', 'Fordítsd le magyarra:\nCiao! Come stai? Ci vediamo domani al bar.'), false);
  });
  t('🛡️ 12-10: a figyelő szól az ismeretlen alakra (HTML-jel, ~~~ kerítés), de a README-minta tartalomra nem', () => {
    assert.equal(ismeretlenPromptForma('💬 Example:\n<kbd>Write a polite note to my landlord about the broken heater in the kitchen.</kbd>\n').length, 1);
    assert.equal(ismeretlenPromptForma('💬 Example:\n~~~\nWrite a polite note to my landlord about the broken heater in the kitchen.\n~~~\n').length, 1);
    // how-to-write-your-first-github-readme…: a „1. Make sure…” a README TARTALMA, nem prompt
    assert.equal(ismeretlenPromptForma('💬 Example:\n1. Make sure you have Python 3.8 or newer installed. Open your terminal or command prompt and run:\n').length, 0);
    for (const md of Object.values(VALODI)) assert.equal(ismeretlenPromptForma(md).length, 0, 'ismert alakot ismeretlennek lát: ' + md.slice(0, 40));
  });
  t('🛡️ VALÓDI KORPUSZ: egyetlen megjelent útmutatóban sincs a kinyerő számára ismeretlen 💬-alak', () => {
    const dir = join(ROOT, 'content', 'articles');
    const rossz = [];
    let n = 0;
    for (const f of readdirSync(dir).filter(x => x.startsWith('ARTICLE_GUIDE_'))) {
      let d; try { d = JSON.parse(readFileSync(join(dir, f), 'utf-8')); } catch { continue; }
      if (d?._meta?.status !== 'published') continue;
      n++;
      for (const x of ismeretlenPromptForma(d.article_markdown)) rossz.push(`${f}: ${x.sor.slice(0, 60)}`);
    }
    assert.ok(n >= varhatoUtmutato(), 'kevés útmutatót látott: ' + n);
    assert.deepEqual(rossz, [], 'új, felismerhetetlen prompt-alak → vedd fel a promptJeloltek-be (core/prompt-library.js)');
  });
  t('🧩 12-30: a címke SORÁBAN, kódjelek között álló kérés is prompt (161 útmutató esett ki némán) — a hu/es párjával együtt', () => {
    const en = '💬 Example: `Summarize this page for someone who wants to switch electricity providers. For each point, quote the sentence it\'s based on.`\n';
    const hu = '💬 Példa: `Foglald össze ezt az oldalt valakinek, aki áramszolgáltatót akar váltani. Minden ponthoz idézd azt a mondatot, amelyre épül.`\n';
    assert.equal(promptokCikkbol(en).length, 1);
    assert.match(promptokCikkbol(en)[0], /^Summarize this page/);
    assert.match(helyiPromptok(en, hu)[0]?.helyi ?? '', /^Foglald össze ezt az oldalt/);
    // jegyzet-minta ugyanebben az alakban: nem kérés → nem kerül a tárba
    assert.deepEqual(promptokCikkbol('💬 Example: `Decided: party on June 14, in the courtyard. Open: who brings the grill? Asked of me: salad.`\n'), []);
    // más, ismeretlen soron belüli jelölés → az őr szól
    assert.equal(ismeretlenPromptForma('💬 Example: <kbd>Write a polite note to my landlord about the broken heater in the kitchen.</kbd>\n').length, 1);
    assert.equal(ismeretlenPromptForma(en).length, 0);
  });
  t('🔗 EGY felsorolás: a hu/es párosítás is a promptJeloltek-et hívja (a két külön regex-lista volt a gyökérok)', () => {
    const src = readFileSync(join(ROOT, 'core', 'prompt-library.js'), 'utf-8').replace(/\r\n/g, '\n');
    assert.match(src, /const nyersTalalatok = md => promptJeloltek\(md, \{ helyi: true \}\);/);
    const fv = src.slice(src.indexOf('export function promptokCikkbol'), src.indexOf('export function promptokCikkbol') + 400);
    assert.ok(fv.includes('promptJeloltek(md)') && !fv.includes('matchAll'), 'a promptokCikkbol saját regexet használ');
  });
  t('🔌 bekötés: ellenőrző-lecke (PROMPT_FORMAT_UNKNOWN) + kimenet-őr (prompt-forma-or.js)', () => {
    const ell = readFileSync(join(ROOT, 'agents', 'ellenorzo', 'agent.js'), 'utf-8');
    assert.ok(ell.includes("import { ismeretlenPromptForma } from '../../core/prompt-library.js';") && ell.includes('PROMPT_FORMAT_UNKNOWN:'));
    assert.ok(readFileSync(join(ROOT, 'core', 'output-guard.js'), 'utf-8').includes("promptFormaEllenorzes(join(ROOT, 'content', 'articles'))"));
  });
  const { promptFormaLelet } = await import('./prompt-forma-or.js');
  t('📋 kimenet-őr döntés: ismeretlen alak → PROMPT_FORMA_ISMERETLEN, tiszta → null', () => {
    assert.equal(promptFormaLelet([{ f: 'a.json', md: '💬 Example:\n<kbd>Write a polite note to my landlord about the broken heater in the kitchen.</kbd>\n' }])?.code, 'PROMPT_FORMA_ISMERETLEN');
    assert.equal(promptFormaLelet([{ f: 'b.json', md: VALODI.hircim + VALODI.sima }]), null);
  });
}

if (hiba) { console.log(`\n❌ prompt-library.test: ${hiba} hiba`); process.exit(1); }
console.log('\n✅ prompt-library.test: mind rendben');
