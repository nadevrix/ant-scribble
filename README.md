<img src="web/public/cover.png" alt="Ant Scribble: messy notes in, clear lessons out. It even tells you when your notebook is wrong." />

**[Try it in the browser](https://ant-scribble.pages.dev/app)** · [Watch the 2-minute video](https://www.youtube.com/watch?v=OYofsl1lfZI) · [Devpost](https://devpost.com/software/ant-scribble) · [Website](https://ant-scribble.pages.dev) · [Android, Windows and Linux](https://github.com/nadevrix/ant-scribble/releases/latest)

Free, no account. Built by one student for ForgeHacks December 2026.

## The problem

You copy the board in a hurry. At home the page is crooked, half of it is a scribble and one minus sign got lost on the way. You study it anyway, and you learn the mistake.

For students with ADHD there is a second wall: a pile of loose pages and a full to-do list, where starting is harder than understanding.

## What it does

Take a photo of the page, however ugly. Then:

1. **It tells you if your notebook is wrong.** Every exercise is solved again with Python, without looking at your answer. If yours doesn't match, the exact line where it went off gets a red circle.
2. **It files the page** by subject, topic and difficulty, fixes the spelling and puts the exam date from the corner on your calendar.
3. **It shows one single thing to do.** The first step always takes two minutes, and the time left is a pencil that gets shorter.
4. **You can ask while it works.** The teacher opens only the notes she needs, says which ones she used and checks her math with Python.

<img src="docs/screens.webp" alt="Four screens: the ants find a mistake in the first page, the single thing to do now, a note with the wrong line circled in red, and the teacher explaining it." />

It never loses a streak because there are none. Reminders stop when you say you did it, and what you remove, move, rename or edit can be undone.

## How the ants work

Four agents share the work, and a boss written in plain code hands it out. All of them run on Claude Haiku 5.5.

```mermaid
flowchart LR
  photo([Photo or text]) --> organizer
  organizer[Organizer<br/>reads the page, finds dates] --> filing[Organizer<br/>picks the folder]
  organizer --> literary[Literary<br/>fixes the spelling]
  organizer --> engineer[Engineer<br/>solves with Python]
  engineer --> compare[Engineer<br/>compares with the notebook]
  filing --> notebook[(Notebook<br/>on the device)]
  literary --> notebook
  compare --> notebook
  student([Student]) <--> teacher[Teacher<br/>the only one who talks]
  teacher <--> notebook
  teacher --> engineer
```

The interesting part is what the AI is **not** allowed to decide:

| Risk                                 | What stops it                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| The model agrees with a wrong answer | The engineer solves it first, without seeing the student's work. Comparing is a separate call           |
| It says it checked, but didn't       | Python has to print the check itself. If it doesn't, the app shows "not confirmed"                      |
| The verdict contradicts the numbers  | When both answers are numbers, code compares them and has the last word                                 |
| It calls a correct answer wrong      | Python has to show that both answers differ. Without that proof there is no red circle                  |
| The spelling fix changes a formula   | Formulas are hidden before the text is sent. If one number or mark moves, the correction is thrown away |
| It guesses a word it can't read      | It writes `[?]`, or marks the word as deduced. Never with numbers                                       |
| It invents a date                    | Unsure dates are asked: "Is it Friday, January 8?"                                                      |
| The teacher loses track of 200 notes | She gets a map with one line per note and opens the ones she needs                                      |
| Someone runs up the bill             | The worst possible cost is set aside before each call, per network and per day                          |

Reading a page and solving its two exercises costs about **$0.004**.

## Does it work?

We wrote 64 exercises from calculus, algebra, physics, chemistry and statistics, planted a mistake in 29 of them, and ran them all twice:

|                              |          |
| ---------------------------- | -------- |
| Planted mistakes found       | 58 of 58 |
| Exact line quoted            | 56 of 58 |
| Correct answers accepted     | 68 of 70 |
| Correct answers called wrong | 0 of 70  |

In the two that are missing the app never said "wrong": it left both as unclear. In the first version two correct answers were called wrong, which is why Python now has to prove it. 28 of the exercises were written after that change.

These are typed exercises, not photos, and we wrote them ourselves. The exercises, the script and every answer are in [`server/eval`](server/eval). An exercise takes about 8 seconds and costs about $0.002.

## Privacy

Notes, dates and grades live on your device. Photos and text go to Claude only while the ants work, and our server doesn't keep them. The one exception is a report you choose to send: that answer and what you write are saved so we can look at it. Photos are deleted from the app as soon as they are read. [The details](https://ant-scribble.pages.dev/privacy).

Without internet you can still read your notes, folders and calendar. New pages wait in line until the connection is back.

Ant Scribble is a study tool. It does not diagnose or treat ADHD, and it can be wrong: that is why it shows its steps.

## Run it

You need Node 24 and a [Claude API key](https://platform.claude.com).

```sh
npm install
echo 'ANTHROPIC_API_KEY=...' > server/.dev.vars
npx wrangler d1 execute ant-scribble --local --file server/schema.sql -c server/wrangler.jsonc
npm run build && npm run dev     # http://localhost:8787
npm test
```

[MAP.md](MAP.md) explains where everything is and why.

**Built with** TypeScript, Expo and React Native, Cloudflare Workers and D1, Electron, the Claude API with code execution, KaTeX and Rough.js.

## Credits

- 3D ant by [mujtaba-io](brand/README.md) (CC0), redrawn in pencil with our own filter. See [`brand/`](brand).
- Icons: [Streamline Freehand](https://www.streamlinehq.com) (CC BY 4.0).
- Fonts (OFL): Cabin Sketch, Patrick Hand, and Atkinson Hyperlegible Next, which the Braille Institute made for people who struggle to read.
- Made with help from Claude Code.
