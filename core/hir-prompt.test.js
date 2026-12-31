// 📋 A hírek másolható 💬 kérései (2026-12-31). A minták valódi cikkekből valók. Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { marked } from 'marked';
import { hirPromptKiemel, hirPromptVissza } from './hir-prompt.js';
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const fut = md => { const l = [], r = hirPromptKiemel(marked.parse(md), x => { l.push(x); return `[D${l.length - 1}]`; }); return { l, html: hirPromptVissza(r.html, r.dobozok) }; };
const egy = (md, cimke, szoveg) => { const { l, html } = fut(md); assert.deepEqual(l, [{ cimke, szoveg }]); assert.ok(html.includes('[D0]') && !html.includes('💬') && !html.includes('<!--hp'), html); };
const marad = md => { const h = marked.parse(md), r = hirPromptKiemel(h, () => 'X'); assert.equal(r.html, h); assert.equal(r.dobozok.length, 0); };

t('🐛 az AI-influenszer cikk kódként írt kérése (en/hu/es) — ennél vettük észre a hiányzó gombot', () => {
  egy("💬 Example: `Was this image created or edited by Google AI? Tell me what you can't tell.`", 'Example', "Was this image created or edited by Google AI? Tell me what you can't tell.");
  egy('💬 Példa: `Ezt a képet a Google AI hozta létre vagy szerkesztette?`', 'Példa', 'Ezt a képet a Google AI hozta létre vagy szerkesztette?');
  egy('💬 Ejemplo: `¿Ha creado o editado esta imagen la IA de Google?`', 'Ejemplo', '¿Ha creado o editado esta imagen la IA de Google?');
});
t('idézőjeles kérés minden nyelv jelével, félkövér / dőlt címkével, címke nélkül is', () => {
  egy('💬 **Example prompt:** "What do you remember about me?"', 'Example prompt', 'What do you remember about me?');
  egy('💬 **Példa kérés:** „Mire emlékszel velem kapcsolatban?”', 'Példa kérés', 'Mire emlékszel velem kapcsolatban?');
  egy('> 💬 *Próbáld ki ezt:* „Magyarázd el a bekezdést hetedikes szinten."', 'Próbáld ki ezt', 'Magyarázd el a bekezdést hetedikes szinten.');
  egy('💬 **Petición de ejemplo:** «¿Qué recuerdas sobre mí?».', 'Petición de ejemplo', '¿Qué recuerdas sobre mí?');
  egy('> 💬 *"Make the \'Add book\' button bigger."*', '', "Make the 'Add book' button bigger.");
});
t('a kérés a címke UTÁNI blokkban: idézet, bekezdés, lista', () => {
  egy('💬 **Prompt you can copy and paste:**\n\n> Act as a friendly nutrition coach writing for busy parents.', 'Prompt you can copy and paste', 'Act as a friendly nutrition coach writing for busy parents.');
  egy('💬 Example prompt:\n\n*"Here is my brand brief: [paste]. Write 5 ideas."*', 'Example prompt', 'Here is my brand brief: [paste]. Write 5 ideas.');
  egy('💬 Példa nyitó prompt:\n*„Készíts egy interaktív 3D-modellt egy metánmolekuláról."*', 'Példa nyitó prompt', 'Készíts egy interaktív 3D-modellt egy metánmolekuláról.');
  const { l, html } = fut('💬 **Example prompts:**\n\n- "Change the aspect ratio to 16:9."\n- "Make the sky a bit darker."\n\nUtána szöveg.');
  assert.deepEqual(l.map(x => [x.cimke, x.szoveg]), [['Example prompts', 'Change the aspect ratio to 16:9.'], ['', 'Make the sky a bit darker.']]); assert.ok(!html.includes('<ul>') && html.includes('<p>Utána szöveg.</p>'), html);
});
t('egymás alatti 💬 sorok külön dobozt kapnak; a kérés utáni mondat megmarad', () => {
  assert.equal(fut('💬 Travel: *"Parisian café in soft morning light"*\n💬 Vacation: *"Friends around a beach campfire"*').l.length, 2);
  const { l, html } = fut('💬 Try: "Change the light from noon to golden hour."\nThat is all.'); assert.equal(l.length, 1); assert.ok(html.includes('<p>That is all.</p>'), html);
});
t('ami NEM bemásolható kérés, bájtra marad', () => {
  marad('💬 **Example folder:** `C:\\Forge\\webui_forge_cu121_torch231`'); marad('💬 Path to remember: **My Drive > Google Meet**');
  marad('💬 Example: `df.groupby("Product")["Amount"].sum().plot(kind="bar")`'); marad('💬 **Helpful keywords:** 90s, retro, film grain, soft focus');
  marad('💬 Example: instead of "learn Spanish," try "teach me 5 common Spanish greetings."'); marad('💬 Try this prompt: *"What documents do I need?"* or *"What happens if I miss the deadline?"*');
  marad('Sima bekezdés "What do you remember about me?" idézettel.');
});
t('HTML nem jut be a dobozon át; a sablon a dobozt a linkelés UTÁN teszi vissza, a csalás-hírhez nem nyúl', () => {
  assert.equal(fut('💬 Example: `Explain what a <b>bold</b> tag does here`').l[0].szoveg, 'Explain what a <b>bold</b> tag does here', 'nyers szöveg megy a sablonnak, az escape-eli');
  const b = readFileSync(new URL('../website/build.js', import.meta.url), 'utf8');
  assert.match(b, /const kp = a\.csalas \? [^\n]*hirPromptKiemel\(a\.bodyHtml, hirPromptDoboz\)/); assert.match(b, /a = \{ \.\.\.a, bodyHtml: kp\.html \};/); assert.match(b, /hirPromptVissza\(hirTorzs\.html, kp\.dobozok\)/); assert.match(b, /function hirPromptDoboz[\s\S]{0,120}kitolthetoHtml\(escapeHtml\(szoveg\)/);
});
if (hiba) { console.log(`\n❌ ${hiba} hiba`); process.exit(1); }
console.log('\n✅ hír-kérések rendben');
