import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as dates from '../src/core/dates.ts'
import { standing } from '../src/core/grades.ts'
import { agendaOf, mapOf, noteForAgents, search } from '../src/core/map.ts'
import { inline, maybeMath, packPage, toHtml, unpackPage } from '../src/core/markdown.ts'
import { alarms, mostUrgent } from '../src/core/order.ts'
import { plain } from '../src/core/plain.ts'
import { eventFrom, foldersFrom, noteFrom, subjectsFrom } from '../src/core/repair.ts'
import type { Event, Note } from '../src/core/types.ts'

const now = new Date(2026, 11, 26, 9, 0)
const event = (over: Partial<Event>): Event => ({
  id: 'e1',
  title: 'Exam',
  subject: '',
  kind: 'exam',
  date: '2027-01-08',
  time: '',
  written: '',
  note: '',
  done: false,
  steps: [],
  ...over,
})
const note = (over: Partial<Note>): Note => ({
  id: 'n1',
  title: 'Integrals',
  body: 'Hello [[ex:1]]',
  original: '',
  changes: [],
  exercises: [],
  subject: 'Calculus',
  topic: 'Integrals',
  level: 2,
  line: 'By parts',
  created: 1,
  opened: 0,
  stages: { read: 'done', polish: 'done', file: 'done' },
  problem: '',
  wish: '',
  hasPhoto: false,
  typed: '',
  edited: false,
  ...over,
})

