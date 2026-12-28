# Portuguese sentence trainer

A phone-friendly web app for learning European Portuguese by hearing and saying everyday sentences. The full design is in [SPEC.md](SPEC.md).

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Installs the dependencies (once) |
| `npm run dev` | Runs the app locally |
| `npm test` | Runs the automated tests |
| `npm run build` | Builds the finished app into `dist/` |
| `npm run audio` | Makes the missing MP3s. Add `-- --dry-run` to only list them |
| `npm run audio -- --force 12,32` | Remakes the audio of sentences 12 and 32 |

The audio script needs `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`, see [.env.example](.env.example). Never commit a real key.

## Publishing

Every push to `main` tests, builds and publishes the app to GitHub Pages. This needs one setting: in the repository, open Settings → Pages and set Source to "GitHub Actions".

## Practising

- **Learn:** hear the sentence, repeat it, continue.
- **Recall:** see the English, say the Portuguese aloud or in your head, show the answer, then mark whether you knew it.
- The microphone check described in SPEC.md is optional and off by default. Turn it on in Settings. It needs internet and a browser with speech recognition, such as Chrome.

## How reviews work

- After a session you can learn 10 more, as often as you like. The daily number in Settings only decides what a normal session contains.
- A new sentence enters box 1 when it passes the block check. Each pass on a later review moves it up a box: 1, 3, 7, 14, 30, then 90 days.
- The Blocks screen repeats any learned block at any time. Knowing a sentence before it is due does not change its schedule, but missing it sends it back to box 1.
- A fail sends it back to box 1. It repeats at the end of the session until it passes, and is then due the next day.
- Microphone problems, such as no connection or silence, never count as a fail.
- Progress is stored in the browser. With an account it is also saved online and shared between devices.

## Accounts

Optional sign-in with Firebase (email and password). The section in Settings appears once `src/firebase-config.ts` holds a project.

- The app always works from the copy on the device, also offline, and syncs when it can. For each sentence the most recent answer wins.
- Each account is one Firestore document, `users/{uid}`. [firestore.rules](firestore.rules) lets only its owner read or change it. Changes to that file must be pasted into the Firebase console by hand.
- The microphone setting and the log of attempts stay on the device.
