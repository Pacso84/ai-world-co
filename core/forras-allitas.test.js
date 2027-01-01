// Állítás ↔ forrás őr (2026-12-31): a tesztmondatok az élő cikkekben talált VALÓDI hibák.
import * as A57 from './forras-allitas.js';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { masAllitasa, keresoMindenkinek, cegHallgat, keresbolEmber, idegenCsomag, szukKinalat, hianyosMinta, tulzas, allitasJelzesek, mintaJelzes } from './forras-allitas.js';
import { forrasHirJelzesek } from './forras-tema.js';
import { BLOCKING_CODES, lessonFor, leckeNevHu } from './auto-check-codes.js';

// SILENCE_OVERCLAIM
assert.equal(cegHallgat('GitHub does not say which GitHub plan the app requires, so check your account access before you begin.').length, 1);
assert.equal(cegHallgat("Picsart does not publicly list which specific plan includes this feature. GitHub doesn't say which plan you need.").length, 2);
assert.equal(cegHallgat("GitHub's announcement does not list which plans get it. Amazon's help doesn't say which account you need. The post does not name a plan.").length, 0);

// SHARE_OF_REQUESTS
const keres = 'Text-to-video covered fewer than one in four video requests. 77% of November video requests started with an image or video, such as a face. 29% went further and combined two or more images or videos in a single request, and 9% started from another video.';
assert.equal(keresbolEmber('Some creators went further: 29% combined two or more images or videos in one request.', keres).length, 1);
assert.equal(keresbolEmber('Some requests went further: 29% of them combined two or more images or videos.', keres).length, 0);
assert.equal(keresbolEmber('Among creators, 41% reused an image.', 'The study counted requests. Among creators who made at least two AI videos, 41% used the same image.').length, 0);
assert.equal(keresbolEmber('Some creators went further: 29% combined images.', '').length, 0, 'forrás nélkül nem ítél');

// THIRD_PARTY_PLAN
const zap = ['https://zapier.com/blog/claude-connectors'];
assert.equal(idegenCsomag('Plugins for Claude require a paid plan.', zap).length, 1);
assert.equal(idegenCsomag("Zapier's guides note that Claude connectors are available on all plans, including free ones.", zap).length, 1);
assert.equal(idegenCsomag("Anthropic's help pages say that both connectors and plugins are available on all Claude plans.", zap).length, 0);
assert.equal(idegenCsomag('Plugins for Claude require a paid plan.', ['https://support.claude.com/x']).length, 0);
assert.equal(idegenCsomag('You do not need to pay for a paid plan to try Gemini.', zap).length, 0);

// COUNT_TOO_NARROW
const f150 = 'you can use Muse Video 2 next to 150+ other models in AI Playground';
assert.equal(szukKinalat("Picsart now offers two AI video models: Meta's Muse Video 2 and Seedance 2.6 Flash.", f150).length, 1);
assert.equal(szukKinalat('Picsart has added two more AI video models. It now offers two new AI video models.', f150).length, 0);
assert.equal(szukKinalat('Brave Search now offers three addresses. X now offers two models.', 'no numbers').length, 0);

// EXAMPLE_INCOMPLETE
const lepes = '\n\nThe skill should answer "Check manually."';
const rossz = '💬 Example prompt: "Create `SKILL.md` with these instructions. Use only the paths I give you."' + lepes;
assert.deepEqual(hianyosMinta(rossz), ['Check manually']);
assert.ok(mintaJelzes(rossz).startsWith('EXAMPLE_INCOMPLETE'));
assert.equal(mintaJelzes('💬 Example prompt: "Create `SKILL.md` with these instructions. Label everything else as Check manually."' + lepes), '');

// SCOPE_WIDER
assert.equal(tulzas('A clear brief matters more than ever. It tells you where AI video work is heading. You know that the words matter less than how they sound. It works for any repeated text task.', '').length, 4);
assert.equal(tulzas('A clear brief matters more than ever.', 'The CEO said it matters more than ever.').length, 0);

assert.equal(tulzas('Helium is showing up in more places than most new AI models do at launch. Folder structure matters more than you might think.', '').length, 2);

// CLAIM_BY_OTHER
const drop = ['https://blog.dropbox.com/topics/company/dropbox-chatgpt-for-marketing'];
const ketCeg = "Dropbox and OpenAI have made claims about speed and consistency, and those are the company's own statements, not guarantees for your team.";
assert.equal(masAllitasa(ketCeg, drop, '').length, 1);
assert.equal(masAllitasa(ketCeg, [...drop, 'https://openai.com/index/x'], '').length, 0);
assert.equal(masAllitasa('Google and Meta say 2026 was busy.', ['https://blog.google/x', 'https://about.fb.com/news/x'], '').length, 0);
const nemFgtl = "These are Google's own claims, not independent measurements.";
assert.equal(masAllitasa(nemFgtl, ['https://blog.google/x'], 'Helium leads its class on the updated Artificial Analysis Intelligence Index v5.1').length, 1);
assert.equal(masAllitasa(nemFgtl, ['https://blog.google/x'], 'in our internal tests').length, 0);

// ACCESS_TOO_WIDE
const fk = 'It is rolling out today in the Gemini app , and for Google AI Pro and Ultra subscribers in AI Mode in Google Search .';
assert.equal(keresoMindenkinek('Helium may appear in Google Search and the Gemini app with no action from you.', fk).length, 1);
assert.equal(keresoMindenkinek('In Google Search it is for Google AI Pro and Ultra subscribers, in AI Mode.', fk).length, 0);
assert.equal(keresoMindenkinek('Helium may appear in Google Search.', 'Now in Google Search for everyone.').length, 0);

// 5. ADAG (12-31) — a valódi hibás mondatok
const { fizetosMind, oktatasMind, lazitott, hallasbolHang, foPelda, kettosCimke } = await import('./forras-allitas.js');
const gpt = 'GPT-Live-1.2 Quip is the default voice model for Free and Go users in ChatGPT. It brings better intelligence alongside improved audio perception.';
assert.equal(fizetosMind('Live video is available on iOS and Android for paid ChatGPT plans.', gpt).length, 1);
assert.equal(fizetosMind('Live video is available for the paid Plus and Pro plans.', gpt).length, 0);
assert.equal(fizetosMind('It is for paid plans.', 'For Plus users.').length, 0);
assert.equal(hallasbolHang('with better intelligence and improved audio than the previous version', gpt).length, 1);
assert.equal(hallasbolHang('it has improved audio perception, so it hears you better', gpt).length, 0);
const av = 'Availability Business: Business Starter, Standard, and Plus Enterprise: Enterprise Starter, Standard, and Plus Education: Education Plus Consumer: Google AI Plus, Pro';
assert.equal(oktatasMind('Google lists availability across Business, Enterprise, Education, and consumer plans.', av).length, 1);
assert.equal(oktatasMind('It is in Business, Enterprise and Education Plus.', av).length, 0);
assert.equal(oktatasMind('It is in Business and Education plans.', 'Availability Education: Education Fundamentals, Standard, and Education Plus').length, 0);
assert.equal(lazitott("As long as each speaker's new lines keep roughly the original length, it works.", "as long as each speaker's lines keep their original length").length, 1);
assert.equal(lazitott('keep roughly the original length', 'lines close to the original length').length, 0);
assert.equal(foPelda("Google's announcement uses brainstorming as its main example.", 'You can brainstorm out loud.').length, 1);
assert.equal(kettosCimke('- **If you already use it**: Try it.\n- **If you already use it** (as a second note): You may not see it.').length, 2);
assert.deepEqual(kettosCimke('- **Mistake:** a\n- **Mistake:** b\n- **If you already use it**: c'), []);

// 6. ADAG (12-31) — a valódi hibás mondatok
const { raEpult, alapbolBe, tanitasKivetel, kitalaltHely } = await import('./forras-allitas.js');
assert.equal(raEpult('Voice Design v4 is built on its Eleven v4 model and produces more natural results.', 'turns that description into a voice built for Eleven v4 .').length, 1);
assert.equal(raEpult('It creates voices built for Eleven v4.', 'a voice built for Eleven v4').length, 0);
assert.equal(raEpult('It is built on Gemini 4.', 'It is built on Gemini 4 and built for Gemini 4 users.').length, 0);
const gfb = 'New customers: Access turns ON by default. Existing customers: Access stays OFF by default. Open the Gemini agent from the Google apps menu.';
assert.equal(alapbolBe('Expect Gemini to appear only if your organization enables it.', gfb).length, 1);
assert.equal(alapbolBe('For new customers it is on from the start.', gfb).length, 0);
assert.equal(kitalaltHely('you may soon see a new option at the top of your Google apps.', gfb).length, 1);
assert.equal(kitalaltHely('tap the icon in the top right corner', 'click the icon in the top right corner').length, 0);
const sk = 'We do not train on any data from the Skydive app. If the app opens a chat in ChatGPT, that conversation is still subject to the same training settings as regular ChatGPT.';
assert.equal(tanitasKivetel("OpenAI says it doesn't train on that data.", sk).length, 1);
assert.equal(tanitasKivetel("OpenAI says it doesn't train on that data. A chat it opens in ChatGPT follows your ChatGPT training settings.", sk).length, 0);
assert.equal(tulzas('It gives a clearer picture than most headlines do.', 'x').length, 1);
assert.equal(tulzas("Keep the report's findings in mind as you go, since they come from Google's own analysis.", 'x').length, 1);

// 7. ADAG (12-31) — a valódi hibás mondatok
const { kimaradtTerseg, elmaradtJovahagyas, marElerheto } = await import('./forras-allitas.js');
const glive = 'Before sending an email, Gemini is designed to first ask for your permission. Posted in: 1 Excludes the U.K. and EEA at this time.';
const gcikk = 'The upgrade is rolling out for free on Android and iOS. Gemini can find a restaurant while sending an email.';
assert.equal(kimaradtTerseg(gcikk, glive).length, 1);
assert.equal(kimaradtTerseg(gcikk + ' It is not available in the U.K. or the European Economic Area yet.', glive).length, 0);
assert.equal(kimaradtTerseg('Siri AI is available now.', 'Siri AI is currently unavailable in the EU in iOS, iPadOS, watchOS, and tvOS.').length, 1);
assert.equal(kimaradtTerseg('Siri AI is available now.', 'It is available in the EU on macOS.').length, 0);
assert.equal(elmaradtJovahagyas(gcikk, glive).length, 1);
assert.equal(elmaradtJovahagyas(gcikk + ' It asks for your permission before it sends an email.', glive).length, 0);
const kl = "Kling 4.5 Preview, an early look at Kling AI's upcoming video model, is now available in Picsart AI Playground.";
assert.equal(marElerheto('Kling 4.5 Preview Is Coming to Picsart. Picsart has not given a launch date yet.', kl).length, 2);
assert.equal(marElerheto('Kling 4.5 Preview is available in Picsart.', kl).length, 0);
assert.equal(marElerheto('AI Authorship Tracking Is Coming to Classrooms', 'Grammarly Authorship Is Now Available in Blackboard').length, 0, 'általános irány');
assert.equal(tulzas("Begin with Dress Your Elf. It's the quickest of the three, and it gives you a finished picture.", 'x').length, 1);
assert.equal(tulzas('Family videos, school recitals, and holiday clips are the most common candidates. That habit alone will improve your next recording.', 'x').length, 2);