test('days survive month ends and midnight', () => {
  assert.equal(dates.addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(dates.daysUntil('2026-12-27', new Date(2026, 11, 26, 23, 59)), 1)
  assert.equal(dates.isDay('2026-02-30'), false)
  assert.deepEqual(['9', '9:30', '930', '9pm', '12am', '25', 'x'].map(dates.readTime), [
    '09:00',
    '09:30',
    '09:30',
    '21:00',
    '00:00',
    '',
    '',
  ])
})

test('a month is whole weeks that start on Monday', () => {
  const grid = dates.monthGrid(2027, 0)
  assert.equal(grid[0][0], '2026-12-28')
  assert.equal(grid.at(-1)!.at(-1), '2027-01-31')
  assert.ok(grid.every((week) => week.length === 7 && dates.dateOf(week[0]).getDay() === 1))
})

test('an exam in three days goes before a reading for tomorrow, and nothing past or done shows up', () => {
  const exam = event({ id: 'a', date: '2026-12-29' })
  const reading = event({ id: 'b', kind: 'reading', date: '2026-12-27' })
  assert.equal(mostUrgent([reading, exam], now)?.id, 'a')
  assert.equal(mostUrgent([event({ date: '2026-12-20' }), event({ done: true })], now), undefined)
})

test('reminders come in a row, stay out of the night and stop when it is done', () => {
  const settings = { remind: 'all' as const, quietFrom: 22, quietTo: 7 }
  const list = alarms([event({ time: '10:00' })], settings, now)
  assert.deepEqual(
    list.map((a) => a.days),
    [7, 3, 1, 0],
  )
  assert.equal(list[3].at.getHours(), 8)
  assert.equal(alarms([event({ time: '07:30' })], settings, now)[3].at.getHours(), 7)
  assert.equal(alarms([event({ done: true })], settings, now).length, 0)
  assert.equal(alarms([event({})], { ...settings, remind: 'none' }, now).length, 0)
})

test('by default only the next thing gets the whole row', () => {
  const settings = { remind: 'next' as const, quietFrom: 22, quietTo: 7 }
  const list = alarms([event({ id: 'far', date: '2027-02-01' }), event({ id: 'near' })], settings, now)
  assert.equal(list.filter((a) => a.event.id === 'near').length, 4)
  assert.equal(list.filter((a) => a.event.id === 'far').length, 1)
})

test('how much is needed to pass', () => {
  const subject = (grades: [number, number][]) => ({
    name: 'x',
    max: 100,
    pass: 51,
    grades: grades.map(([score, weight], i) => ({ id: String(i), name: '', score, weight })),
  })
  assert.equal(standing(subject([[40, 50]])).need, 62)
  assert.equal(standing(subject([[90, 60]])).state, 'passed')
  assert.equal(standing(subject([[10, 80]])).state, 'closed')
  assert.equal(standing(subject([])).state, 'empty')
})

test('the map says what was wrong, and search ignores accents', () => {
  const wrong = { verdict: 'wrong' as const, line: '2+2=5', why: 'Bad sum', fix: '4' }
  const solution = {
    kind: 'calculated' as const,
    needs: '',
    steps: [],
    answer: '4',
    number: '4',
    how: '',
    confirmed: true,
  }
  const n = note({
    title: 'Integración',
    exercises: [{ statement: '2+2', work: '2+2=5', answer: '5', state: 'done', solution, comparison: wrong }],
  })
  assert.match(mapOf([n]), /Calculus\n {2}Integrals\n {4}\(n1\) L2 By parts \[1 notebook mistake corrected\]/)
  assert.match(noteForAgents(n), /WRONG at "2\+2=5"/)
  assert.equal(search([n], 'integracion')[0].id, 'n1')
  assert.match(agendaOf([event({})], now), /2027-01-08 exam: Exam, in 13 days/)
})

test('nothing in a note can become code', () => {
  const html = toHtml('<script>alert(1)</script> {{<img onerror=x>}} `<b>` [[note:n1]]', {
    note: (id) => `<button data-arg="${id}">`,
  })
  assert.doesNotMatch(html, /<script|<img/)
  assert.match(html, /<button data-arg="n1">/)
})

test('formulas, lists and marks', () => {
  const html = toHtml('## Title\n- one $x^2$\n- two\n\nword [?] {{maybe}}\n\n[[ex:1]]', {
    exercise: (n) => `<div>${n}</div>`,
  })
  assert.match(html, /<h3>Title<\/h3>/)
  assert.match(html, /<ul><li>one <span class="katex">/)
  assert.match(html, /<mark class="unread">\?<\/mark> <span class="guess">maybe<\/span>/)
  assert.match(html, /<div>1<\/div>/)
  assert.match(inline('costs $5 and 3'), /costs \$5 and 3/)
  assert.match(inline('$\\badcommand{$'), /<code>/)
})

test('formulas without dollar signs, and formulas where only text fits', () => {
  assert.match(maybeMath('= x e^x - e^x'), /class="katex"/)
  assert.equal(maybeMath('= [x e^x + e^x] from 0 to 1'), maybeMath('= [x e^x + e^x]_{0}^{1}'))
  assert.equal(maybeMath('= [x e^x + e^x] de 0 a 1'), maybeMath('= [x e^x + e^x]_{0}^{1}'))
  assert.equal(maybeMath('v^2 de la caja'), 'v<sup>2</sup> de la caja')
  assert.equal(
    maybeMath('<b>Photosynthesis</b> makes sugar'),
    '&lt;b&gt;Photosynthesis&lt;/b&gt; makes sugar',
  )
  assert.equal(plain('$\\int_0^1 x e^x\\,dx$'), '∫₀¹ x eˣ dx')
  assert.equal(plain('\\frac{a+b}{2} \\cdot \\pi r^{2}'), '(a+b)/2 · π r²')
})

test('the page and its exercises travel together and come back apart', () => {
  const packed = packPage('Hello\n\n[[ex:1]]', ['one 1', 'two'])
  assert.deepEqual(unpackPage(packed, 2), { body: 'Hello\n\n[[ex:1]]', statements: ['one 1', 'two'] })
  assert.equal(unpackPage(packed.replace('[[ex:2]]', ''), 2), null)
  assert.deepEqual(unpackPage('Only text', 0), { body: 'Only text', statements: [] })
})

test('a damaged copy loses pieces but never breaks the app', () => {
  assert.equal(noteFrom({ id: '../x', body: 'a' }), null)
  assert.equal(noteFrom('n1'), null)
  const fixed = noteFrom({
    id: 'n3',
    title: 7,
    exercises: [null, { state: 'done', statement: 'a' }, 'x'],
    stages: { read: 'run' },
  })!
  assert.equal(fixed.title, '')
  assert.deepEqual(
    fixed.exercises.map((e) => e.state),
    ['wait'],
  )
  assert.deepEqual(fixed.stages, { read: 'wait', polish: 'wait', file: 'wait' })
  assert.ok(mapOf([{ ...fixed, subject: 'A' }]).includes('(n3)'))
  const e = eventFrom({ id: 'e1', date: 'tomorrow', time: 5, kind: 'party', steps: [{ minutes: 'a' }] })!
  assert.deepEqual([e.date, e.time, e.kind, e.steps[0].minutes], ['', '', 'other', 5])
  assert.deepEqual(foldersFrom([{ topic: 'x' }, { subject: 'A', topic: null }]), [
    { subject: 'A', topic: '' },
  ])
  assert.equal(subjectsFrom([{ name: 'A', max: 0 }])[0].max, 1)
  assert.deepEqual(noteFrom(note({}))!.id, 'n1')
})

test('a huge notebook still sends a map the server accepts', () => {
  const many = Array.from({ length: 900 }, (_, i) =>
    note({ id: `n${i}`, line: `A long line that says what note number ${i} is about, with details` }),
  )
  const map = mapOf(many)
  assert.ok(map.length <= 40_000)
  assert.ok(map.endsWith('search for them)'))
  assert.ok(!map.split('\n').some((line) => line.includes('(n') && !line.includes('about')))
})
