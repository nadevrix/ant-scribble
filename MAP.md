# Map of the project

Where things are and why. For what the app does, see [README.md](README.md).

```
server/   Cloudflare Worker: the ants, their limits, and the pages it serves
app/      The app: one Expo project for Android and for the browser (/app)
web/      The website, plain TypeScript and Vite
desktop/  A window around the app for Windows and Linux
door/     ant-scribble.pages.dev, which only forwards to the Worker
brand/    How the ant is drawn: Blender, then a pencil filter in Python
```

## Server

| File              | What it decides                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------- |
| `src/index.ts`    | Routes. Checks what arrives before anyone spends money on it                                 |
| `src/claude.ts`   | The only place that talks to Claude. Counts what each call cost                              |
| `src/checks.ts`   | Rules an AI must not decide: is it the same number? did the spelling ant touch a formula?    |
| `src/limits.ts`   | Money and calls per day. Sets the worst case aside before each call and returns what is left |
| `src/chat.ts`     | Accepts only the shapes of message the teacher uses                                          |
| `src/formulas.ts` | Formulas from Wikipedia, cut by section so they stay whole, cached in D1                     |
| `src/plans.ts`    | Pages per day, passes bought as a code and our own ads. Off unless `PLANS` is `on`           |
| `src/agents/`     | One file per ant: instructions, tools and the shape of the answer                            |
| `scripts/`        | `passes.mjs` makes pass codes to sell or give away                                           |
| `eval/`           | 64 exercises, 29 with a planted mistake, and the script that measures the engineer           |

Nothing about a student is stored unless they send it in a report: the database has counters, a daily key that scrambles network addresses, cached formulas, reported answers (a page report includes the text of that page) and, when plans are on, our own ads and which random device number used a pass.

## App

| Folder      | What it has                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| `src/core/` | Decisions without a screen: dates, what comes first, reminders, grades, the map, Markdown to HTML. All tested |
| `src/data/` | The notebook on disk, the boss that hands out work, the teacher's loop, photos, reminders                     |
| `src/ui/`   | Pencil-drawn pieces: boxes and folders (roughjs), ants, paper, forms, the bar that leads around               |
| `src/app/`  | Screens. The file name is the address                                                                         |

Files ending in `.web.ts` replace their neighbor in the browser. After building, `scripts/offline.mjs` writes the service worker that lets the browser version open without internet.

### How a page travels

1. `data/boss.ts` puts it in line. The boss is code, not a model.
2. The organizer reads the photo. The photo is deleted from the phone right after.
3. At the same time: she files it, the literary ant fixes the spelling and the engineer solves each exercise.
4. The teacher never waits in that line, so a student can ask while the others work.

## Decisions

- **The notebook lives on the device.** No accounts to protect, and it works offline.
- **The engineer solves without seeing the student's answer.** Otherwise it tends to agree with it. A second step compares.
- **Python has to print the check itself.** If it does not, the app says "not confirmed" instead of guessing.
- **The map is one line per note.** The teacher gets the map, not the notes, and opens the ones she needs. It is cheaper and she gets lost less.
- **No streaks.** Colony ants are never lost. An app for people with ADHD should not punish a bad week.
- **Undo gives back only what the action touched.** The ants keep working during those seconds, and their work stays.
- **A pass is a code, not an account.** It is tied to the random number of the device, so it works the same in the phone, the browser and the desktop app. A build made with `EXPO_PUBLIC_STORE=play` hides it, because that store only allows its own payments. The release workflow does not set it yet: do that before turning `PLANS` on.
- **One small model for everything** (Claude Haiku 5.5). Reading a photo and solving two exercises costs about half a cent.

## Working on it

```sh
npm install
echo 'ANTHROPIC_API_KEY=...' > server/.dev.vars
npx wrangler d1 execute ant-scribble --local --file server/schema.sql -c server/wrangler.jsonc
npm run build && npm run dev     # everything at http://localhost:8787
npm run check                    # format, types and tests
```

To try the paid side on your computer: `npx wrangler dev --var PLANS:on -c server/wrangler.jsonc`, make codes with `node server/scripts/passes.mjs 3 30` and load the `passes.sql` it writes with `npx wrangler d1 execute ant-scribble --local --file passes.sql -c server/wrangler.jsonc`.