// 8. ADAG (12-31) — a valódi hibás mondatok
const { csakTesztelok, tagabbIdoszak, kimaradtKorlat } = await import('./forras-allitas.js');
const on = 'Visual refresh is rolling out to Insiders on OneNote on Windows. The updated Copilot experience is rolling out to Insiders with a license.';
assert.equal(csakTesztelok('Microsoft says OneNote now has a cleaner design. The rollout is staged.', on).length, 1);
assert.equal(csakTesztelok('Microsoft is testing it with Microsoft 365 Insiders first.', on).length, 0);
const cw = 'During this past Cyber Week, one in five shoppers started their journey in an AI tool.';
assert.equal(tagabbIdoszak('One in five shoppers started their most recent holiday shopping journey in an AI tool.', cw).length, 1);
assert.equal(tagabbIdoszak('During Cyber Week, one in five shoppers started in an AI tool. It was a busy holiday season.', cw).length, 0);
assert.equal(tagabbIdoszak('A holiday shopping plan.', 'Presented at Singapore International Cyber Week.').length, 0);
const viz = "What we still don’t know. The headline numbers don’t include training (for one recent model), API traffic.";
assert.equal(kimaradtKorlat('The median is 0.33 watt-hours. The average is 2.9.', viz).length, 1);
assert.equal(kimaradtKorlat("The median is 0.33 watt-hours. The figures don't include training.", viz).length, 0);
const tr = 'For Consumers: Available today in the Gemini app and on YouTube.';
assert.equal(marElerheto('Google says these updates are rolling out in the Gemini app and on YouTube.', tr).length, 1);
assert.equal(marElerheto('They are available in the Gemini app and rolling out on Chrome.', tr).length, 0);

// 9. ADAG (12-31) — a valódi hibás mondatok
const { licencKell, masAjanlja, kitaltOlvasok, kitalaltBeallitas, arMegjegyzes } = await import('./forras-allitas.js');
const lf = 'Users who have a Microsoft 365 Copilot license can ask Copilot to create new files.';
assert.equal(licencKell('> **In short:** Copilot can create Word files.\n\nUsers with a license can ask it.', lf).length, 1);
assert.equal(licencKell('> **In short:** Copilot can create Word files if you have a Microsoft 365 Copilot license.', lf).length, 0);
const bf = 'Shots that need an exact closing image still belong to Flux 3 Max. Black Forest Labs recommends 3 to 4 photos.';
assert.equal(masAjanlja('Black Forest Labs points to its FLUX 3 Max model, which supports both.', bf).length, 1);
assert.equal(masAjanlja('Picsart points to the FLUX 3 Max model.', bf).length, 0);
assert.equal(masAjanlja('Black Forest Labs points to its FLUX 3 Max model.', 'Black Forest Labs suggests Flux 3 Max for that.').length, 0);
assert.equal(kitaltOlvasok('This is the feature that surprises most people.', 'You can turn it on.').length, 1);
assert.equal(kitalaltBeallitas("Turn automatic use on or off in that skill's settings.", 'You can turn automatic use on or off for each skill.').length, 1);
assert.equal(kitalaltBeallitas('You can turn automatic use on or off for each skill.', 'x').length, 0);
assert.equal(arMegjegyzes('See the pricing page. This article does not list prices.').length, 1);

// 10. ADAG (12-31) — a valódi hibás mondatok
const X = await import('./forras-allitas.js');
const db = (n, md, f) => X[n](md, f).length;
const eskuvo = 'We’d love the reception to last until 2 a.m., but a late wrap time isn’t a deal breaker.';
assert.equal(db('kivansagbolFeltetel', "Google's example is a reception that could run late, as long as a late finish is not a dealbreaker.", eskuvo), 1);
assert.equal(db('kivansagbolFeltetel', 'Google\'s example is a couple who would love a late finish but could live without it.', eskuvo), 0);
assert.equal(db('kitalaltKereses', "The app turns speech into searchable notes.", 'They can ask ElevenAI about a meeting.'), 1);
assert.equal(db('kitalaltKereses', 'You get searchable transcripts.', 'receive searchable transcripts afterward'), 0);
assert.equal(db('adottBeallitas', 'If so, keep the connection read-only, so those tools can look up decisions.', 'approves to read them through a read-only connection'), 1);
assert.equal(db('adottBeallitas', 'The connection is read-only, so those tools can look up decisions.', 'through a read-only connection'), 0);
assert.equal(db('igertEredmeny', 'Try the no-AI address for a week and notice how much faster you reach the pages you want.'), 1);
assert.equal(db('igertEredmeny', 'Write one sentence and see how much better the suggestions get.'), 1);
assert.equal(db('igertEredmeny', 'Try it for a week and see whether you reach the pages faster.'), 0);
assert.equal(db('felugyeletNelkul', 'The safe site gives you filtered results without constant supervision.', 'useful for families'), 1);
assert.equal(db('barmelyNyelv', 'Describe one view, in whatever language you think in.', 'expanding to 28 additional languages'), 1);
const meet = 'ON by default for eligible Google Workspace editions. Meetings generate Standard -length notes. Consumer: Google AI Pro and Ultra ( “Take notes for me” only ) Other Editions: Frontline Plus';
assert.equal(db('alapbolBeKimaradt', 'The new languages appear in the menu once an admin has enabled the feature.', meet), 1);
assert.equal(db('alapbolBeKimaradt', 'It is on by default. The languages appear once an admin has enabled it.', meet), 0);
assert.equal(db('maganfiokKimarad', 'Google lists Business Standard and Plus.', meet), 1);
assert.equal(db('maganfiokKimarad', 'With a personal account you need Google AI Pro or Ultra.', meet), 0);
assert.equal(db('rovidebbJegyzet', '**Shorter notes in the new languages.**', meet), 1);

// 11. ADAG (12-31) — a valódi hibás mondatok
assert.equal(db('kitalaltTanacs', 'The announcement suggests starting with clear rules about what an agent may change.', 'Admins can review plugin access.'), 1);
assert.equal(db('kitalaltTanacs', 'The post recommends starting with one module.', 'We recommend one module first.'), 0);
assert.equal(db('kitalaltTanacs', 'The company suggests five simple app types: a menu, a booking page.', 'Five apps: a menu, a booking page.'), 0);
assert.equal(db('utmutatoBejelentes', "The announcement's sample uses a jungle theme.", ['https://picsart.com/blog/how-to-make-a-classroom-poster/']), 1);
assert.equal(db('utmutatoBejelentes', 'The announcement says so.', ['https://openai.com/index/salesforce']), 0);
assert.equal(db('zaroUjdonsag', 'The Salesforce plugin is in beta.\n\n## Wrap-up\n\nThe Salesforce plugin is in beta, the Tableau plugin is available now.'), 1);
assert.equal(db('zaroUjdonsag', 'A separate Tableau plugin exists.\n\n## Wrap-up\n\nThe Tableau plugin is available now.'), 0);
const unnep = 'Trends reflect aggregate, de-identified U.S. English activity in the Gemini app.';
assert.equal(db('csakAmerikaiAdat', 'Google says most ask about road trips and U.S. city weekends.', unnep), 1);
assert.equal(db('csakAmerikaiAdat', 'The data covers U.S. English activity only.', unnep), 0);
const pan = 'Panning: where the voice sits from left to right in the stereo field (API). You can layer them.';
assert.equal(db('csakApiban', '- **Panning**: where the voice sits from left to right.', pan), 1);
assert.equal(db('csakApiban', '- **Panning**: where the voice sits, API only.', pan), 0);
assert.equal(db('tulzas', 'Hearing the difference is the fastest way to learn.', ''), 1);
assert.equal(masAllitasa('OpenAI and Salesforce say their expanded partnership helps.', ['https://openai.com/index/x'], '').length, 1);

// 12. ADAG (12-31) — a valódi hibás mondatok
assert.equal(db('korabbiJelveny', 'Before a meeting that will be recorded, look for the Capturing badge so everyone knows what is being captured.', ''), 1);
assert.equal(db('korabbiJelveny', 'During a recorded meeting, look for the Capturing badge.', ''), 0);
assert.equal(db('kiRogziti', 'The updates make it clearer who is recording.', 'It is clearer when a meeting is being captured.'), 1);
assert.equal(db('kiRogziti', 'The updates make it clearer when a meeting is being captured.', ''), 0);
const jelveny = 'Available to all Google Workspace customers, Workspace Individual subscribers, and users with personal Google accounts';
assert.equal(db('mindenkinekKimarad', 'Availability depends on your plan. Google lists Google AI Pro and Ultra.', jelveny), 1);
assert.equal(db('mindenkinekKimarad', 'The badge also reaches personal Google accounts.', jelveny), 0);
const osszef = 'Video recaps are ON by default whenever an eligible user turns on both recording and Take notes for me. Users can turn off the video recap option for an individual meeting.';
assert.equal(db('kikapcsolhatoKimarad', 'Speech translation is off by default. Google Meet creates a recap.', osszef), 1);
assert.equal(db('kikapcsolhatoKimarad', 'You can turn the recap off for a single meeting.', osszef), 0);
assert.equal(db('kitaltOsszesito', 'Ask for a weekly pattern review, then ask which setting might help.', 'Establish daily limits and downtime schedules.'), 1);
assert.equal(db('kitaltOsszesito', 'Ask for a weekly summary.', 'It can sum up the week.'), 0);
assert.equal(db('ujTamadas', 'The attack was new, but what stopped it was not.', 'Cairn was recently observed in other offensive campaigns.'), 1);
assert.equal(db('ujTamadas', 'The attack was new.', 'This is the first known case.'), 0);
assert.equal(db('kitaltTerheles', 'Your actual wait will depend on your settings and the current load.', 'Quality mode takes a little longer.'), 1);
assert.equal(db('kitaltTerheles', 'It depends on the current load.', 'Speed varies with load.'), 0);
assert.equal(db('beallitasNelkul', 'You can test it without setting anything up.', 'It is available now on the web.'), 1);
assert.equal(db('beallitasNelkul', 'You can test it without setting anything up.', 'No setup needed.'), 0);
assert.equal(db('majdEgyszer', 'A large context window may someday help you.', 'Available via: API, M Plan, MiniMax Code.'), 1);
assert.equal(db('majdEgyszer', 'It may someday help you.', 'We are researching this.'), 0);
assert.equal(db('kitaltHasonlat', 'According to MiniMax, that is enough room for a very long document.', 'A 1-million-token context window.'), 1);
assert.equal(db('kitaltHasonlat', 'That leaves room for a very long document.', 'A 1-million-token context window.'), 0);
const gen = 'your child’s screen time data and parental controls settings are not used to train generative AI models.';
assert.equal(db('generativKimarad', "Google says a child's screen-time data is not used to train its AI models.", gen), 1);
assert.equal(db('generativKimarad', "Google says your child's data stays out of AI training.", gen), 1);
assert.equal(db('generativKimarad', 'The data is not used to train generative AI models.', gen), 0);
assert.equal(db('tulzas', 'Two-factor authentication still protects you if someone learns the password.', ''), 1);

// 13. ADAG — a valódi hibás mondatok
assert.equal(db('betaNincs', "Zapier says its agent-built Zaps are now in public beta.", "Agent-built Zaps are available today to all free and paid Zapier accounts."), 1);
assert.equal(db('betaNincs', "It is in public beta.", "The feature is in beta."), 0);
assert.equal(db('lejaroAjanlat', "Zapier says free accounts get a Pro trial through December 31, 2026.", ""), 1);
assert.equal(db('lejaroAjanlat', "Free accounts can use it.", ""), 0);
assert.equal(db('idegenBejelentes', "According to Qwen's announcement, the two versions differ.", ["https://picsart.com/blog/qwen-audio-3-1-picsart-integration/"]), 1);
assert.equal(db('idegenBejelentes', "According to Picsart's announcement, the two versions differ.", ["https://picsart.com/blog/qwen-audio-3-1-picsart-integration/"]), 0);
assert.equal(db('meetElofizetes', "Gemini 4 Live Translate is rolling out in Google Meet.", "In Google Meet, eligible Google AI subscribers get lower latency."), 1);
assert.equal(db('meetElofizetes', "In Google Meet it is for eligible subscribers.", "In Google Meet, eligible Google AI subscribers get lower latency."), 0);
assert.equal(db('fejlesztoiSzint', "Google also added an adjustable \"thinking level.\"", "Plus, developers can also now adjust their thinking levels to match the situation."), 1);
assert.equal(db('fejlesztoiSzint', "Developers can also adjust the thinking level.", "Plus, developers can also now adjust their thinking levels."), 0);
assert.equal(db('egyformaPeldak', "Each example follows the same pattern.", ""), 1);
assert.equal(db('egyformaPeldak', "A dot checks with you before important actions.", ""), 0);
assert.equal(db('onjavitasKimarad', "You stay in control.", "When a Zap breaks, Zapier can find the problem and fix it on its own."), 1);
assert.equal(db('onjavitasKimarad', "Zapier can fix a broken Zap by itself.", "When a Zap breaks, Zapier can find the problem and fix it on its own."), 0);
assert.equal(db('fizetosKimarad', "Every plan includes unlimited Zaps.", "To get the most out of Zapier's AI, you'll need a paid plan, so you can add multiple steps."), 1);
assert.equal(db('fizetosKimarad', "Several steps need a paid plan.", "you'll need a paid plan"), 0);
assert.equal(db('pluginVerzio', "Look at your current plugin version. If it is older than 2025.3, update.", ""), 1);
assert.equal(db('pluginVerzio', "Check your JetBrains version. If it is older than 2025.3, update.", ""), 0);
assert.equal(db('gyakranbolMindig', "AI review works better as a team.", "Several reviewers often outperform a single reviewer."), 1);
assert.equal(db('gyakranbolMindig', "AI review works better as a team.", "It always wins."), 0);
assert.equal(db('rosszSzereplos', "Try Next with a written scene that has two speakers.", "Seed Audio 1.5 generates multi-speaker speech. Next performs one line."), 1);
assert.equal(db('rosszSzereplos', "Try Seed with a scene that has two speakers.", "Seed Audio 1.5 generates multi-speaker speech."), 0);
assert.equal(db('zaroVonal', "Then decide whether it belongs in a Zap.\n\n---\n", ""), 1);
assert.equal(db('zaroVonal', "Then decide whether it belongs in a Zap.\n", ""), 0);

