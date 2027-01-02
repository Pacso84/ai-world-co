// Útmutató ↔ súgó őr: a tesztmondatok az élő útmutatókban talált VALÓDI hibák (2027-01-01).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { UTMUTATO_SZABALYOK, utmutatoJelzesek } from './utmutato-allitas.js';
import { BLOCKING_CODES } from './auto-check-codes.js';
import { kapuHibak } from './javitas-kapu.js';

const proba = new Set();
/** id, [hibás mondat, súgó], [jó mondat, súgó] */
const p = (id, rossz, jo) => {
  const s = UTMUTATO_SZABALYOK.find(x => x.id === id);
  assert.ok(s, 'nincs ilyen szabály: ' + id);
  assert.ok(s.fn(rossz[0], rossz[1] || '').length, id + ' nem fogja: ' + rossz[0]);
  assert.equal(s.fn(jo[0], jo[1] || '').length, 0, id + ' tévesen fogja: ' + jo[0]);
  proba.add(id);
};
p('sugo-nem-garantal', ["Grok's help center says it can read PDFs and spreadsheets, but it cannot guarantee every figure is right, so always verify.","Grok excels at summarizing complex papers."], ["Grok's help center says it can summarize PDFs. It can still get a figure wrong, so always verify.","Grok excels at summarizing complex papers."]);
p('keppel-teli-pdf', ["If the PDF is a photo of paper pages rather than typed text, the AI may struggle to read it.","ChatGPT can analyze both text and images in PDFs, including charts."], ["If the PDF is a photo of paper pages, ChatGPT can still look at it, but you cannot search it for exact words.","ChatGPT can analyze both text and images in PDFs, including charts."]);
p('mondat-kesik-video-rovidites', ["If a sentence finishes after the scene has changed, shorten the video clip or move the audio left."], ["If a sentence finishes after the scene has changed, move the audio left or shorten the sentence."]);
p('rendszergazdas-eszkoz-csaladnak', ["The same checks apply to family or community groups on Teams.","A Microsoft Teams admin needs to approve the Bot."], ["The same questions help before a bot joins any shared chat.","A Microsoft Teams admin needs to approve the Bot."]);
p('inkognito-ugyanolyan', ["Claude answers in the same chat, and the conversation behaves like any other chat for the length of this session.","Starting an incognito chat won’t use Claude’s existing memory."], ["Claude answers in the same chat, but it does not use what it remembers about you.","Starting an incognito chat won’t use Claude’s existing memory."]);
p('torles-vegleges-sugo', ["Be sure you are finished before you delete, because the help center describes deletion as permanent.","Select More Delete video."], ["Download anything you want to keep before you delete a video.","Select More Delete video."]);
p('zarolt-beallitas-melyik', ["Settings you change on these three sites stay locked, and you can make any of them your default search engine."], ["The AI and Safe Search settings are locked on these sites, and you can make any of them your default."]);
p('hosszu-beszelgetes-atadas', ["Keep one long conversation for a single project, so each new request builds on the file you already have.","The handoff includes your request and up to 20 user turns of conversation context."], ["Start a new chat for each new file, because earlier messages are passed along too.","The handoff includes your request and up to 20 user turns of conversation context."]);
p('rovid-probamegbeszeles', ["Join one short meeting with a colleague or friend, turn on the feature, and open the notes afterward.","It is recommended for meetings of 15 minutes to a maximum of 8 hours."], ["Plan a test meeting of at least 15 minutes with a colleague.","It is recommended for meetings of 15 minutes to a maximum of 8 hours."]);
p('mac-windows-egyes-valtozat', ["In some versions, you may instead see a What's New tab in the side pane.","To turn it on in Mac, go to the What’s New tab."], ["On a Mac, open the What's New tab in the pane on the right.","To turn it on in Mac, go to the What’s New tab."]);
p('perplexity-fajlmeret', ["Files must be 40 MB or smaller.","Free users can upload files up to 25 MB. Pro and Max users up to 50 MB."], ["Files can be up to 25 MB on the Free plan and 50 MB on Pro and Max.","Free users can upload files up to 25 MB. Pro and Max users up to 50 MB."]);
p('fizetos-csomag-kitalalt', ["The help center says computer use needs a Google AI Plus, Google AI Pro, or Google AI Ultra subscription.","You must be 18 or over and use a personal Google Account. Usage limits are higher with a subscription."], ["The help center says you must be 18 or older and use a personal account.","You must be 18 or over and use a personal Google Account. Usage limits are higher with a subscription."]);
p('zapier-iranyitopult-epito', ["Sign in and look at the top of your dashboard for the AI-powered Zap builder.","In a new Classic Zap, at the top of the Zap editor, describe your desired workflow."], ["The Zapier Copilot prompt box sits at the top of the Zap editor.","In a new Classic Zap, at the top of the Zap editor, describe your desired workflow."]);
p('gem-letrehozas-megszunt', ["Click **New Gem**, the button the help article names for starting a Gem."], ["Click **Create**, then **Create manually**, on the Skills page."]);
p('meet-1080p-mindenkinek', ["Google says 1080p sending is now open to all users, but its help center still lists specific plan editions.","Only these editions can send 1080p video: Business Plus"], ["Sending 1080p video depends on your plan.","Only these editions can send 1080p video: Business Plus"]);
p('gemini-kep-ujrageneralas-modellel', ["If you have a Google AI plan, you can ask Gemini to regenerate an image using a more advanced model.","Restyle: Apply a different visual style to your image."], ["Open the image in the editor and use Erase on the part you want to remove.","Restyle: Apply a different visual style to your image."]);
p('copilot-notebooks-atnevezve', ["You can gather your chats into a single Copilot Notebook.","Copilot Notebooks is now Copilot Workspaces, a shared place."], ["Microsoft has renamed Copilot Notebooks to Copilot Workspaces.","Copilot Notebooks is now Copilot Workspaces, a shared place."]);
p('gemini-modell-ellenorzes-sugo', ["From the menu, select Show thinking steps. A panel shows the steps the model took.","At the bottom of the chat box, click the current selected model."], ["Look at the model name at the bottom of the chat box.","At the bottom of the chat box, click the current selected model."]);
p('meta-ai-atlatszo-png', ["Meta AI will usually generate a transparent version you can save as a PNG."], ["Meta AI sends back an edited picture. It does not promise a see-through file."]);
p('perplexity-foldgomb-megszunt', ["In the search box, find the **globe icon** and click or tap it.","The globe icon and Web toggle are no longer in the search bar."], ["Perplexity decides on its own where to search.","The globe icon and Web toggle are no longer in the search bar."]);
p('copilot-leiratkozas-kiemel', ["Look for the **unsubscribe** link Copilot usually highlights."], ["Ask Copilot to archive these emails."]);
p('gemini-osszekapcsolas-utvonal', ["In the Gemini app, tap your **profile picture or initial** at the top, then tap **Connected Apps**.","At the top, tap Menu Customize . If you don’t find “Customize,” first tap More . At the top, tap Connectors ."], ["Tap **Menu**, then **Customize**, then **Connectors**.","At the top, tap Menu Customize . If you don’t find “Customize,” first tap More . At the top, tap Connectors ."]);
p('android-asszisztens-google-app', ["Go to **Settings → Apps → Default apps → Digital assistant app** and pick **Gemini**.","make sure the Google app is set as your device's default assist app."], ["Under **Digital assistant app**, choose **Google**.","make sure the Google app is set as your device's default assist app."]);
p('csevegescim-mai-datum', ["Tap the chat title at the very top of the screen — it usually shows today's date by default."], ["After your first message, the chat appears in the sidebar."]);
p('m365-family-csak-elofizeto', ["You need a Microsoft 365 Personal, Family, Premium or Pro subscription.","included with your subscription, but only available to the subscription holder."], ["You need a Microsoft 365 Personal, Family, Premium or Pro subscription. With Family, only the subscription owner gets Copilot.","included with your subscription, but only available to the subscription holder."]);
p('genie-60-masodperc', ["You have 60 seconds to explore.","Duration: How long you can explore depends on the model and experience."], ["How long you can explore depends on the model.","Duration: How long you can explore depends on the model and experience."]);
p('gemini-kepernyo-gomb', ["Look for a button in the Gemini overlay that says \"Add this screen\" or something similar."], ["Open Gemini over the article and tap Ask about screen."]);
p('gemini-nem-kuld-uzenetet', ["On Android it is easy. Remember that Gemini drafts the message, but it cannot send it for you."], ["On Android, Gemini can send messages through connected apps. Check the text first."]);
p('redo-with-pro-megszunt', ["Click More, then Redo with Pro.","Click on an image in Gemini Apps to open the editor."], ["Click an image to open the editor.","Click on an image in Gemini Apps to open the editor."]);
p('meta-ai-szinkodolt-naptar', ["Meta AI will reply with a color-coded weekly calendar."], ["Meta AI writes the plan as a table. You add it to your own calendar."]);
p('kitalalt-szemelyes-tortenet', ["💬 Example: \"Make the tone more casual and add a personal story in tweet 3.\""], ["Use your own story or leave it out."]);
p('x-szal-egy-beillesztes', ["Open a new tweet composer on X, paste the thread, and schedule or post it."], ["Paste the first tweet, then click the plus button to add the next one."]);
p('supergrok-egyetlen-csomag', ["Grok is free to try. A paid plan, SuperGrok, adds higher limits."], ["Grok has a free plan with limited use. Paid plans include more."]);
p('alexa-kek-fenyre-var', ["Use an Echo. Press the microphone button on top once and wait for the ring to turn blue before you speak."], ["Use an Echo. When you say \"Alexa,\" the light ring turns blue: Alexa is listening."]);
p('alexa-egyeni-muvelet-utolso', ["One rule from Amazon's help: a custom action has to be the **last** action in a routine."], ["If two actions overlap, add a wait action after the custom action."]);
p('talalt-kepernyonev', ["tool: \"Alexa+\"\nFind the section labeled something like \"When this happens\"."], ["Select **Add an event** and follow the steps in the app."]);
p('hangfajl-minden-asszisztens', ["ChatGPT, Gemini, Claude and Copilot all accept audio file uploads on their free and paid plans."], ["ChatGPT accepts audio files only on eligible paid plans."]);
p('kitalalt-szazalek', ["AI drafts are usually 80% right and 20% wrong in tone."], ["AI drafts often miss the right tone."]);
p('fizetos-csak-hosszabb', ["A free account is enough; a paid plan just gives you longer inputs and faster replies."], ["A free account is enough for this task."]);
p('asszisztens-nem-bongeszik', ["ChatGPT and Claude have knowledge cutoff dates — they do not browse the live web the same way."], ["Some assistants link to a current website, others do not."]);
p('egy-uzenet-torlese', ["Most assistants let you tap and hold the message, revealing options such as “Delete” or “Remove”."], ["Delete the whole chat, because single prompts cannot be deleted."]);
p('youtube-link-minden-asszisztens', ["Any modern AI assistant can read the page a YouTube link points to and pull out the important parts."], ["Copy the transcript and paste it into any AI assistant."]);
p('hang-stopperben', ["Open the Clock app and switch to a stopwatch, which often has a record option."], ["Install a recorder app from the official store."]);
p('gemini-gems-projekt', ["Claude has Projects, ChatGPT has projects, Gemini has Gems."], ["Claude and ChatGPT have projects."]);
p('asszisztens-nem-lat-elot', ["The assistant cannot see live schedules or ticket availability.","Keep in mind that the AI cannot check current admission fees or store prices."], ["The assistant's answer may contain outdated opening hours."]);
p('duckai-csak-helyben', ["DuckDuckGo says these chats are stored locally on your device, not on its servers, so they may not appear on a different device."], ["By default, these chats are stored locally on your device. The optional **Sync & Backup** keeps an encrypted copy on a DuckDuckGo server."]);
p('csak-abbol-amit-beirsz', ["Check opening hours and transit times yourself before you go, because the chat only works from what you type."], ["Check opening hours yourself, because the AI's answers can be wrong or out of date. The AI only knows what you tell it about your child."]);
p('ket-perc-teljes-ido', ["- **Total time:** about 15 to 20 minutes\nThat's it: in two minutes you'll have a real plan to work from."], ["- **Total time:** about 5 minutes\nIn five minutes you'll have a real plan to work from."]);
p('kitalalt-levelsorrend', ["Long, angry emails get triaged to the bottom of the pile.", "Short, factual ones get answered first.", "The reader has 200 other emails."], ["A short, factual email is easier to act on than a long, angry one."]);
p('regisztracio-nelkul-mi', ["Copy the line items into any AI assistant. No app, no signup, no jargon."], ["Copy the line items into any AI assistant. A free account is enough."]);
p('harom-resz-igazolja', ["If those three match what the assistant told you, the rest of the summary is very likely accurate."], ["If those three match, that's a good sign, but check every other clause you rely on too."]);
p('kartyavita-hatarido', ["A chargeback is a normal consumer right, not an aggressive move, but it should usually be a last step after you've tried to resolve things directly."], ["A chargeback is a normal consumer right. In the US, the bank must receive your written notice no later than 60 days after the first statement."]);
p('valtozas-egy-szamlabol', ['Group these charges into fees, taxes, and anything that changed from my last bill: [paste your bill lines here].'], ["Group these charges. This month's lines: [paste them here]. Last month's lines: [paste them here]."]);
p('frissites-uj-beszelgetes', ["If you can't find it, just refresh the page or close and reopen the app — most assistants start you on a blank conversation by default."], ["If you can't find it, go back to the assistant's start page."]);
p('gyari-visszaallitas-ai-szavara', ["Power-cycle by unplugging instead, and only use the reset hole if the AI specifically tells you to."], ["Only use the reset hole if your provider or the router's maker tells you to."]);
p('kitalalt-rendeles-valodi-boltnak', ["Find its chat option, open a conversation, and type: “I need help changing the delivery address for order #ABCDE”."], ["Find its chat option, open a conversation, and type: “What is your return policy?”"]);
p('nev-marad-a-leirasban', ['If a description contains a personal name, such as "Transfer to Maria Lopez," you can shorten it to "Transfer" or "Maria" before you paste.'], ['If a description contains a personal name, such as "Transfer to Maria Lopez," shorten it to "Transfer" before you paste.']);
p('mvno-marka-pelda', ["**MVNO (Mobile Virtual Network Operator)** = smaller brands (think Mint, Consumer Cellular, Cricket) that rent coverage from the big carriers."], ["**MVNO (Mobile Virtual Network Operator)** = a brand that uses a big carrier's network instead of its own."]);
p('legtobben-tulfizetnek', ["Look at the coverage in your area — most people overpay because they pick by brand instead of fit.", "Promotional rates that double after 12-24 months are the most common cause of bill shock."], ["Promotional rates can jump after 12 or 24 months."]);
p('ai-bolti-ar', ["Keep in mind that the AI cannot see real store prices or sale dates where you live.", "The AI doesn't know what things cost in your local stores today."], ["Prices in the AI's answer can be wrong or out of date."]);
p('fajlnev-elsokent', ["The file name is often the first thing an AI tool sees."], ["The file name can be visible to the AI tool too."]);
p('nem-tanitott-beallitas', ["If you run a small online shop, you’ll know how to configure the chat so customers get rapid answers."], ["If you contact suppliers for work, put the order number first."]);
p('mi-nem-emlekszik', ["Either way, the assistant does not remember your business on its own, so the brief is what keeps the tone consistent."], ["Some assistants also have a memory feature, but you can't count on it to recall every rule."]);
p('allando-utasitas-egy-feladatra', ["Some assistants also let you save standing instructions in a settings or personalization area, often under a name like \"custom instructions.\" Look for something like that, but if you don't see it, don't worry; the note works everywhere."], ["Some assistants also let you save standing instructions, often under a name like \"custom instructions.\" Those can affect all your chats, so keep the deadline prompt in your note."]);
p('kuldesre-kesz-vazlat', ["Within a few minutes, you'll have a ready-to-send email draft."], ["Within a few minutes, you'll have a first draft."]);
p('sokaknak-bevalik', ["Many people do best with \"thank them, say no, and stop.\"", "Most small businesses answer the same handful of questions every week.", "It's usually faster and more effective to give the AI a clearer, more specific prompt in the chat."], ["A simple pattern is \"thank them, say no, and stop.\""]);
p('mi-kezeld-bizalmasan', ["💬 Example: \"Here are three emails I wrote. Please keep them private and use them only to learn my writing style.\""], ["💬 Example: \"Here are three emails I wrote, with names and numbers removed.\" Asking the AI to keep something private does not protect it."]);
p('sablon-mentes-a-csevegesbe', ["💬 Example: \"Save this as a template: Fix only spelling, punctuation, and grammar.\"", "Some assistants also let you keep standing instructions in a project or custom instructions area, so check whether yours offers one, and paste your pass-one rules there if it does."], ["💬 Example of a note to keep: \"Pass one: Fix only spelling, punctuation, and grammar.\""]);
p('eskuvoi-beszed-hossz', ["Most wedding speeches land best between 3 and 7 minutes, so ask for a structure that fits that window.", "Three minutes is plenty for most weddings."], ["Ask the couple or the host how much time you have, then ask for a structure that fits."]);
p('szamlaszam-az-mi-nek', ["Keep all dates, names, addresses, account numbers, and amounts exactly as they appear — do not round or reformat them."], ["Keep all dates, names, and amounts exactly as they appear.", "Cover account numbers before you share the text."]);
p('vezetes-kozben-diktalas', ["Never use hands-free typing while driving unless it is safe and legal where you live."], ["Don't follow these steps while driving, because they need you to tap and read the screen."]);
p('kitalalt-dupla-koppintas', ["Some assistants ask you to tap it twice the first time."], ["Look for a button that says to submit."]);
p('legtobben-kihagyjak', ["This is the step most people skip — and it's the one that saves you from missing a deadline.", "These are the items AI most often mistypes or \"smooths over.\""], ["This step helps you catch a deadline."]);
p('mindent-kijelol-egy-reszhez', ["This method is called chunking. You might need to use keyboard shortcuts (Ctrl+A then Ctrl+C on Windows)."], ["This method is called chunking. Drag your mouse over the section, then press Ctrl+C.", "Copy the whole document with Ctrl+A then Ctrl+C."]);
p('kitalalt-bolti-tetelar', ["A list like \"- 1 small zucchini ($2.50) – 1 block feta ($4.00)\" and a line that reads \"Total ≈ $7.70\".", "The AI will then use typical local supermarket pricing instead of US dollars or another market."], ["One list of missing items with quantities and an estimated total."]);
p('csirke-hofok-nelkul', ["Here's what I have:\nFreezer: 4 chicken thighs.\nPlan 5 dinners."], ["Freezer: 4 chicken thighs.\n\nCook the chicken to 165°F inside."]);
p('ai-nem-latja-az-idojarast', ["The AI does not know today's weather, opening hours or prices where you live.", "The AI can't see today's weather, opening hours or current prices."], ["Opening hours and prices in an AI answer can be out of date."]);
p('gyerekprofil-altalanos-utasitasba', ["If you see something similar in the settings or sidebar, paste your profile there."], ["If yours has projects, make one for these explanations and paste your profile there."]);
p('legtobben-kihagyjak', ["Then ask a second question that many people skip: which part was simplified too much?"], ["Then ask a second question: which part was simplified too much?"]);
p('sutopor-csokkentett-szorzo', ["Fix: scale these by 75–90% of your factor, then taste.", "Use about 70% of the calculated amount, then taste at the end."], ["Fix: multiply it by the same factor as the flour."]);
p('ausztral-helyszin', ["Whether you're heading to the Blue Ridge Mountains, the Grampians or the Kimberley, planning a trip takes time.", "Food needs to survive a car boot."], ["Whether you're heading to the Blue Ridge Mountains, the Ozarks or the Sierra Nevada, planning takes time."]);
p('nem-menti-a-csevegest', ["The assistant won't save this for you automatically, so you need to do it manually."], ["The chat usually stays in your history, but you may have no signal at the campsite."]);
p('legjobban-reagalnak', ["Teachers respond best to questions that sound like teamwork."], ["Questions that sound like teamwork make for a calmer talk."]);
p('rendezd-a-listat-lista-nelkul', ["Sort the list into must invite, could invite and skip this year."], ["Here is my list: [first names or initials]. Sort it into must invite, could invite and skip this year."]);
p('legtobben-kihagyjak', ["This is the step most home cooks forget, and it's where most scaled-up failures come from."], ["A pan that is too full can overflow."]);
p('ausztral-helyszin', ["I'm moving from a two-bedroom unit in Parramatta to a house.", "The AI cannot book removalists."], ["I'm moving from a two-bedroom apartment in Columbus, Ohio."]);
p('legtobbet-sporolja', ["This is the step that saves the most money and keeps your fridge from filling up."], ["This step keeps you from buying things twice."]);
p('ismeros-hang-gyorsabban', ["Kids settle faster when a familiar voice does the reading."], ["Skim it first, then read it aloud yourself."]);
p('percek-husz-helyett', ["Save a prompt so your weekly task takes two minutes instead of twenty."], ["Save a prompt so you don't write the same request again every week."]);
p('megosztott-link-nyilvanos', ["Some assistants also have a **Share** button (a link icon) that lets you send the story to yourself."], ["Some assistants also have a **Share** button (a link icon) that lets you send the story. Anyone who has the link can view it."]);

