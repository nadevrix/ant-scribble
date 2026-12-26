// What goes written on the paper: a note, or the conversation with the teacher. It is HTML because formulas are.
import { math, maybeMath, safe, toHtml } from '../core/markdown.ts'
import type { Exercise, Message, Note } from '../core/types.ts'
import { isWord, t, type Word } from '../words'

const act = (name: string, arg: string, label: string, look = 'link') =>
  `<button class="${look}" data-act="${name}" data-arg="${safe(arg)}">${label}</button>`

const same = (a: string, b: string) => {
  const key = (s: string) => s.replace(/[\s$\\,]/g, '').toLowerCase()
  return key(a) !== '' && (key(a) === key(b) || key(a).includes(key(b)) || key(b).includes(key(a)))
}

const ends = (line: string, answer: string) => {
  const bare = (s: string) => s.replace(/[\s$\\,{}]/g, '').toLowerCase()
  return bare(line).endsWith(bare(answer))
}

function notebook(e: Exercise): string {
  if (!e.work.trim() && !e.answer.trim()) return ''
  const wrong = e.comparison?.verdict === 'wrong' ? e.comparison.line : ''
  const lines = e.work.split('\n').filter((line) => line.trim())
  // The last step often ends with the answer already
  if (e.answer.trim() && !(lines.length && ends(lines[lines.length - 1], e.answer))) lines.push(e.answer)
  // The ring goes on the first line that matches. If none does, the verdict shows the line on its own.
  const at = wrong ? lines.findIndex((line) => line.length > 3 && same(line, wrong)) : -1
  const html = lines.map((line, i) =>
    i === at ? `<p class="ring"><span>${maybeMath(line)}</span></p>` : `<p>${maybeMath(line)}</p>`,
  )
  return `<div class="yours"><small>${t('yours')}</small>${html.join('')}</div>${
    wrong && at < 0 ? `<p class="ring"><span>${maybeMath(wrong)}</span></p>` : ''
  }`
}

function verdict({ comparison: c }: Exercise): string {
  if (!c) return ''
  if (c.verdict === 'right') return `<p class="stamp good">${t('isRight')}</p>`
  if (c.verdict === 'wrong') {
    const fix = c.fix ? `<small>${t('rightLine')}</small><p class="fix">${maybeMath(c.fix)}</p>` : ''
    return `<div class="wrong"><p class="stamp bad">${t('isWrong')}</p><p>${maybeMath(c.why)}</p>${fix}</div>`
  }
  if (c.verdict === 'incomplete') return `<p class="aside">${t('isIncomplete')}</p>`
  return `<p class="aside">${t('isUnclear')}</p>`
}

function solution(e: Exercise): string {
  const s = e.solution
  if (!s) return ''
  if (s.needs) return `<p class="aside">${t('missing', { what: safe(s.needs) })}</p>`
  const steps = s.steps.map(
    (step) => `<li>${maybeMath(step.say)}${step.math ? math(step.math, true) : ''}</li>`,
  )
  const sure = s.confirmed ? `<p class="sure">${t('confirmed')}</p>` : ''
  const doubt = !s.confirmed && s.kind === 'calculated' ? `<p class="doubt">${t('notConfirmed')}</p>` : ''
  return `<div class="answer"><small>${t('answer')}</small><p class="${s.confirmed ? 'crayon' : ''}">${maybeMath(s.answer)}</p>${sure}${doubt}</div>
    ${steps.length ? `<details><summary>${t('steps')}</summary><ol>${steps.join('')}</ol></details>` : ''}`
}

/** Notebooks number their exercises, and the card already has its own number. */
const NUMBERED = /^\s*(exercise|ejerci[sc]io|problem|problema|ej|ex)\.?\s*\d*\s*[:.)-]\s*/i

function exercise(note: Note, n: number): string {
  const e = note.exercises[n - 1]
  if (!e) return ''
  const busy =
    e.state === 'done'
      ? ''
      : e.state === 'fail'
        ? `<p class="doubt">${t('failed')}</p>`
        : `<p class="busy">${t('solving')}…</p>`
  const wrong = e.comparison?.verdict === 'wrong'
  // The mistake comes before the solution, but the student sees their own work first.
  return `<section class="ex"><h3>${t('exercise', { n })}</h3><div>${toHtml(e.statement.replace(NUMBERED, ''))}</div>${notebook(e)}${busy}${verdict(e)}${solution(e)}
    <p class="acts">${e.state === 'done' ? act('ask', String(n), t('askThis')) : ''}${wrong ? act('share', String(n), t('share')) : ''}</p>
    ${e.state === 'done' ? `<p class="acts">${act('report', String(n), t('report'), 'flag')}</p>` : ''}</section>`
}

const key = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '')

export function notePage(note: Note, original: boolean): string {
  const lines = (original ? note.original : note.body).trimStart().split('\n')
  // The title is already on top of the screen.
  if (/^#{1,3}\s/.test(lines[0]) && key(lines[0]) === key(note.title)) lines.shift()
  const text = lines.join('\n')
  const placed = new Set([...text.matchAll(/\[\[ex:(\d+)\]\]/g)].map((match) => Number(match[1])))
  const rest = note.exercises.map((_, i) => i + 1).filter((n) => !placed.has(n))
  const marks = /\{\{|\[\?\]/.test(text) ? `<p class="aside">${t('thereIsGuess')}</p>` : ''
  const changes = note.changes.length
    ? `<details class="fixed"><summary>${t('whatFixed')} (${note.changes.length})</summary><ul>${note.changes
        .map((c) => `<li><s>${safe(c.before)}</s> → <b>${safe(c.after)}</b></li>`)
        .join('')}</ul>${act('original', '', t(original ? 'seeFixed' : 'seeOriginal'))}</details>`
    : ''
  return `${toHtml(text, { exercise: (n) => exercise(note, n) })}${rest.map((n) => exercise(note, n)).join('')}${marks}${changes}
    <p class="acts">${act('report', '', t('reportNoteLink'), 'flag')}</p>`
}

export function chatPage(messages: Message[], notes: Record<string, Note>): string {
  return messages
    .map((m) => {
      if (m.role === 'user') {
        const trouble = m.problem && isWord(m.problem) ? t(m.problem) : t('failed')
        const again = m.problem ? `<p class="doubt">${trouble} ${act('again', m.id, t('tryAgain'))}</p>` : ''
        return `<div class="me"><p>${safe(m.text).replace(/\n/g, '<br>')}</p></div>${again}`
      }
      const uses = m.uses
        .map((use) => `use_${use.tool}`)
        .map((word, i) =>
          isWord(word) ? `<li>${t(word as Word, { label: safe(m.uses[i].label) })}</li>` : '',
        )
        .join('')
      const cite = (id: string) =>
        notes[id] ? act('open', id, safe(notes[id].title || t('newPage')), 'cite') : ''
      return `<div class="she">${uses ? `<ul class="uses">${uses}</ul>` : ''}${toHtml(m.text, { note: cite })}
        <p class="acts">${act('report', m.id, t('report'), 'flag')}</p></div>`
    })
    .join('')
}