assert.equal(idegenCsomag('Zapier Copilot builds it. Plugins for Copilot require a paid plan.', ['https://zapier.com/blog/zapier-ai-guide']).length, 0);
assert.equal(idegenCsomag('Plugins for Copilot require a paid plan.', ['https://zapier.com/blog/x']).length, 1);

// 14. ADAG — a valódi hibás mondatok
assert.equal(db('modellSzam', "You upload one image and pick from 10 Topaz models.", "You upload one image and choose from 5 Topaz models."), 1);
assert.equal(db('modellSzam', "You pick from 5 Topaz models.", "You choose from 10 Topaz models."), 0); // a tárolt forrás régebbi, mint a frissített cikk
assert.equal(db('modellSzam', "You pick from five Topaz models.", "You choose from 5 Topaz models."), 0);
assert.equal(db('abbahagytak', "Google also noticed that people stopped typing short keywords.", "This year, alongside using keywords, people asked questions the way they talk."), 1);
assert.equal(db('abbahagytak', "People also asked full questions.", "This year, alongside using keywords, people asked questions."), 0);
assert.equal(db('leggyorsabban', "It is capable of producing a 4K image in under 10 seconds.", "At its fastest, H3-Image can generate a 4K image in under 10 seconds."), 1);
assert.equal(db('leggyorsabban', "At its fastest, it makes a 4K image in under 10 seconds.", "At its fastest, H3-Image can generate a 4K image in under 10 seconds."), 0);
assert.equal(db('logoTanacs', "Keep your brand colors and logo consistent, as Pixlr advises.", "Ensure your core brand palette remains recognizable."), 1);
assert.equal(db('logoTanacs', "Keep your brand colors recognizable, as Pixlr advises.", "Ensure your core brand palette remains recognizable."), 0);
assert.equal(db('jovobolMult', "Google says the brands that stood out made product details easy to find.", "Brands that stand out will make their product details easy to find."), 1);
assert.equal(db('jovobolMult', "Google says brands that stand out will make details easy to find.", "Brands that stand out will make their product details easy to find."), 0);
assert.equal(db('mukodikMarad', "Your history is saved, so features that depend on it keep working.", "You can keep your Search Services History on and opt out of training."), 1);
assert.equal(db('mukodikMarad', "Your history is still saved.", "You can keep your Search Services History on."), 0);
assert.equal(db('nemTudjaMajd', "If your camera is weaker, Meet will not be able to send Full HD.", "It is now enabled by default on computers with a 1080p camera."), 1);
assert.equal(db('nemTudjaMajd', "On weaker computers, do not expect it to be on by default.", "It is now enabled by default on computers with a 1080p camera."), 0);
assert.equal(db('diffuzioMind', "It's a type of AI model called a *diffusion model*.", "Recover 3 is a generative diffusion model that Topaz built."), 1);
assert.equal(db('diffuzioMind', "Recover 3 is a diffusion model.", "Recover 3 is a generative diffusion model that Topaz built."), 0);
assert.equal(db('parPartner', "They are available through its own platform and a few partners.", "Available through the MiniMax Open Platform, MiniMax Code, and other platforms."), 1);
assert.equal(db('parPartner', "They are available on other platforms too.", "Available through MiniMax Code, and other platforms."), 0);

// 15. ADAG — a valódi hibás mondatok
assert.equal(db('hataridosCim', "title: \"How to Move Your Workflows to Zapier Before November 30\"\n", ""), 1);
assert.equal(db('hataridosCim', "title: \"How to Rebuild an Agent Builder Workflow in Zapier\"\n", ""), 0);
assert.equal(db('kozosBejelentes', "According to the announcement from ByteDance and Picsart, it is available.", ["https://picsart.com/blog/direct-ai-voiceovers-with-seed-tts-3-0/"]), 1);
assert.equal(db('kozosBejelentes', "According to the announcement from Picsart, it is available.", ["https://picsart.com/blog/direct-ai-voiceovers-with-seed-tts-3-0/"]), 0);
assert.equal(db('telefonLaptop', "Zoom in so the text is readable on a phone.", "Keep interface labels large enough to read on a laptop."), 1);
assert.equal(db('telefonLaptop', "Zoom in so the text is readable on a laptop.", "Keep interface labels large enough to read on a laptop."), 0);
assert.equal(db('mintaAdatKimarad', "Record the real task.", "Record in an approved demo environment with sample data, never a live customer account."), 1);
assert.equal(db('mintaAdatKimarad', "Record with sample data.", "Record with sample data, never a live customer account."), 0);
assert.equal(db('kitaltIdo', "This guide shows you how to make one in about the time it takes to write a text.", "Pick a style, upload one photo, and run the workflow."), 1);
assert.equal(db('kitaltIdo', "A family invitation takes minutes.", "It takes a few minutes."), 0);
assert.equal(db('mindenStilusra', "Once you upload it, the workflow removes the background and redraws the subject.", "The workflow uses your image only as a color reference."), 1);
assert.equal(db('mindenStilusra', "In most styles, the workflow removes the background and redraws it.", "The workflow uses your image only as a color reference."), 0);
assert.equal(db('eszkozNincs', "Add Zapier to an AI assistant like Claude, ChatGPT or Cursor.", "Install Zapier in Claude, ChatGPT, or another AI agent."), 1);
assert.equal(db('eszkozNincs', "Add Zapier to an AI assistant like Claude or ChatGPT.", "Install Zapier in Claude, ChatGPT, or another AI agent."), 0);

// 16. ADAG — a valódi hibás mondatok
assert.equal(db('nemFogyasztoi', "It has not said when or how everyday users can try it.", "Currently, Enact is a research preview, unavailable for consumer use."), 1);
assert.equal(db('nemFogyasztoi', "It is not available to consumers yet.", "Currently, Enact is a research preview, unavailable for consumer use."), 0);
assert.equal(db('atirtIdezet', "Pika says that a prompt box can only get you so close, because words like \"a little to the left\" leave a lot open.", "Where a prompt can only suggest “a bit to the left,” a cursor drags subjects."), 1);
assert.equal(db('atirtIdezet', "Pika says that a prompt box can only get you so close, because words like \"a bit to the left\" leave a lot open.", "Where a prompt can only suggest “a bit to the left,” a cursor drags subjects."), 0);
assert.equal(db('ingyenesValaszt', "**Anyone** can choose Hydrogen from the model drop-down.", "In the Gemini app, free users will get access to Gemini 4 Hydrogen via auto model selection."), 1);
assert.equal(db('ingyenesValaszt', "Free users get it when the app selects it for them.", "In the Gemini app, free users will get access to Gemini 4 Hydrogen via auto model selection."), 0);
assert.equal(db('megnevezettNincs', "The post names Claude, ChatGPT, and Cursor.", "In Claude, ChatGPT, or another AI agent, add Zapier."), 1);
assert.equal(db('megnevezettNincs', "The post names Claude and ChatGPT.", "In Claude, ChatGPT, or another AI agent, add Zapier."), 0);
assert.equal(db('hosszuKepMeret', "Single images reach 8K. A long image is one tall picture.", "Long images render at 1K or 2K."), 1);
assert.equal(db('hosszuKepMeret', "Single images reach 8K. Long images come in 1K or 2K.", "Long images render at 1K or 2K."), 0);

// 17. ADAG — a valódi hibás mondatok
assert.equal(db('anNevelo', "after a access key was accidentally posted", "x"), 1);
assert.equal(db('anNevelo', "through a option labeled", "x"), 1);
assert.equal(db('anNevelo', "a one-time code, a user, a European firm, an option", "x"), 0);
assert.equal(db('tamogatottLista', "check whether the software you use is on NVIDIA's supported list.", "Native Windows on Arm applications from Adobe."), 1);
assert.equal(db('tamogatottLista', "check whether the software you use is on NVIDIA's supported list.", "See the list of supported apps."), 0);
assert.equal(db('armKimarad', "NVIDIA mentions native Windows versions of several Adobe apps.", "Native Windows on Arm applications from Adobe. Adobe Illustrator offers native Windows on Arm versions."), 1);
assert.equal(db('armKimarad', "NVIDIA mentions native Windows on Arm versions.", "Native Windows on Arm applications from Adobe. Adobe Illustrator offers native Windows on Arm versions."), 0);
assert.equal(db('engedelytKer', "Quick can create campaigns and edit budgets.", "The connector can make changes in your ad accounts. Before Quick creates a campaign, it asks for your permission to take the action."), 1);
assert.equal(db('engedelytKer', "Quick asks for your permission before it changes a budget.", "The connector can make changes in your ad accounts. Before Quick creates a campaign, it asks for your permission to take the action."), 0);
assert.equal(db('menuOsszevonva', "install it from the Customize Connectors area in AWS Quick", "install the Meta ads connector from Customize &gt; Connectors in AWS Quick"), 1);
assert.equal(db('menuOsszevonva', "install it from **Customize > Connectors**", "install the Meta ads connector from Customize &gt; Connectors in AWS Quick"), 0);
assert.equal(db('kitaltPartnerbolt', "through the Print Store, a partner store linked from the app.", "Create gifts through the Fujifilm for Google Photos Print Store."), 1);
assert.equal(db('kitaltPartnerbolt', "through the Print Store.", "Create gifts through the Fujifilm for Google Photos Print Store."), 0);

// 18. ADAG — a valódi hibás mondatok
assert.equal(db('szemelyesFiokSzukitve', "For personal Google accounts, it's available to users of Google AI Pro and Ultra.", "Consumer: Users with personal Google accounts; Google AI Pro and Ultra Other Editions: Essentials"), 1);
assert.equal(db('szemelyesFiokSzukitve', "It is open to people with personal Google accounts and to Google AI Pro and Ultra subscribers.", "Consumer: Users with personal Google accounts; Google AI Pro and Ultra Other Editions: Essentials"), 0);
assert.equal(db('hangNyelve', "It can produce a custom voice that reads any text you give it, in seven languages.", "Each cloned voice speaks the language it was recorded in."), 1);
assert.equal(db('hangNyelve', "It supports seven languages. Each voice speaks the language it was recorded in.", "Each cloned voice speaks the language it was recorded in."), 0);
assert.equal(db('tobbNemJobb', "The more clean, consistent audio the speaker provides, the better the result Amazon can build from it.", "Quality matters more than length: more audio might not change how the voice sounds."), 1);
assert.equal(db('tobbNemJobb', "Clean audio matters more than length.", "Quality matters more than length: more audio might not change how the voice sounds."), 0);
assert.equal(db('vizjelKimarad', "Amazon says the voices are encrypted.", "Generated speech carries a watermark."), 1);
assert.equal(db('vizjelKimarad', "Speech made with the voice carries a watermark.", "Generated speech carries a watermark."), 0);
assert.equal(db('elozetesKimarad', "**Safety controls:** Admins can set content safety controls.", "Guardrails for prompts (preview). Administrators can set policies."), 1);
assert.equal(db('elozetesKimarad', "**Safety controls (preview):** Admins can set content safety controls.", "Guardrails for prompts (preview). Administrators can set policies."), 0);
assert.equal(db('mindenLepesRogzitett', "The steps follow fixed rules, so they run the same way every time.", "Zaps use AI only for steps that need judgment."), 1);
assert.equal(db('mindenLepesRogzitett', "Most steps follow fixed rules. AI is used only where judgment is needed: AI makes a decision there.", "Zaps use AI only for steps that need judgment."), 0);