// FORDÍTÁS: a magyar/spanyol olvasónak ne adjunk angolul begépelendő kérést (2027-01-02: az esti mese cikke hat helyen
// „make it 3 minutes instead of 5”-féle mondatot diktált). Csak útmutató; a zárójeles fordítással ellátott angol parancs jó.
{
  const ANGOL_KERES = /(?<![\p{L}])(?:type|írd(?: be| hozzá| ezt)?|írj|kérd meg|kérdezd meg|beírhatod|mondatot|escribe|dile[^"“„«\n]{0,25}|añade[^"“„«\n]{0,25}|pide)\s*:?\s*\*{0,2}["“„«](?:make|rewrite|use|please|tell|write|keep|can|could|show|explain|only|add|give|summarize|list)\b[^"”»\n]{4,}["”»](?!\s*\()/giu;
  const talal = s => [...String(s || '').matchAll(ANGOL_KERES)].map(m => m[0].slice(0, 90));
  assert.equal(talal('Ha rövidebbre vágod, írd: "make it 3 minutes instead of 5".').length, 1);
  assert.equal(talal('Si lo quieres en rima, type "rewrite it as a rhyming poem."').length, 1);
  assert.equal(talal('Ha rövidebbet kérsz, írd ezt: „Rövidítsd a felére.”').length, 0);
  const TD = new URL('../content/translations/', import.meta.url);
  const rossz = readdirSync(TD).filter(f => f.startsWith('ARTICLE_GUIDE_') && f.endsWith('.json')).flatMap(f => {
    const j = JSON.parse(readFileSync(new URL(encodeURIComponent(f), TD), 'utf-8'));
    return ['hu', 'es'].flatMap(ny => talal(j[ny]).map(x => f + ' ' + ny + ': ' + x));
  });
  assert.deepEqual(rossz, [], 'angolul begépelendő kérés a magyar/spanyol útmutatóban');
}
p('harom-cimet-ellenoriz', ["Fix it by checking at least three titles against a library catalog.", "You'll know it worked when you have confirmed at least three titles."], ["Fix it by checking each title against a library catalog."]);
p('regeny-statisztika', ["These are the three big chunks almost every novel uses.", "This is the part of the outline most beginners skip.", "Romance and thriller novels tend to be shorter."], ["This part is easy to skip."]);
p('kezirat-beallitas-nelkul', ["**Sharing unpublished work without checking privacy.** Your draft is valuable."], ["Turn off **Improve the model for everyone** first.\n\n**Sharing unpublished work without checking privacy.** Check the setting."]);
p('hosszu-szoveg-mind-elolvassa', ["If the text looks too long for the box, don't worry; the AI can still read it all.", "If the text is very long, don't worry."], ["A very long transcript may not fit in one message."]);
p('nehany-jo-valasz-utan-bizhatsz', ["Once you've confirmed a few answers, you can trust the pattern and spot-check the rest."], ["Open the page for every answer you plan to rely on."]);
p('nem-kuld-emlekeztetot', ["The AI will not send reminders or sync with your apps unless you use a separate tool."], ["Don't count on a plain chat to remind you."]);
p('keep-kepszoveg', ["Open the three-dot menu and choose **Grab image text**."], ["Right-click the file, choose **Open with**, then **Google Docs**."]);
p('heti-orak-megtakaritas', ["AI can save you hours of administrative work every single week."], ["Start with the short practice note below."]);
p('nem-tud-fajlt-nyitni', ["**What the assistant cannot do:** it cannot open your file, check your data on its own."], ["From a pasted formula alone, it cannot see the rest of your file."]);
p('husz-sorbol-osszesites', ["Open the CSV in a text editor, copy the header row and the first 20 rows, and paste them."], ["Copy the header row and the first 20 rows. Totals from 20 pasted rows cover only those 20 rows."]);
p('egy-osszeg-egyezik', ["If the two match, the table is likely right."], ["If the two match, go on to the next table."]);
p('ket-harom-tetel-eleg', ["Then pick two or three action items and spot-check them yourself.", "Fix it by spot-checking two or three items every time."], ["Then check every decision and action item you plan to share."]);
p('legtobben-felrevezet', ["Assistants fill gaps with plausible names, which is the most common way these tables mislead people."], ["The table then looks finished when it isn't."]);
p('nehany-datum-eleg', ["Confirm that the first two or three dates match the days you expected.", "Open your real calendar and compare the first few dates before you add anything.", "Check the first two rows against your calendar."], ["Check the date and weekday in every row."]);
p('kezi-teljesen-megbizhato', ["If you cannot find one, adding events by hand is completely reliable."], ["You can also add the events by hand."]);
p('toredek-ido-igeret', ["Get a strong first draft in a fraction of the time.", "This technique can dramatically cut down the time you spend on administrative tasks.", "You will have a real plan in two minutes.", "After every meeting, the same trick replaces 15 minutes of re-typing notes."], ["Plan for a full read-through with your notes next to it."]);
p('zavarosabb-jobb', ["The messier the input, the more useful this trick becomes."], ["You don't need to polish it, but fix anything only you would understand."]);
p('idealis-szoszam', ["Aim for 50-2,000 words — that's the sweet spot."], ["If your notes are very long, work meeting by meeting."]);
p('mindentudo-asszisztens', ["Think of them as incredibly knowledgeable digital assistants."], ["AI assistants can state wrong things confidently."]);
p('kepre-nem-ir-szoveget', ["AI image generators are brilliant with shapes and colors, but they often struggle to spell words inside images."], ["ChatGPT and Gemini can add words to an image, but they can still misspell them."]);
p('ingyenes-kep-szabadon', ["As a general rule, images you make on free accounts are perfect for personal fun."], ["Read the tool's terms of use before you sell the image."]);
p('fotos-szakszot-nem-erti', ["- **Using photo jargon the tool may not expect.** Words like these can produce odd results."], ["- **Using photo terms you're not sure about.** Image tools can follow words like these."]);
p('legtobb-eszkoz-felhasznalo', ["Most AI image tools respond well to that.", "Most people who try AI video tools type a new description every time."], ["If you type a new description for every clip, the clips can look unrelated."]);
p('harom-klip-eleg', ["You'll know it worked when at least three clips in your batch look like they share a style."], ["You'll know it worked when you have checked every clip."]);
p('nem-latja-a-kepet', ["An AI chat assistant can't see the trend's photos unless you describe them, so your description is the whole job."], ["The assistant doesn't know which photos you've seen, so describe them in detail."]);
p('negybol-egy-valasz', ["You have four short answers written down, and at least one of them is clear enough to act on."], ["If any of the four is missing or vague, don't upload your face."]);
p('belepes-elott-ai-leiras', ["Get a quick summary of a scene before you walk into a room."], ["Hear what a travel or event photo shows."]);
p('valasz-a-kerdes-folott', ["It will display its response directly in the chat window, just above your last message."], ["The answer appears below your message."]);
p('csak-a-csevegoablakban', ["The AI lives *only* within its chat window in most cases."], ["Some assistants can connect to your email or calendar if you allow it."]);
p('nem-tud-emailt-kuldeni', ["It can draft emails, but it can't send them for you, nor can it make decisions or take actions in the real world."], ["With Gmail connected, Claude can send emails, and by default it asks for your approval first."]);
p('rejtett-talalgatas-leggyakoribb', ["Hidden guesses are the most common source of wrong answers."], ["A hidden guess can make the whole answer wrong."]);
p('rossz-valasz-homalyos-keres', ["Most bad AI replies come from vague prompts."], ["If an AI reply misses the mark, look at what your prompt left out."]);
p('osszevetes-ugyanott', ["Then send the new four-part version in the same chat."], ["Put the four parts together and send them in a new chat."]);
p('formatum-a-legerosebb', ["The fix: the format is the single biggest lever."], ["Tell the assistant what the answer should look like."]);
p('barmely-robot-hasznos', ["You will know how to phrase a request so that any AI-powered chatbot gives you a useful, on-point reply."], ["A good prompt makes a useful answer more likely. It doesn't guarantee one."]);
p('sosem-itel-turelmes', ["The AI is infinitely patient and will never judge you."], ["Ask about something you know well."]);
p('idoigeret-elokeszulet', ["## Before you start\n- A phone.\n- About 15 minutes.\n\n## Step 1 — Go\nx", "## Before you start\n- **Rough total time:** Allow about 5-7 minutes for your first guided attempt.\n", "## Before you start\n-   **About 6 minutes.**\n", "## Before you start\n- Five quiet minutes to memory-jog.\n", "## Before you start\n- **Total time: about 15 minutes**, including the check at the end.\n"],
  ["## Before you start\n- One task you can work on for 25 minutes.\n- **A video or audio file.** Files can be up to 180 minutes long.\n- **A longer meeting.** Google recommends the feature for meetings from 15 minutes up to 8 hours.\n- **A timer.** Any app works.\n\n## Step 1 — Bake\n- About 20 minutes at 350°F."]);
p('idoigeret-elokeszulet', ["## Before you start\n- A phone.\n- About three minutes the first time.\n\n## Step 1 — Go\nx"], ["## Before you start\n- A phone.\n\n## Step 1 — Go\nx"]);
p('idoigeret-torzs', ["The entire process takes 30-60 minutes.", "Setup takes about five minutes.", "You'll have a first draft in under two minutes.", "This optional extra takes about 5 more minutes to set up.", "Plan on about 30 minutes.", "Spend about 30 minutes on your memories and an outline.", '---\nsubtitle: "You can build a budget in under 15 minutes."\n---\nText.'],
  ["According to the help center, creating the clip takes a few minutes.", "This may take a few minutes.", "You'll know it worked when you can read the whole plan in under two minutes.", "💬 Example: You can cook it in 30 minutes.", "Say \"Alexa, set a timer for five minutes.\""]);
p('idoigeret-cim', ['---\ntitle: "How to Summarize a Long YouTube Video in 60 Seconds with Any AI"\n---\nx', "# How to Clean Up a Messy Old Word Document with Copilot in Ten Minutes", "# Build a stronger CV in minutes with AI"],
  ["# Getting Started with ChatGPT: Your First 15 Minutes", "# How to Ask Duck.ai for a Five-Minute Presentation Outline, Step by Step", "# Turn your Zoom call into meeting minutes with Grok"]);
// — ÚJ PRÓBA IDE —

for (const s of UTMUTATO_SZABALYOK) assert.ok(proba.has(s.id) && s.mi && s.uz, s.id + ': nincs próbája vagy leírása');
assert.equal(new Set(UTMUTATO_SZABALYOK.map(s => s.id)).size, UTMUTATO_SZABALYOK.length, 'ismétlődő azonosító');
assert.ok(BLOCKING_CODES.includes('SCOPE_WIDER'), 'a jelzés elutasít');

// BEKÖTVE: az ellenőrző és a javítás utáni zárókapu is futtatja
assert.match(readFileSync(new URL('../agents/ellenorzo/agent.js', import.meta.url), 'utf-8'), /utmutatoJelzesek\(markdown/);
assert.match(readFileSync(new URL('./javitas-kapu.js', import.meta.url), 'utf-8'), /utmutatoJelzesek\(md/);

// KORPUSZ: az élő útmutatókban nincs forrás nélkül is felismerhető hiba
const A = new URL('../content/articles/', import.meta.url), rossz = [];
for (const f of readdirSync(A).filter(f => f.endsWith('.json'))) {
  const a = JSON.parse(readFileSync(new URL(encodeURIComponent(f), A), 'utf-8'));
  if (a._meta?.type === 'guide') for (const j of utmutatoJelzesek(a.article_markdown)) rossz.push(f + ' → ' + j.slice(0, 260));
}
assert.deepEqual(rossz, [], 'hibás mondat élő útmutatóban');
console.log('✅ utmutato-allitas.test: ' + UTMUTATO_SZABALYOK.length + ' szabály rendben');
