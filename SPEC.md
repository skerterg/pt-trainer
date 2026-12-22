# Portuguese sentence trainer: app spec

Dec 21, 2026 · @Jay

## How it works

A phone-friendly web app that teaches European Portuguese through about 1,000 everyday sentences, with no grammar lessons and no word lists. Every sentence is heard, read and spoken aloud, and the app checks the spoken version.

Each sentence is practised in two modes:

1. **Learn** (new sentence): the app shows the English and the Portuguese and plays native audio. The user taps the mic, repeats the sentence, and the app checks it. Replay and retry as often as wanted.
2. **Recall** (review): the app shows the English only. The user says it in Portuguese, the app checks it, then reveals the Portuguese and plays the audio either way.

After each check the user sees pass or fail, with any words that did not match highlighted.

## Sessions and review schedule

New sentences arrive in blocks of 10, but reviews follow a spaced repetition schedule rather than fixed block tests.

- **Daily session:** every review due today first, then up to 10 new sentences (the next block). The daily limit is a setting.
- **Block check:** right after learning a block, a Recall round of those 10 in shuffled order.
- **Unlocking:** the next block opens once every sentence in the current block has passed one Recall.
- **Leitner boxes:** review intervals of 1, 3, 7, 14, 30 and 90 days. A pass moves the sentence up one box. A fail sends it back to box 1, and it comes back again at the end of today’s session.
- **Stats screen:** sentences learned, reviews due today, current streak.

## Checking what was said

Version 1 compares a speech-to-text transcript with the target sentence. Version 2 adds real pronunciation scoring. Version 1 tells you whether you were understood, not how good your accent is.

**Version 1 (free, in the MVP):** the browser’s Web Speech API with language `pt-PT`. Browser support varies: it works in Chrome, but test it on your own phone on day one.

Matching rules:

1. Normalize both strings: lowercase, strip punctuation, turn hyphens into spaces (ajudar-me, pequeno-almoço), collapse spaces. Also compare with accents removed, so a recognizer quirk does not fail a correct attempt.
2. Accept any variant listed in the sentence’s `alt` field (for example digits: “São 3 e meia”).
3. Diff the two at word level (longest common subsequence). Score = matched words ÷ words in the target. Pass at 90% or more.
4. Show the diff: missing words in red, extra or wrong words in grey.
5. Offer an “I said it right” button. Recognizers misfire, so the user’s judgement wins. Log every override.