// 19. ADAG — a valódi hibás mondatok
assert.equal(db('legujabbModell', "subtitle: \"OpenAI's newest coding models are now available in GitHub Copilot.\"", ""), 1);
assert.equal(db('legujabbModell', "Flux 3 Image is the newest **image model** from Black Forest Labs.", ""), 1);
assert.equal(db('legujabbModell', "subtitle: \"Two OpenAI coding models are now available in GitHub Copilot.\"", ""), 0);
assert.equal(db('masCegMondja', "OpenAI says both models show stronger coding judgment.", ["https://github.blog/changelog/x"]), 1);
assert.equal(db('masCegMondja', "GitHub says both models show stronger coding judgment.", ["https://github.blog/changelog/x"]), 0);
assert.equal(db('masikUtMarad', "Google says that step is no longer required.", "Gemini models offer admins an alternative method for data classification."), 1);
assert.equal(db('masikUtMarad', "Google now offers a second option next to trained models.", "Gemini models offer admins an alternative method for data classification."), 0);
assert.equal(db('orszagKimarad', "To try it, switch the toggle from Chat to Task.", "This update is rolling out free of charge for hundreds of millions of people across the U.S., Japan, Korea, Canada, Australia, and India."), 1);
assert.equal(db('orszagKimarad', "It is rolling out in the U.S., Japan, Korea, Canada, Australia, and India.", "This update is rolling out free of charge for hundreds of millions of people across the U.S., Japan, Korea, Canada, Australia, and India."), 0);
assert.equal(db('azotaMasModell', "Astra for Law is a configuration of GPT-6.2 Astra.", "Astra for Law is now powered by GPT-6.3 Astra, our most powerful model yet."), 1);
assert.equal(db('azotaMasModell', "OpenAI has since moved Astra for Law to GPT-6.3 Astra.", "Astra for Law is now powered by GPT-6.3 Astra, our most powerful model yet."), 0);
assert.equal(db('elerhetosegValtozik', "You choose the plugins that match your process.", "Availability of partner plugins and features varies by plan, region, and workspace settings."), 1);
assert.equal(db('elerhetosegValtozik', "What you get varies by plan, region, and workspace settings.", "Availability of partner plugins and features varies by plan, region, and workspace settings."), 0);

// 20. ADAG — a valódi hibás mondatok
assert.equal(db('szervezetAlap', "You can now share any skill from the Skills page.", "Skill sharing in the Gemini app is on by default for your organization but can be disabled in the Admin console."), 1);
assert.equal(db('szervezetAlap', "Sharing is on by default for organizations; an admin can turn it off.", "Skill sharing in the Gemini app is on by default for your organization but can be disabled in the Admin console."), 0);
assert.equal(db('mcpNemSzabvany', "This installs **Zapier MCP** (a standard that lets AI tools reach your apps).", ""), 1);
assert.equal(db('mcpNemSzabvany', "This installs **Zapier MCP** (the connection that lets your agent build in your Zapier account).", ""), 0);
assert.equal(db('gyartoLeirja', "MiniMax describes this as its first model for still images.", ["https://picsart.com/blog/x/"]), 1);
assert.equal(db('gyartoLeirja', "Picsart says this is the first model MiniMax has made for still images.", ["https://picsart.com/blog/x/"]), 0);
assert.equal(db('ingyenesbenNincs', "Instant Voice Cloning works from a short sample.", "ElevenLabs offers a free plan for testing Text to Speech, but it does not include voice cloning or a commercial license."), 1);
assert.equal(db('ingyenesbenNincs', "The free plan does not include voice cloning.", "ElevenLabs offers a free plan for testing Text to Speech, but it does not include voice cloning or a commercial license."), 0);
assert.equal(db('kiserletSorsa', "Google is testing it with real people before deciding whether to keep it.", "Today, we are introducing Tabletop, a new Google Labs experiment."), 1);
assert.equal(db('kiserletSorsa', "Google calls it an experiment, so features can change.", "Today, we are introducing Tabletop, a new Google Labs experiment."), 0);
assert.equal(db('kitaltKozonseg', "Choose the one your audience will find easiest to follow.", "We are rolling out 66 new regional voices in the Gemini app."), 1);
assert.equal(db('kitaltKozonseg', "Pick a voice you can listen to for a while.", "We are rolling out 66 new regional voices in the Gemini app."), 0);

// 21. ADAG — a valódi hibás mondatok
assert.equal(db('cegNincsMegnevezve', "According to the company's announcement, AI video makes most sense for content you must repeat.", ["https://www.d-id.com/blog/when-should-businesses-use-ai-video/"]), 1);
assert.equal(db('cegNincsMegnevezve', "D-ID sells AI video tools. The company suggests one simple filter.", ["https://www.d-id.com/blog/when-should-businesses-use-ai-video/"]), 0);
assert.equal(db('cegNincsMegnevezve', "Google Meet has a new screen. The company says it is rolling out.", ["http://workspaceupdates.googleblog.com/2026/10/x.html"]), 0);
assert.equal(db('zapierIrta', "Google describes two main routes:", ["https://zapier.com/blog/gemini-api"]), 1);
assert.equal(db('zapierIrta', "Google's own pricing page lists three tiers.", ["https://zapier.com/blog/gemini-api"]), 0);
assert.equal(db('sajatTermekPartner', "It starts with ChatGPT Pro subscribers in the US, accessed through a partner called dots.", "ChatGPT Wallet will initially be available through dots for ChatGPT Pro subscribers in the US."), 1);
assert.equal(db('sajatTermekPartner', "Bank links go through a partner called Plaid.", "You can link accounts through our partner Plaid."), 0);
assert.equal(db('partnerKimarad', "OpenAI says it built the feature with American Express, Mastercard, and Visa.", "Built in partnership with American Express, Chase, Mastercard, and Visa, ChatGPT Wallet will initially be available."), 1);
assert.equal(db('partnerKimarad', "OpenAI built it with American Express, Chase, Mastercard, and Visa.", "Built in partnership with American Express, Chase, Mastercard, and Visa, ChatGPT Wallet will initially be available."), 0);
assert.equal(db('korhatarKimarad', "It starts with ChatGPT Pro subscribers in the US.", "It will initially be available to ChatGPT Pro subscribers aged 18 and older in the US."), 1);
assert.equal(db('korhatarKimarad', "It starts with ChatGPT Pro subscribers in the US who are 18 or older.", "It will initially be available to ChatGPT Pro subscribers aged 18 and older in the US."), 0);
assert.equal(db('peldaSzam', "PIXLR gives two examples that show the idea well.", "EXAMPLES: 1. Prevent copyright infringement To prevent… 2. Distraction-free composition To ensure… 3. Product focused To maintain…"), 1);
assert.equal(db('peldaSzam', "PIXLR gives three examples.", "EXAMPLES: 1. Prevent copyright infringement To prevent… 2. Distraction-free composition To ensure… 3. Product focused To maintain…"), 0);
assert.equal(db('modszerKimarad', "The negative field already means avoid these.", "You can use the list below by working these words directly into your main prompt."), 1);
assert.equal(db('modszerKimarad', "No separate field? Write the exclusions into your main prompt with words like \"without\" or \"do not include.\"", "You can use the list below by working these words directly into your main prompt."), 0);
assert.equal(db('megosztottHozzaferes', "Once it is published, you can share it with other users.", "That becomes problematic when you share the agent, because it runs with the access of the person using it."), 1);
assert.equal(db('megosztottHozzaferes', "You can share it. It then runs with the access of the person using it.", "That becomes problematic when you share the agent, because it runs with the access of the person using it."), 0);
assert.equal(db('jogosJelzes', "Write \"This bold line is a section title, but it was flagged as a visually styled heading\" to explain the situation.", ""), 1);
assert.equal(db('jogosJelzes', "Write \"This bold line is a warning, not a heading, but it was flagged as a visually styled heading.\"", ""), 0);

// 22. ADAG — a valódi hibás mondatok
assert.equal(db('masikOrszagKimarad', "The glasses have been on sale in the U.S. since December 10.", "Set for release in the U.S. and South Korea on Dec. 10 with pre-orders beginning today."), 1);
assert.equal(db('masikOrszagKimarad', "The glasses are on sale in the U.S. The Gentle Monster frames are also sold in South Korea.", "Set for release in the U.S. and South Korea on Dec. 10 with pre-orders beginning today."), 0);
assert.equal(db('tarsEszkozKimarad', "You can get directions without pulling out your phone.", "Compatibility Galaxy S, Galaxy Z Fold series running One UI 9.0 or higher, and iPhone 13 and later."), 1);
assert.equal(db('tarsEszkozKimarad', "You also need a compatible phone.", "Compatibility Galaxy S, Galaxy Z Fold series running One UI 9.0 or higher, and iPhone 13 and later."), 0);
assert.equal(db('igertKenyelem', "You won't have to download a file, open a separate app and upload it back.", "You will soon have a direct pathway from Google Drive and Gmail into Adobe Acrobat."), 1);
assert.equal(db('igertKenyelem', "It could mean fewer trips between apps.", "You will soon have a direct pathway from Google Drive and Gmail into Adobe Acrobat."), 0);
assert.equal(db('modellChromeban', "title: \"Gemini 4 Hydrogen: What Changes in Search\"\nsubtitle: \"It is already reaching Search and Chrome for many people.\"", "Starting today, Hydrogen is rolling out in Google Search. Use Gemini in Chrome to get the answers you need."), 1);
assert.equal(db('modellChromeban', "title: \"Gemini 4 Hydrogen: What Changes in Search\"\nsubtitle: \"It is already in Search and the Gemini app.\"", "Starting today, Hydrogen is rolling out in Google Search. Use Gemini in Chrome to get the answers you need."), 0);
assert.equal(db('autoModellIngyenes', "It is available in the Gemini app.", "In the Gemini app, free users will get access to Gemini 4 Hydrogen via auto model selection when it is the appropriate model for the prompt."), 1);
assert.equal(db('autoModellIngyenes', "With a free account, Gemini picks the model for you.", "In the Gemini app, free users will get access to Gemini 4 Hydrogen via auto model selection when it is the appropriate model for the prompt."), 0);
assert.equal(db('cimkeCsakJavaslat', "AI classification (where the system suggests a label based on the content).", "When a single label is automatically applied, users see Accept and Edit buttons."), 1);
assert.equal(db('cimkeCsakJavaslat', "AI classification (where the system adds a label based on the content).", "When a single label is automatically applied, users see Accept and Edit buttons."), 0);
assert.equal(db('gyorsabbKozel', "subtitle: \"It can make 4K pictures in about 10 seconds.\"\n\nIt makes a picture in under 10 seconds.", ""), 1);
assert.equal(db('gyorsabbKozel', "subtitle: \"It can make 4K pictures in under 10 seconds.\"\n\nIt makes a picture in under 10 seconds.", ""), 0);
assert.equal(db('byteDancePicsart', "According to ByteDance, it keeps images steady across many edits.", ["https://picsart.com/blog/x/"]), 1);
assert.equal(db('byteDancePicsart', "ByteDance says that in its own blind tests, the model beat the previous version.", ["https://picsart.com/blog/x/"]), 0);

// 23. ADAG — a valódi hibás mondatok
assert.equal(db('appFelsorolas', "The announcement does not list which consumer apps have adopted Scribe.", "Scribe v3 also powers ElevenAI , our app for meeting notes and dictation."), 1);
assert.equal(db('appFelsorolas', "It also powers ElevenAI, the company app for meeting notes.", "Scribe v3 also powers ElevenAI , our app for meeting notes and dictation."), 0);
assert.equal(db('nevvaltasIndulas', "Amazon Web Services (AWS) has launched AWS Quick, an AI workspace.", "That commitment is also why we’re now AWS Quick, a name that signals security."), 1);
assert.equal(db('nevvaltasIndulas', "AWS Quick is the new name of an AI workspace built only for work.", "That commitment is also why we’re now AWS Quick, a name that signals security."), 0);
assert.equal(db('adminNemOlvas', "AWS also says your conversations are private, IT admins cannot read chat transcripts.", "Your data is yours, and your conversations are private."), 1);
assert.equal(db('adminNemOlvas', "AWS also says your conversations are private.", "Your data is yours, and your conversations are private."), 0);
assert.equal(db('kesobbiBovites', "Business Agents are currently available to eligible businesses in the United States.", "Update on November 19, 2026: Ecommerce and online service businesses based outside the U.S. are now eligible to claim their business."), 1);
assert.equal(db('kesobbiBovites', "Since November 19, businesses outside the U.S. can publish one too.", "Update on November 19, 2026: Ecommerce and online service businesses based outside the U.S. are now eligible to claim their business."), 0);
assert.equal(db('elofizetesFajta', "In Google Chat, Gemini can now spot when someone suggests meeting.", "Availability Business: Business Standard and Plus Enterprise: Enterprise Standard and Plus"), 1);
assert.equal(db('elofizetesFajta', "It is limited to Business Standard and Plus.", "Availability Business: Business Standard and Plus Enterprise: Enterprise Standard and Plus"), 0);
assert.equal(db('intelligenceGmail', "Gemini Intelligence is spreading to more phones, and its Gmail and Chat tools are reaching more users.", ""), 1);
assert.equal(db('intelligenceGmail', "Gemini Intelligence is spreading to more phones. Separately, Gemini tools in Gmail are reaching more users.", ""), 0);
assert.equal(db('iranyitasIgeret', "It puts you in charge of the facts ChatGPT shows about you.", ""), 1);
assert.equal(db('iranyitasIgeret', "It lets you give ChatGPT accurate details about your company.", ""), 0);
assert.equal(db('csakAdminDont', "Check with your admin, since they control the Gmail features.", "These features will be ON by default and can be disabled by the user."), 1);
assert.equal(db('csakAdminDont', "You can turn them off yourself, and your admin can too.", "These features will be ON by default and can be disabled by the user."), 0);
assert.equal(db('csakWebenKeszul', "You can create, test, and share skills in Workspace Studio.", "Creating, editing, testing, and sharing skills are available on the web."), 1);
assert.equal(db('csakWebenKeszul', "You can only create skills on the web.", "Creating, editing, testing, and sharing skills are available on the web."), 0);
assert.equal(db('ketszerElsoKent', "Diarization is now part of the real-time model for the first time. Live also brings diarization to realtime transcription for the first time.", ""), 1);
assert.equal(db('ketszerElsoKent', "Diarization is now part of the real-time model for the first time.", ""), 0);

// 24. ADAG — a valódi hibás mondatok
assert.equal(db('adminMindenkinek', "It requires data retention by default, and an administrator must switch it on first.", "Copilot Enterprise and Copilot Business plan administrators must enable the policy."), 1);
assert.equal(db('adminMindenkinek', "On Copilot Business and Enterprise plans, an administrator must switch it on first.", "Copilot Enterprise and Copilot Business plan administrators must enable the policy."), 0);
assert.equal(db('anthropicBeszelo', "On Amazon Web Services (AWS), Anthropic says Fable 5.2 is its most capable model.", ["https://aws.amazon.com/blogs/x/"]), 1);
assert.equal(db('anthropicBeszelo', "AWS calls Fable 5.2 the most capable model from Anthropic.", ["https://aws.amazon.com/blogs/x/"]), 0);
assert.equal(db('anthropicBeszelo', "Anthropic says the data is not used for training.", ["https://www.anthropic.com/news/x"]), 0);
assert.equal(db('ketHatarido', "Eligible customers can use it through the end of the calendar year.", "under an exemption through the end of the calendar year. This is available for internal use through at least June 30, 2027."), 1);
assert.equal(db('ketHatarido', "GitHub says through the end of 2026, AWS says through at least June 30, 2027.", "under an exemption through the end of the calendar year. This is available for internal use through at least June 30, 2027."), 0);
assert.equal(db('elsoKorOrszagok', "Dropbox is adding AI that goes beyond searching your files.", "The initial rollout focuses on businesses on Standard and Advanced plans in the US, UK, and Australia, starting in English."), 1);
assert.equal(db('elsoKorOrszagok', "It starts with Standard and Advanced plans in the US, the UK, and Australia.", "The initial rollout focuses on businesses on Standard and Advanced plans in the US, UK, and Australia, starting in English."), 0);
assert.equal(db('lepesenkentJovahagy', "It can carry out a plan on your files, with your approval at each step.", "Dropbox shows users a plan to approve before making changes."), 1);
assert.equal(db('lepesenkentJovahagy', "It can carry out a plan on your files after you approve it.", "Dropbox shows users a plan to approve before making changes."), 0);
assert.equal(db('ugyfelSzam', "Dropbox shared two customer stories.", "“Fast,” said Randall Barney, CEO. “Smart,” said Brent Stickels, co-founder. “In a minute,” said Aleksandra Lason, COO."), 1);
assert.equal(db('ugyfelSzam', "Dropbox shared several customer stories.", "“Fast,” said Randall Barney, CEO. “Smart,” said Brent Stickels, co-founder. “In a minute,” said Aleksandra Lason, COO."), 0);
assert.equal(db('meglepetesIgeret', "You'll be surprised how much clearer your next AI request becomes.", ""), 1);
assert.equal(db('meglepetesIgeret', "See whether your next request becomes clearer.", ""), 0);
assert.equal(db('elemSzamElter', "subtitle: \"Amazon explains the four building blocks behind its AI agents.\"\n\n## The three main pieces\n\nText.", ""), 1);
assert.equal(db('elemSzamElter', "subtitle: \"The three building blocks behind AI agents.\"\n\n## The three main pieces\n\nText.", ""), 0);
assert.equal(db('mindenUtHiba', "Each route can leave you with a copy of the data that quietly goes out of date.", "Manual exports result in disconnected copies of data, creating data silos."), 1);
assert.equal(db('mindenUtHiba', "Manual exports leave you with separate copies of the data.", "Manual exports result in disconnected copies of data, creating data silos."), 0);

// 24. ADAG — a valódi hibás mondatok
assert.equal(db('alapbolBeKimarad', "You can turn Smart Approvals off for yourself.", "Because Smart Approvals is on by default, begin by confirming that actions are configured."), 1);
assert.equal(db('alapbolBeKimarad', "Smart Approvals is on by default, and you can turn it off for yourself.", "Because Smart Approvals is on by default, begin by confirming that actions are configured."), 0);

// 25. ADAG — a valódi hibás mondatok
assert.equal(db('aiBiraloKimarad', "Zapier is testing a middle path in Sidekick.", "The AI reviewer only steps in when your rules don’t cover a situation."), 1);
assert.equal(db('aiBiraloKimarad', "An AI reviewer steps in when your rules do not cover an action.", "The AI reviewer only steps in when your rules don’t cover a situation."), 0);
assert.equal(db('marLetezikMind', "The API also gains tools that already exist in ChatGPT:\n\n- **Image markup**: draw on a picture.\n- **SVG export**: a file format.\n", "Image markup, already available in ChatGPT, comes to the API. SVG exports make designs ready to use."), 1);
assert.equal(db('marLetezikMind', "The API also gains three tools:\n\n- **Image markup**, already in ChatGPT: draw on a picture.\n- **SVG export**: a file format.\n", "Image markup, already available in ChatGPT, comes to the API. SVG exports make designs ready to use."), 0);
assert.equal(db('alapertekKozeplepes', "Picsart describes 720p as a middle step that works well for sending a cut to a friend.", "720p is the default and works well for sharing a cut with a client."), 1);
assert.equal(db('alapertekKozeplepes', "720p is the default, and Picsart suggests it for sharing a cut.", "720p is the default and works well for sharing a cut with a client."), 0);
assert.equal(db('arElore', "Picsart's current help pages will show you which models are available and what each one costs in credits.", "Generations use Picsart credits, and the cost appears before anything runs."), 1);
assert.equal(db('arElore', "The credit cost appears before anything runs.", "Generations use Picsart credits, and the cost appears before anything runs."), 0);
assert.equal(db('tobbetTanulsz', "You will learn more from two quick drafts than from one polished attempt.", ""), 1);
assert.equal(db('tobbetTanulsz', "Compare the two drafts before you render one.", ""), 0);
assert.equal(db('meghivasosIndulas', "The option started by invitation with U.S. customers.", "Customers can sign up for texting on the landing page."), 1);
assert.equal(db('meghivasosIndulas', "The option started by invitation with U.S. customers.", "Access is by invitation in the U.S. for now."), 0);
assert.equal(db('mentettBeallitas', "Then review what it saved in your account settings so you know what it remembers.", "Tell Alexa for Shopping how you like to shop and it remembers."), 1);
assert.equal(db('mentettBeallitas', "Then review what it saved in your account settings.", "Open Settings to see saved preferences."), 0);
assert.equal(db('hamarosanKitalalt', "AWS says a third post on running these agents in a private network is coming soon.", "Part 3: Harness engineering in practice: moving Deep Insight from dev to production."), 1);
assert.equal(db('hamarosanKitalalt', "Google says mobile support is coming soon.", "Mobile support will arrive in the coming weeks."), 0);
assert.equal(db('emberiEllenor', "Deep Insight uses a coordinator, a planner, a reviewer, a supervisor, and tool agents.", "Plan Reviewer does not appear in the table because it’s a human-in-the-loop step."), 1);
assert.equal(db('emberiEllenor', "Deep Insight uses a coordinator, a planner, and a supervisor, and a person approves the plan.", "Plan Reviewer does not appear in the table because it’s a human-in-the-loop step."), 0);

// 25. ADAG — a valódi hibás mondatok
assert.equal(db('peldaMasolt', "💬 Example: \"Summarize new messages in #project-updates every weekday at 9 a.m. Eastern and send the summary to this chat.\"", "For example: “Summarize new messages in #project-updates every weekday at 9 a.m. Eastern and send the summary to this chat.” Assign a role"), 1);
assert.equal(db('peldaMasolt', "💬 Example: \"Every weekday at 9 a.m., read the new messages in #project-updates and post a short summary here.\"", "For example: “Summarize new messages in #project-updates every weekday at 9 a.m. Eastern and send the summary to this chat.” Assign a role"), 0);