**Version 2 (paid, later):** Azure Speech pronunciation assessment, which scores each word and each phoneme against a reference text. Azure’s speech-to-text supports pt-PT ([source](https://learn.microsoft.com/azure/ai-services/speech-service/language-support)). Confirm that its pronunciation assessment list also includes pt-PT before building. Needs a small backend so the API key never sits in the browser.

## Audio

Every sentence gets a pre-generated MP3 in a European Portuguese neural voice, made once by a build script.

- Use a pt-PT neural voice from Azure or Google Cloud text-to-speech. Do not use the browser’s built-in speech synthesis: many phones fall back to a Brazilian voice.
- Two versions per sentence: normal speed and slow (about 0.75×).
- Files named by sentence id: `audio/0001.mp3`, `audio/0001-slow.mp3`.
- The script only generates files that are missing, so adding sentences later is cheap.
- Replay and slow-replay buttons are always visible.

## Data format

All sentences live in one read-only `sentences.json` file, an array of objects like this:

```json
{
  "id": 1,
  "block": 1,
  "en": "Hi, how are you?",
  "pt": "Olá, como estás?",
  "alt": [],
  "introduces": ["olá", "como", "estar"]
}
```

| Field | Type | Meaning |
| --- | --- | --- |
| id | integer | Unique. Sets the order and the audio file name |
| block | integer | The block of 10 the sentence belongs to |
| en | string | Natural English meaning |
| pt | string | European Portuguese target, as spoken |
| alt | string\[\] | Other transcripts to accept, such as digits for numbers |
| introduces | string\[\] | Base forms of words used for the first time here. For coverage tracking only, never shown |

Progress (box, due date, attempts, overrides) is stored per sentence id in IndexedDB, separate from the sentence file.

## Writing sentences 51 to 1000

Claude Code generates the rest in batches of 50 under these rules, and a native speaker skims each batch before audio is made.

1. European Portuguese only, never Brazilian forms (see the table below).
2. Each block of 10 introduces 5 to 10 new words. Every other word must already have appeared.
3. Earlier words come back in a new form: another person (falo, falas, fala), another tense (vou, fui), singular or plural, or noun versus verb (o jantar, jantar).
4. Length grows slowly: 2 to 6 words in blocks 1 to 10, up to about 12 by block 50, 15 at most after that.
5. New words come from a European Portuguese word-frequency list, most common first.
6. Everyday life in northern Portugal: cafés, shops, transport, work, neighbours, the doctor and pharmacy, paperwork at Finanças or the câmara.
7. “Tu” with friends. With strangers, the verb without a pronoun (“Pode ajudar-me?”). Do not overuse “você”.
8. Masculine speaker forms (obrigado, cansado, perdido) for now.
9. Any sentence with a number gets an `alt` entry with digits.
10. Things people actually say. No textbook lines like “The pen is on the table”.

| Brazilian (avoid) | European (use) | English |
| --- | --- | --- |
| ônibus | autocarro | bus |
| trem | comboio | train |
| banheiro | casa de banho | bathroom |
| café da manhã | pequeno-almoço | breakfast |
| celular | telemóvel | mobile phone |
| geladeira | frigorífico | fridge |
| suco | sumo | juice |
| cardápio | ementa | menu |
| equipe, time | equipa | team |
| legal | fixe | cool |
| estou fazendo | estou a fazer | I’m doing |
| me chamo | chamo-me | my name is |
| entender (everyday) | perceber | understand |
| você (with friends) | tu | you |

## Tech stack and scope

Version 1 is a static web app with no backend, installable on the phone’s home screen and usable offline.

- Vite + React + TypeScript, built as a PWA. A service worker caches the app and audio for offline use.
- Progress in IndexedDB.
- HTTPS hosting, which the microphone requires: GitHub Pages, Netlify or Cloudflare Pages all work for free.
- A Node build script that reads `sentences.json` and generates any missing MP3s through the TTS API.

Version 1 (MVP):

- [ ] Learn and Recall modes with the mic check
- [ ] Leitner scheduling and the daily session
- [ ] Pre-generated pt-PT audio, normal and slow
- [ ] Progress stored on the device
- [ ] Stats screen

Later:

- Azure pronunciation scoring
- Feminine speaker forms as a setting
- Export and import of progress as a backup
- Listen-only mode for walks and the car

## First 50 sentences

Five blocks of 10, from meeting people to talking about the past. Core verbs (estar, ter, ir, querer, fazer, gostar, poder) keep coming back in new forms. A Portuguese speaker should check them before the audio is generated. The same sentences, with `alt` and `introduces` filled in, are in `sentences.json`.

### Block 1: Meeting people

| # | English | Portuguese |
| --- | --- | --- |
| 1 | Hi, how are you? | Olá, como estás? |
| 2 | I’m fine, thanks. And you? | Estou bem, obrigado. E tu? |
| 3 | What’s your name? | Como te chamas? |
| 4 | Nice to meet you. | Muito prazer. |
| 5 | Where are you from? | De onde és? |
| 6 | I live in Vila do Conde. | Moro em Vila do Conde. |
| 7 | Do you speak English? | Falas inglês? |
| 8 | I speak a little Portuguese. | Falo um pouco de português. |
| 9 | Sorry, I don’t understand. | Desculpe, não percebo. |
| 10 | Can you repeat that more slowly, please? | Pode repetir mais devagar, por favor? |

### Block 2: At the café

| # | English | Portuguese |
| --- | --- | --- |
| 11 | I’d like a coffee, please. | Queria um café, por favor. |
| 12 | Do you want something to drink? | Queres beber alguma coisa? |
| 13 | I want a still water. | Quero uma água sem gás. |
| 14 | Do you have custard tarts? | Tem pastéis de nata? |
| 15 | I’m not hungry, but I’m thirsty. | Não tenho fome, mas tenho sede. |
| 16 | How much is this? | Quanto custa isto? |
| 17 | The bill, please. | A conta, por favor. |
| 18 | Can I pay by card? | Posso pagar com cartão? |
| 19 | This is really good! | Isto está muito bom! |
| 20 | I really like this coffee. | Gosto muito deste café. |

### Block 3: Getting around

| # | English | Portuguese |
| --- | --- | --- |
| 21 | Where’s the bathroom? | Onde fica a casa de banho? |
| 22 | Where’s the bus stop? | Onde é a paragem do autocarro? |
| 23 | I’m going to Porto tomorrow. | Vou ao Porto amanhã. |
| 24 | Are you going by metro or by car? | Vais de metro ou de carro? |
| 25 | Is it far from here? | É longe daqui? |
| 26 | No, it’s very close. | Não, é muito perto. |
| 27 | Turn right and then go straight on. | Vire à direita e depois siga em frente. |
| 28 | I’m lost. Can you help me? | Estou perdido. Pode ajudar-me? |
| 29 | What time does the next train leave? | A que horas parte o próximo comboio? |
| 30 | I want to go to the beach today. | Quero ir à praia hoje. |

### Block 4: Daily routine

| # | English | Portuguese |
| --- | --- | --- |
| 31 | What time is it? | Que horas são? |
| 32 | It’s half past three. | São três e meia. |
| 33 | I wake up early every day. | Acordo cedo todos os dias. |
| 34 | At breakfast I always drink a coffee. | Ao pequeno-almoço, bebo sempre um café. |
| 35 | I work from home on Mondays. | Trabalho em casa às segundas. |
| 36 | I’m working right now, shall we talk later? | Estou a trabalhar agora, falamos mais tarde? |
| 37 | What do you do at the weekend? | O que fazes ao fim de semana? |
| 38 | I usually go to the gym or go hiking. | Normalmente vou ao ginásio ou faço caminhadas. |
| 39 | I’m really tired today. | Hoje estou muito cansado. |
| 40 | Shall we have dinner together tomorrow? | Vamos jantar juntos amanhã? |

### Block 5: Past and plans

| # | English | Portuguese |
| --- | --- | --- |
| 41 | Yesterday I went to Porto with some friends. | Ontem fui ao Porto com uns amigos. |
| 42 | What did you do at the weekend? | O que fizeste no fim de semana? |
| 43 | I ate a francesinha and drank a beer. | Comi uma francesinha e bebi uma cerveja. |
| 44 | Have you ever been to Lisbon? | Já estiveste em Lisboa? |
| 45 | Not yet, but I want to go next year. | Ainda não, mas quero ir no próximo ano. |
| 46 | I really enjoyed the dinner. | Gostei muito do jantar. |
| 47 | I didn’t have time to go to the gym. | Não tive tempo para ir ao ginásio. |
| 48 | Tomorrow I’m going to wake up earlier. | Amanhã vou acordar mais cedo. |
| 49 | She said she’s arriving at eight. | Ela disse que chega às oito. |
| 50 | Sounds good. See you tomorrow! | Pode ser. Até amanhã! |

## Prompt for Claude Code

Export this doc as Markdown, save it as `SPEC.md` in an empty folder next to `sentences.json`, open Claude Code there, and paste:

```text
Read SPEC.md and sentences.json in this folder. Build the version 1 MVP from SPEC.md: a mobile-first Vite + React + TypeScript PWA with Learn and Recall modes, a microphone check using the Web Speech API (lang pt-PT) and the matching rules in "Checking what was said", Leitner scheduling from "Sessions and review schedule", and progress stored in IndexedDB. Also write a Node script that generates normal and slow MP3s for every sentence with a European Portuguese (pt-PT) neural voice; ask me which TTS provider to use and how to supply the API key. Start by proposing the file structure and wait for my OK before writing code.
```