// 26. ADAG — a valódi hibás mondatok
assert.equal(db('szunetelBevezetes', "The rollout is staged, with dates set for late October and November 2026.", "Update: November 3, 2026: Rollout for this feature is paused. We will post an update when it resumes."), 1);
assert.equal(db('szunetelBevezetes', "Google has paused the rollout and gives no new date.", "Update: November 3, 2026: Rollout for this feature is paused. We will post an update when it resumes."), 0);
assert.equal(db('tobbOrszagKesobb', "The updated feature is now available on Galaxy Watch and Galaxy Ring.", "the upgraded feature earns approval, paving the way for expansion to more countries"), 1);
assert.equal(db('tobbOrszagKesobb', "Samsung says more countries will follow, so check whether it works where you live.", "the upgraded feature earns approval, paving the way for expansion to more countries"), 0);
assert.equal(db('jelolesiKotelezettseg', "Decide whether viewers should be told that an avatar is AI-generated.", "Since August 2, 2026, Article 50 of the EU AI Act has required deployers to disclose."), 1);
assert.equal(db('jelolesiKotelezettseg', "In the EU, the AI Act requires a notice for deepfakes. Decide whether to label other AI-generated videos too.", "Since August 2, 2026, Article 50 of the EU AI Act has required deployers to disclose."), 0);
assert.equal(db('kulonElofizetes', "It also connects to a Gemini-powered coaching feature called Google Health Coach.", "3 Requires Google Health Premium subscription (sold separately), Google Health app, and internet connection."), 1);
assert.equal(db('kulonElofizetes', "Google Health Coach needs a separate Google Health Premium subscription.", "3 Requires Google Health Premium subscription (sold separately), Google Health app, and internet connection."), 0);
assert.equal(db('marHasznalja', "Google also says it uses these simulations to train robots and AI agents.", "Genie 4 advances on our ability to create safe training environments for robots and AI agents."), 1);
assert.equal(db('marHasznalja', "Google sees it as a step toward safer training environments for robots.", "Genie 4 advances on our ability to create safe training environments for robots and AI agents."), 0);
assert.equal(db('olvasoHallott', "If you've ever wondered how a phone app gets built, you've heard of Xcode.", ""), 1);
assert.equal(db('olvasoHallott', "Xcode is Apple's app-building tool.", ""), 0);
assert.equal(db('pontossagiSzam', "Remember that the battery and accuracy figures are Google's own claims.", "up to seven days of battery life. Check responses for accuracy; results may vary."), 1);
assert.equal(db('pontossagiSzam', "The battery figure is Google's own.", "up to seven days of battery life. Check responses for accuracy; results may vary."), 0);

// 27. ADAG — a valódi hibás mondatok
assert.equal(db('egyModellTitkos', "Brave says its Leo assistant now encrypts your prompts on your device.", "is available today in all channels. Select GLM 5.3 Flash in Brave Leo to start."), 1);
assert.equal(db('egyModellTitkos', "When you choose the GLM 5.3 Flash model in Leo, Brave encrypts your prompts on your device.", "is available today in all channels. Select GLM 5.3 Flash in Brave Leo to start."), 0);
assert.equal(db('szerverTitkosit', "- The chat is encrypted on your device before it's uploaded.", "We then encrypt the shared chat with a server-generated key that we discard."), 1);
assert.equal(db('szerverTitkosit', "- DuckDuckGo encrypts the shared copy on its server, then throws away the key.", "We then encrypt the shared chat with a server-generated key that we discard."), 0);
assert.equal(db('csomagFunkciok', "Both turn conversations into summaries and to-dos, and they can connect to Alexa+.", "With a Bee Pro subscription, users receive integrations with Amazon.com and Alexa+; suggested to-dos."), 1);
assert.equal(db('csomagFunkciok', "To-dos and the Alexa+ link need a Bee Pro subscription.", "With a Bee Pro subscription, users receive integrations with Amazon.com and Alexa+; suggested to-dos."), 0);
assert.equal(db('engedelytKi', "Bee Eclipse asks call participants for permission each time a recording starts.", "users are prompted to gain permission from call participants each time a recording is started"), 1);
assert.equal(db('engedelytKi', "Each time a recording starts, Bee reminds you to get permission from the people on the call.", "users are prompted to gain permission from call participants each time a recording is started"), 0);
assert.equal(db('nemTarolHangot', "Amazon's two new Bee devices record and summarize your conversations.", "As with all Bee devices, audio is never stored, cannot be accessed or shared."), 1);
assert.equal(db('nemTarolHangot', "Amazon's two new Bee devices listen to and summarize your conversations.", "As with all Bee devices, audio is never stored, cannot be accessed or shared."), 0);
assert.equal(db('kesobbVezetikBe', "OpenAI says it will honor a shared robots.txt signal.", "We aim to implement the signal in the coming months, and will share another update."), 1);
assert.equal(db('kesobbVezetikBe', "OpenAI plans to support the signal in the coming months.", "We aim to implement the signal in the coming months, and will share another update."), 0);
assert.equal(db('megfigyelesKit', "Safeguards and monitoring protect people who chat with the AI.", "Below, we describe how our internal monitoring system works."), 1);
assert.equal(db('megfigyelesKit', "The monitoring watches OpenAI's own agents.", "Below, we describe how our internal monitoring system works."), 0);
assert.equal(db('ertekLista', "Three of them, according to the announcement, are sound judgment, human agency, and faithfulness to human intent.", "around five underlying values: faithfulness to human intent , harm minimization , honesty and transparency"), 1);
assert.equal(db('ertekLista', "The five values are faithfulness to human intent, harm minimization, honesty and transparency, human agency, and care.", "around five underlying values: faithfulness to human intent , harm minimization , honesty and transparency"), 0);

// 28. ADAG — a valódi hibás mondatok
assert.equal(db('mintakeresIgeret', "Google also says the result is designed to be ATS-friendly.", "“Act as a professional resume writer. Keep the tone executive, clear, and ATS-friendly.\""), 1);
assert.equal(db('mintakeresIgeret', "Google's sample prompt asks for an ATS-friendly tone.", "“Act as a professional resume writer. Keep the tone executive, clear, and ATS-friendly.\""), 0);
assert.equal(db('kreditKimarad', "The extension lets you work through code scanning alerts.", "Explain and Fix consume AI credits in the same way as any other prompt."), 1);
assert.equal(db('kreditKimarad', "Explain and Fix use the AI credits in your plan.", "Explain and Fix consume AI credits in the same way as any other prompt."), 0);
assert.equal(db('nincsMegerositve', "## What isn't confirmed yet\n\nShared Automations are rolling out.", ""), 1);
assert.equal(db('nincsMegerositve', "## Availability and billing\n\nShared Automations are rolling out.", ""), 0);
assert.equal(db('tobbiKorai', "The security extension is the clearest update, and the others are still in early stages.", "GitHub Copilot Memory is now generally available on paid Copilot plans."), 1);
assert.equal(db('tobbiKorai', "Memory is fully available on paid plans, and the others are previews.", "GitHub Copilot Memory is now generally available on paid Copilot plans."), 0);
assert.equal(db('helyiNemOffline', "A local model runs on your own device.", "Local inference doesn't make your session offline."), 1);
assert.equal(db('helyiNemOffline', "A local model runs on your own device, but this does not make Copilot work offline.", "Local inference doesn't make your session offline."), 0);
assert.equal(db('atmenetiKeret', "Every change can be undone.", "Workspace customers will get promotional access to higher limits. Per-user usage limits will apply after that date."), 1);
assert.equal(db('atmenetiKeret', "Google planned per-user limits for the time after December 1, 2026.", "Workspace customers will get promotional access to higher limits. Per-user usage limits will apply after that date."), 0);

// 29. ADAG — a valódi hibás mondatok
assert.equal(db('dobozOsszefoly', "> **In short:** Google says one prompt can restyle a deck.\nThink about the last time you had to fix the same thing.", ""), 1);
assert.equal(db('dobozOsszefoly', "> **In short:** Google says one prompt can restyle a deck.\n\nThink about the last time you had to fix the same thing.", ""), 0);
assert.equal(db('kulcsHelye', "Meet had already used it for client-side encrypted calls (a privacy mode where the meeting keys stay on the participants' devices).", ""), 1);
assert.equal(db('kulcsHelye', "Meet had already used it for client-side encrypted calls, where the organization controls the encryption keys.", ""), 0);
assert.equal(db('nagykovetek', "Google asked 15 college students about their favorite Gemini features.", "So we asked 15 Google Student Ambassadors to share their favorite Gemini features."), 1);
assert.equal(db('nagykovetek', "Google asked 15 college students, all of them Google Student Ambassadors.", "So we asked 15 Google Student Ambassadors to share their favorite Gemini features."), 0);
assert.equal(db('szovegModellLepes', "Place a text node in the workflow and paste the prompt in. Connect a video node.", "At the bottom of the text node, select a large language model. Press Run."), 1);
assert.equal(db('szovegModellLepes', "Add a text node, choose a language model, and press Run.", "At the bottom of the text node, select a large language model. Press Run."), 0);
assert.equal(db('elerhetoAnyag', "The same approach applies to educators, though the details are not covered in the material available here.", ""), 1);
assert.equal(db('elerhetoAnyag', "The same script can also become homework questions.", ""), 0);
assert.equal(db('alapbolKi', "Admins can now turn on external sharing for Gemini Notebooks.", "Gemini Notebook external sharing is OFF by default and can be controlled at the domain level."), 1);
assert.equal(db('alapbolKi', "External sharing is off by default, so an admin has to turn it on.", "Gemini Notebook external sharing is OFF by default and can be controlled at the domain level."), 0);

// 30. ADAG — a valódi hibás mondatok
assert.equal(db('javitasNyoma', "\"Mapping the human brain\" is what the quest is about, not the name of a bigger program with Polar Peaks inside it.", ""), 1);
assert.equal(db('javitasNyoma', "The quest is about mapping the human brain.", ""), 0);
assert.equal(db('csuszoDatum', "The module for this third quest follows next month.", ""), 1);
assert.equal(db('csuszoDatum', "The module for this third quest was announced for November 2026.", ""), 0);
assert.equal(db('kepEsVideo', "Each one is a short 6-second animated video, so your guests get something eye-catching.", "It returns five invitations, each with a 6-second animated video."), 1);
assert.equal(db('kepEsVideo', "Each one is a still image with a matching 6-second video.", "It returns five invitations, each with a 6-second animated video."), 0);
assert.equal(db('kozosSzerver', "Connect tools to the same server. Remove anything a team no longer needs, so each tool offers only the actions that group should be able to take.", ""), 1);
assert.equal(db('kozosSzerver', "Connect tools to the same server. If one tool needs its own actions, leave it on its own server.", ""), 0);
assert.equal(db('igeretnekNevez', "The announcement is mainly a set of promises: a large open-weight model and better coding.", "The model is available today on the web."), 1);
assert.equal(db('igeretnekNevez', "The model is available now, and its weights are public.", "The model is available today on the web."), 0);
assert.equal(db('docsLiveAngol', "Docs Live drafts a document while you talk. Docs Live is on phones. Open Docs Live today.", ""), 1);
assert.equal(db('docsLiveAngol', "Docs Live drafts a document while you talk, in English only for now. Docs Live is on phones. Open Docs Live today.", ""), 0);
assert.equal(db('csomagKimarad', "Google Chat posts a recap after a meeting.", "Availability Business: Business Standard and Business Plus Enterprise: Enterprise Standard"), 1);
assert.equal(db('csomagKimarad', "Google Chat posts a recap after a meeting on Business Standard and higher plans.", "Availability Business: Business Standard and Business Plus Enterprise: Enterprise Standard"), 0);

// 31. ADAG — a valódi hibás mondatok
assert.equal(db('idokorlatKimarad', "Meet now translates speech in 63 languages.", "Speech translation is available for up to 90 minutes per meeting for eligible plans."), 1);
assert.equal(db('idokorlatKimarad', "Meet translates speech for up to 90 minutes per meeting.", "Speech translation is available for up to 90 minutes per meeting for eligible plans."), 0);
assert.equal(db('gombokHelyett', "Google's announcement doesn't describe exact screens or button placement beyond these names.", ""), 1);
assert.equal(db('gombokHelyett', "In the Studio panel, select Slide Deck and turn on the outline review.", ""), 0);
assert.equal(db('fotoHelyettKep', "Vectorize converts an existing JPEG, PNG or WebP photo into one.", "It traces any JPEG, PNG or WebP into a clean SVG."), 1);
assert.equal(db('fotoHelyettKep', "Vectorize converts an existing JPEG, PNG or WebP image into one.", "It traces any JPEG, PNG or WebP into a clean SVG."), 0);
assert.equal(db('klipHossz', "Gemini Omni is a model for making video.", "Case in point: every video is capped at 10 seconds, which limits storytelling."), 1);
assert.equal(db('klipHossz', "Each Gemini Omni clip lasts 10 seconds at most.", "Case in point: every video is capped at 10 seconds, which limits storytelling."), 0);

// 32. ADAG — a valódi hibás mondatok
assert.equal(db('koltsegMegvan', "The announcement does not list pricing, which plans include these features, or which sales platforms are connected.", "Costs are shown as a credit quote before generation."), 1);
assert.equal(db('koltsegMegvan', "You see the cost in credits before anything is made.", "Costs are shown as a credit quote before generation."), 0);
assert.equal(db('fiokNelkul', "They don't need a Gemini account to use it.", "With one click, your app is added to a new, private site draft."), 1);
assert.equal(db('fiokNelkul', "They don't need a Canva account to use it.", "Anyone can open the link without an account."), 0);
assert.equal(db('fiokNelkul', "Who can open the site depends on the sharing setting.", "With one click, your app is added to a new, private site draft."), 0);
assert.equal(db('telefonKorlat', "Gemini in Sheets on iOS reads your data and builds charts.", "Action requests, such as editing or formatting spreadsheets, are currently not supported on iPhone and iPad."), 1);
assert.equal(db('telefonKorlat', "On the phone it can't edit your spreadsheet.", "Action requests, such as editing or formatting spreadsheets, are currently not supported on iPhone and iPad."), 0);
assert.equal(db('sajatFotoKimarad', "Describe a horror scene and let the AI draw it.", "Users recreate iconic horror characters and moments — but with themselves as the subject."), 1);
assert.equal(db('sajatFotoKimarad', "Upload a photo of yourself and describe the scene.", "Users recreate iconic horror characters and moments — but with themselves as the subject."), 0);
assert.equal(db('negyszerElesebb', "That's roughly four times sharper than standard HD.", ""), 1);
assert.equal(db('negyszerElesebb', "4K has four times as many pixels as Full HD.", ""), 0);
assert.equal(db('modellMod', "Picsart's announcement describes two main modes inside Kling 4.0.", "Two models arrive together: Kling 4.0 and the reference-driven Kling 4.0 Omni."), 1);
assert.equal(db('modellMod', "Picsart added two models: Kling 4.0 and Kling 4.0 Omni.", "Two models arrive together: Kling 4.0 and the reference-driven Kling 4.0 Omni."), 0);

// 33. ADAG — a valódi hibás mondatok
assert.equal(db('lepesekTagadva', "The exact menu names and step-by-step paths inside the app are not publicly documented.", "How to make a YouTube banner in 6 steps. Step 1. Open a blank canvas."), 1);
assert.equal(db('lepesekTagadva', "Each tutorial gives the steps.", "How to make a YouTube banner in 6 steps. Step 1. Open a blank canvas."), 0);
assert.equal(db('csomagKesobb', "AI Inbox is available on Business Starter, Standard, and Plus.", "Note: AI Inbox will rollout later to Starter and Education editions in the coming months."), 1);
assert.equal(db('csomagKesobb', "Starter and Education plans get it later.", "Note: AI Inbox will rollout later to Starter and Education editions in the coming months."), 0);
assert.equal(db('hangHossz', "Try it with a 30-second voice note and a headshot.", "Length: set by the audio, from 5 to 14.8 seconds"), 1);
assert.equal(db('hangHossz', "The recording must be 5 to 14.8 seconds long.", "Length: set by the audio, from 5 to 14.8 seconds"), 0);
assert.equal(db('cimTulzas', "# AI Video Tools Just Got Faster, Quieter, and More Useful", "Every clip comes with an audio track already in it."), 1);
assert.equal(db('cimTulzas', "# Four New AI Video Tools", "Every clip comes with an audio track already in it."), 0);
assert.equal(db('aiKonnyebb', "Short, silent clips are easier for AI tools to learn from than full videos with audio.", "Recordings are silent WebM clips."), 1);
assert.equal(db('aiKonnyebb', "The clips are silent.", "Recordings are silent WebM clips."), 0);
assert.equal(db('liveNaptar', "With Gmail Live, try a question like \"What's my next meeting today?\"", ""), 1);
assert.equal(db('liveNaptar', "With Gmail Live, ask \"When is my package arriving?\"", ""), 0);
assert.equal(db('elsoNemzedek', "This is the first generation of Windows laptops where running a serious AI model locally is realistic.", "RTX Spark laptops are now available."), 1);
assert.equal(db('elsoNemzedek', "RTX Spark laptops are on sale.", "RTX Spark laptops are now available."), 0);
assert.equal(db('hovaTerVissza', "When the question is answered, the agent goes back to the next slide.", "Then the Agent picks up right where it left off."), 1);
assert.equal(db('hovaTerVissza', "When the question is answered, the agent goes back to the next slide.", "The Agent continues where it left off."), 1);
assert.equal(db('hovaTerVissza', "It continues where it stopped.", "The Agent continues where it left off."), 0);
assert.equal(db('leiratMentes', "Viewers can ask a question at any time.", "Presentation Mode saves every session with its full transcript."), 1);
assert.equal(db('leiratMentes', "D-ID saves a transcript of every session.", "Presentation Mode saves every session with its full transcript."), 0);
assert.equal(db('fiokKell', "Install it from the Chrome Web Store and send your first reference to the AI.", "You need a connected Picsart account for Drive saves and online generation."), 1);
assert.equal(db('fiokKell', "You need a Picsart account to save and create.", "You need a connected Picsart account for Drive saves and online generation."), 0);

// 34. ADAG — a valódi hibás mondatok
assert.equal(db('ketLink', "If you see two separate meeting links from the same organizer, you are eligible.", "This feature is available for viewers who have been invited to both the live stream and the main meeting."), 1);
assert.equal(db('ketLink', "You must be invited to both the live stream and the main meeting.", "This feature is available for viewers who have been invited to both the live stream and the main meeting."), 0);
assert.equal(db('frissitesKimaradt', "Skills in Workspace itself are delayed until further notice.", "Update (November 9, 2026) : Skills in Workspace have starting rolling out."), 1);
assert.equal(db('frissitesKimaradt', "Skills in Workspace began rolling out on November 9.", "Update (November 9, 2026) : Skills in Workspace have starting rolling out."), 0);
assert.equal(db('fajlKorlat', "Bring in the vertical video you want to caption.", "Input: MP4 or MOV, up to 5 minutes and 50 MB."), 1);
assert.equal(db('fajlKorlat', "It can be up to 5 minutes long and 50 MB.", "Input: MP4 or MOV, up to 5 minutes and 50 MB."), 0);
assert.equal(db('klipTartomany', "Connect a clip, the original video you want to re-render.", "Setting Range Clip length 4 to 30 seconds Reference images 1 to 30"), 1);
assert.equal(db('klipTartomany', "The clip must be 4 to 30 seconds long.", "Setting Range Clip length 4 to 30 seconds Reference images 1 to 30"), 0);
assert.equal(db('enNemTudom', "The exact menus and button names inside Flow aren't something I can map out step by step.", ""), 1);
assert.equal(db('enNemTudom', "I'll be honest: the announcement doesn't say which exact subscription tiers include this feature.", ""), 1);
assert.equal(db('enNemTudom', "Connect a clip of 4 to 30 seconds.", ""), 0);
assert.equal(db('stilusNevek', "The announcement doesn't list the 30 styles by name.", "Choose one of the 30 styles, such as Buzz, Magazine, Neon, Hustle, Closed Cap or Minima."), 1);
assert.equal(db('stilusNevek', "Buzz and Neon are two of the 30 styles.", "Choose one of the 30 styles, such as Buzz, Magazine, Neon, Hustle, Closed Cap or Minima."), 0);
assert.equal(db('geminiElozmeny', "Gemini doesn't remember past conversations once you close them.", ""), 1);
assert.equal(db('geminiElozmeny', "Your chats stay in the sidebar while History is on.", ""), 0);
assert.equal(db('geminiOsszekotok', "Then choose **Apps** — sometimes labeled **Extensions** or **Connected apps**.\n\nGemini is an assistant.", ""), 1);
assert.equal(db('geminiOsszekotok', "In Gemini, click **Customize**, then **Connectors**.", ""), 0);
assert.equal(db('eszkozonFordit', "This is a sign Samsung is investing seriously in on-device translation.", "Call Assist now includes Hungarian and Malay."), 1);
assert.equal(db('eszkozonFordit', "Call Assist now includes Hungarian and Malay.", "Call Assist now includes Hungarian and Malay."), 0);

assert.equal(db('enNemTudom', 'If any answer is "I can\'t find that in the document," ask it to point to the page.', ''), 0); // idézett MI-válasz nem az író mentegetőzése
assert.equal(db('geminiOsszekotok', "Gemini is an assistant. Go to your phone's **Settings → Apps → Default apps**.", ''), 0); // az Android saját menüje jó

// 34. ADAG — a valódi hibás mondatok
assert.equal(db('moreSettings', "In Google Family Link, select **More Settings**.", ""), 1);
assert.equal(db('moreSettings', "In Google Family Link, select **More**, then **Settings**.", ""), 0);

// 35. ADAG — a valódi hibás mondatok
assert.equal(db('utmutatoGazda', "Google also published a prompting guide alongside the release.", "Nano Banana 2.1 prompts work hardest when they play to the strengths of the model. Every prompt runs in Picsart."), 1);
assert.equal(db('utmutatoGazda', "Picsart published a prompting guide.", "Every prompt runs in Picsart."), 0);
assert.equal(db('cimPromptSzam', "# Nano Banana 2.1 in Picsart: What It Does and 14 Prompts to Try\n\nThe full list of 14 prompts lives in the guide.", ""), 1);
assert.equal(db('cimPromptSzam', "# Nano Banana 2.1: 2 Prompts to Try\n\n💬 Example: \"A poster.\"\n\n💬 Example: \"A diagram.\"", ""), 0);
// 57. ADAG (2027-01-01) — a valódi hibás mondatok, és az élő cikkek is
assert.equal(db('probaSorszam', "**A real answer to this prompt.** Our system sent it to the GPT-5.6 Luna model on December 31, 2026, filled in like this: *0. Turn this rough speech into a short email*", ""), 1);
assert.equal(db('probaSorszam', "**Valódi válasz erre a kérésre.** A rendszerünk 2026. december 31-én elküldte ezt a kérést a GPT-5.6 Luna modellnek, így kitöltve: *0. Alakítsd át ezt*", ""), 1);
assert.equal(db('probaSorszam', "**A real answer to this prompt.** Our system sent it on December 31, 2026, filled in like this: *Summarize this in 5 sentences.*", ""), 0);
assert.equal(db('idegenSor', "The glass jar arrived cracked. \"Keep the word cracked and remove the line about my mother.\"", ""), 1);
assert.equal(db('idegenSor', "Ask for a replacement or a refund. \"Keep the word cracked and remove the line about the refund.\"", ""), 0);
assert.equal(db('cimCimzett', "# How to Use AI to Explain a Confusing School Email to Your Child\n\n💬 Example: \"Here is a message from my child's school. Explain it in plain English as a short list.\"", ""), 1);
assert.equal(db('cimCimzett', "# How to Use AI to Explain the News to Your Child\n\n💬 Example: \"Explain this story to a curious child.\"", ""), 0);
for (const mappa of ['articles', 'translations']) for (const f of readdirSync(new URL('../content/' + mappa + '/', import.meta.url)).filter(f => f.endsWith('.json'))) {
  const c = JSON.parse(readFileSync(new URL('../content/' + mappa + '/' + f, import.meta.url), 'utf-8'));
  for (const md of mappa === 'articles' ? [c.article_markdown] : [c.hu, c.es]) assert.deepEqual([...A57.probaSorszam(md), ...A57.idegenSor(md), ...A57.cimCimzett(md)], [], 'élő cikk: ' + f);
}
assert.equal(db('gyengePont', "The new model brings higher resolution and more shapes.", "Small text is the weak spot Google calls out: it is often blurry at 1K."), 1);
assert.equal(db('gyengePont', "Small text is often blurry at 1K.", "Small text is the weak spot Google calls out: it is often blurry at 1K."), 0);
assert.equal(db('klipIdotartam', "The model makes short clips with sound built in.", "Clips last 5 to 15 seconds."), 1);
assert.equal(db('klipIdotartam', "It makes a clip of 5 to 15 seconds.", "Clips last 5 to 15 seconds."), 0);
assert.equal(db('fajlNev', "You feed HeyGen Video whatever you have and let the model figure out how to combine them.", "Each reference gets a name: Picture 1, Video 1, and so on."), 1);
assert.equal(db('fajlNev', "Use the names in your prompt.", "Each reference gets a name: Picture 1, Video 1, and so on."), 0);
assert.equal(db('ujraEpites', "The AI step carries over the same four capabilities.", "The migration is to recreate your agent as an AI by Zapier step."), 1);
assert.equal(db('ujraEpites', "You have to recreate the agent as an AI step.", "The migration is to recreate your agent as an AI by Zapier step."), 0);
assert.equal(db('jovahagyasHiany', "The AI is allowed to do those things on your behalf.", "Require approval before running, set per tool."), 1);
assert.equal(db('jovahagyasHiany', "You can turn on approval for each tool.", "Require approval before running, set per tool."), 0);

// 36. ADAG — a valódi hibás mondatok
assert.equal(db('tobbsegAllitas', "Most image models accept one or two visual guides.", "It accepts up to 10 reference images."), 1);
assert.equal(db('tobbsegAllitas', "Flux 3 Image accepts up to 10 reference images.", "It accepts up to 10 reference images."), 0);
assert.equal(db('refSorszam', "It lets you feed in up to 10 images.", "Each one gets a token in the order it was added, starting at ref_image_0."), 1);
assert.equal(db('refSorszam', "The first picture is called ref_image_0.", "Each one gets a token, starting at ref_image_0."), 0);
assert.equal(db('megjelenesNapja', "NVIDIA says its desktop AI computer will soon be available with 64GB of memory.", "DGX Spark 64GB is available from Acer and ASUS on Friday, Oct. 23."), 1);
assert.equal(db('megjelenesNapja', "It has been on sale since October 23, 2026.", "DGX Spark 64GB is available from Acer and ASUS on Friday, Oct. 23."), 0);
assert.equal(db('elsokKozott', "This is one of the first pieces of hardware sold specifically for that purpose.", "DGX Spark ships ready for agent development."), 1);
assert.equal(db('elsokKozott', "It is a small desktop computer.", "DGX Spark ships ready for agent development."), 0);
assert.equal(db('kulonTermek', "Connectors in Gemini Enterprise are designed to plug into business tools.", "Gemini Enterprise is a paid product (separate from Google AI Pro)."), 1);
assert.equal(db('kulonTermek', "Gemini Enterprise is a separate, paid product. Its connectors reach business tools.", "Gemini Enterprise is a paid product (separate from Google AI Pro)."), 0);
assert.equal(db('csendbenEltunik', "Keep an eye out so your saved instructions don't quietly vanish in the switch.", "Skills will eventually replace Gems."), 1);
assert.equal(db('csendbenEltunik', "Remaining Gems are turned into draft skills.", "Skills will eventually replace Gems."), 0);
assert.equal(db('fejlesztoknek', "OpenAI's new model guide shows everyday users how to pick a GPT-6 model.", "In this guide: In the API, choose effort. In the API, use Fast mode. In the API, use steering."), 1);
assert.equal(db('fejlesztoknek', "OpenAI wrote the guide for developers.", "In this guide: In the API, choose effort. In the API, use Fast mode. In the API, use steering."), 0);
assert.equal(db('kitalaltVezerlo', "In the apps most people use, this often looks like a slider or a dropdown labeled \"thinking.\"", "Choose how much effort the model spends on the task."), 1);
assert.equal(db('kitalaltVezerlo', "You choose low, medium, or high.", "Choose how much effort the model spends on the task."), 0);
assert.equal(db('modellNevek', "# How to Pick the Right AI Model\n\nPick the smallest, fastest model your account offers.", "GPT-6 Astra for the hardest work. GPT-6.1 Sol for coding. GPT-6 Luna for everyday work."), 1);
assert.equal(db('modellNevek', "# How to Pick the Right AI Model\n\nAstra is for hard work, Sol for coding, Luna for everyday tasks.", "GPT-6 Astra for the hardest work. GPT-6.1 Sol for coding. GPT-6 Luna for everyday work."), 0);
assert.equal(db('korhatar18', "Students can save their own skills.", "Note that skills in Workspace are available only to users over age 18."), 1);
assert.equal(db('korhatar18', "Students under 18 cannot use skills.", "Note that skills in Workspace are available only to users over age 18."), 0);
assert.equal(db('beepitettPelda', "Pick one built-in skill that fits your task, for example Lesson planning.", "For example, you can create a lesson planning skill to save time."), 1);
assert.equal(db('beepitettPelda', "Create a lesson planning skill.", "For example, you can create a lesson planning skill to save time."), 0);
assert.equal(db('hetekenBelul', "According to Google, skills are rolling out over the coming weeks.", "Gradual rollout starting on October 13, with expected completion by mid-November, 2026."), 1);
assert.equal(db('hetekenBelul', "The rollout ran until mid-November 2026.", "Gradual rollout starting on October 13, with expected completion by mid-November, 2026."), 0);

// 37. ADAG — a valódi hibás mondatok
assert.equal(db('valamiOlyan', "Search for the template called something like **\"Cartoon yourself\"**.", "Start with the template and clone it."), 1);
assert.equal(db('valamiOlyan', "Open the template called \"Child Photo to Cartoon Adventure Video.\"", "Start with the template and clone it."), 0);
// 36. adag: „nem engedi” valódi szabály, nem hallgatás; a „nem írja” viszont az
assert.equal(db('cegHallgat', "Google doesn't allow sharing quizzes and flashcards from work or school accounts.", ''), 0);
assert.equal(db('cegHallgat', "Google doesn't say which plans include it.", ''), 1);
// általános útmutató (nincs egyetlen forrás-eszköz): a hozzávetőleges gombnév rendben van
assert.equal(db('valamiOlyan', 'Look for a button labeled something like "New chat".', ''), 0);
assert.equal(db('sablonNev', "Search for a cartoon template.", "Start with Child Photo to Cartoon Adventure Video and clone it into your workspace."), 1);
assert.equal(db('sablonNev', "Open Child Photo to Cartoon Adventure Video.", "Start with Child Photo to Cartoon Adventure Video and clone it into your workspace."), 0);
assert.equal(db('klipHatar', "It makes a short clip with sound.", "First, clips run 3 to 10 seconds."), 1);
assert.equal(db('klipHatar', "A clip can be 3 to 10 seconds long.", "First, clips run 3 to 10 seconds."), 0);
assert.equal(db('idegenEszkozok', "Use Runway, Pika, or Kling, then cut the clips in CapCut.", "Picsart Flow is built for this shape of work."), 1);
assert.equal(db('idegenEszkozok', "Use Picsart Flow.", "Picsart Flow is built for this shape of work."), 0);
assert.equal(db('kockaszam', "Use short cross-dissolves (4–8 frames) between clips.", "Route every shot node into a single video node."), 1);
assert.equal(db('kockaszam', "Put the clips in order.", "Route every shot node into a single video node."), 0);
assert.equal(db('kerdesMinta', "Add the word \"interactive\" or \"simulate\" to your prompt.", "Users can ask Gemini to “show me” or “help me visualize” a complex concept."), 1);
assert.equal(db('kerdesMinta', "Start with \"show me\" or \"help me visualize.\"", "Users can ask Gemini to “show me” or “help me visualize” a complex concept."), 0);
assert.equal(db('csodaIgeret', "Within a week, you'll wonder how you managed without it.", ""), 1);
assert.equal(db('csodaIgeret', "Use it for tasks you already do.", ""), 0);

// 38. ADAG — a valódi hibás mondatok
assert.equal(db('regiBevezetes', "- **Patience with the rollout.** The start date is July 22, 2026 for Rapid Release domains. If you don't see the folder yet, check again later.", ""), 1);
assert.equal(db('regiBevezetes', "- **The rollout is over.** It ran in late July 2026.", ""), 0);
assert.equal(db('ujKartya', "Choose CUDA 12.1 + Pytorch 2.3.1.", ""), 1);
assert.equal(db('ujKartya', "Choose CUDA 12.1 + Pytorch 2.3.1. NVIDIA 50 Series cards need PyTorch 2.7.", ""), 0);

// 39. ADAG — a valódi hibás mondatok
assert.equal(db('forditottEredmeny', "People are spending less time cleaning up, and fewer workers feel that way means more people are actually getting real value from AI.", ""), 1);
assert.equal(db('forditottEredmeny', "The share who say AI makes them more productive also fell, from 92% to 83%.", ""), 0);
assert.equal(db('legnagyobbak', "It's one of the largest government rollouts of consumer AI tools to date, and other states will likely be watching to see how it goes.", "A new statewide agreement makes the tools available."), 1);
assert.equal(db('legnagyobbak', "Each agency decides for itself where to start.", "A new statewide agreement makes the tools available."), 0);
assert.equal(db('tesztelokKapjak', "Microsoft just refreshed the app with a cleaner design.", "The new look and the updated Copilot are rolling out to Microsoft 365 Insiders on Windows and iPad."), 1);
assert.equal(db('tesztelokKapjak', "The refresh is going to Microsoft 365 Insiders first.", "The new look and the updated Copilot are rolling out to Microsoft 365 Insiders on Windows and iPad."), 0);
assert.equal(db('sciFi', "This blends conversational AI with the kind of visual understanding we've only seen in science fiction.", ""), 1);
assert.equal(db('sciFi', "OpenAI measured real requests from July 2026.", ""), 0);

// BEKÖTVE: a hír jelzései közt van, elutasít, van leckéje és magyar neve; az író is megkapta a szabályt
const cikk = { article_markdown: 'Plugins for Claude require a paid plan. Zapier says so.\n' + rossz, original_title: 'x', _meta: { source_links: zap } };
const j = forrasHirJelzesek(cikk, 'Zapier text');
assert.ok(j.some(x => x.startsWith('THIRD_PARTY_PLAN')) && j.some(x => x.startsWith('EXAMPLE_INCOMPLETE')));
assert.ok(forrasHirJelzesek({ ...cikk, _meta: { ...cikk._meta, type: 'guide' } }, '').every(x => x.startsWith('EXAMPLE_INCOMPLETE')), 'útmutatón csak a mintakérés őre fut');
for (const k of ['SILENCE_OVERCLAIM', 'SHARE_OF_REQUESTS', 'THIRD_PARTY_PLAN', 'COUNT_TOO_NARROW', 'EXAMPLE_INCOMPLETE', 'SCOPE_WIDER', 'CLAIM_BY_OTHER', 'ACCESS_TOO_WIDE', 'DUPLICATE_LABEL']) assert.ok(BLOCKING_CODES.includes(k) && lessonFor(k + ': x') && leckeNevHu(k), k);
const iro = readFileSync(new URL('../agents/iro/agent.js', import.meta.url), 'utf-8');
for (const s of ['NUMBERS KEEP THEIR SUBJECT', 'DO NOT SPEAK FOR WHAT YOU DID NOT READ', 'EXAMPLE PROMPTS MUST WORK']) assert.ok(iro.includes(s), s);

// Élő tartalom: csak figyelmeztet (új tartalom ne állítsa meg a CI-t)
const dir = new URL('../content/articles/', import.meta.url), talalt = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
  const a = JSON.parse(readFileSync(new URL(encodeURIComponent(f), dir), 'utf-8')), m = a._meta || {};
  const x = [...allitasJelzesek(a.article_markdown, m.source_links?.length ? m.source_links : [m.source_link], ''), mintaJelzes(a.article_markdown)].filter(Boolean);
  if (x.length) talalt.push(m.slug + ': ' + x[0].slice(0, 140));
}
console.log(talalt.length ? '⚠️ élő cikkben:\n' + talalt.join('\n') : '  ✓ élő cikkek: 0 jelzés');
console.log('✅ forras-allitas.test: minden átment');
