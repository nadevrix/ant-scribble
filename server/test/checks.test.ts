import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as checks from '../src/checks.ts'
import { readable } from '../src/formulas.ts'

test('Python has to print the check itself, and the last run counts', () => {
  assert.deepEqual(checks.readProof(['RESULT: 4\nCHECK: False\n', 'RESULT: 5\nCHECK: True\n']), {
    result: '5',
    ok: true,
  })
  assert.equal(checks.readProof(['RESULT: 5\nCHECK: False\n']).ok, false)
  assert.equal(checks.readProof(['the CHECK: True was fine']).ok, false)
  assert.equal(checks.readProof([]).ok, false)
})

test('reads the ways a student writes a number', () => {
  const cases: [string, number | null][] = [
    ['3/4', 0.75],
    ['\\frac{3}{4}', 0.75],
    ['1,234.5', 1234.5],
    ['0,75', 0.75],
    ['x = -2', -2],
    ['2.5 \\times 10^{3}', 2500],
    ['$12$', 12],
    ['2x', null],
    ['', null],
    ['5/0', null],
  ]
  for (const [raw, value] of cases) assert.equal(checks.toNumber(raw), value, raw)
})

test('rounding is not a mistake, a lost sign is', () => {
  assert.equal(checks.sameNumber(1.23456, 1.23, '1.23'), true)
  assert.equal(checks.sameNumber(0.0474, 0.05, '0.05'), true)
  assert.equal(checks.sameNumber(8, -8, '-8'), false)
  assert.equal(checks.sameNumber(100, 101, '101'), false)
})

test('numbers have the last word over the opinion of the agent', () => {
  assert.equal(checks.settleVerdict('wrong', '7', '7'), 'unclear')
  assert.equal(checks.settleVerdict('right', '7', '9'), 'unclear')
  assert.equal(checks.settleVerdict('wrong', '7', '9'), 'wrong')
  assert.equal(checks.settleVerdict('unclear', '0.5', '1/2'), 'right')
  assert.equal(checks.settleVerdict('right', 'x+1', '1+x'), 'right')
  assert.equal(checks.settleVerdict('right', '7', ''), 'incomplete')
})

test('nobody is told they are wrong without proof', () => {
  assert.equal(checks.needsProof('wrong', '0.1667', '16.7%'), true)
  assert.equal(checks.needsProof('wrong', '44.1', '88.2 m'), true)
  assert.equal(checks.needsProof('wrong', '7', '9'), false)
  assert.equal(checks.needsProof('right', 'x+1', '1+x'), false)
  assert.equal(checks.settleVerdict('wrong', '7', ''), 'incomplete')
  assert.equal(checks.readSame(['SAME: False\n', 'x = 3\nSAME: True\n']), true)
  assert.equal(checks.readSame(['they are the SAME: True I think']), null)
})

test('the spelling fix cannot touch formulas or numbers', () => {
  const note = 'la derivda de $x^2$ es $2x$ [[ex:1]] y vale 3'
  const { text, kept } = checks.hideFormulas(note)
  assert.equal(text, 'la derivda de ⟦1⟧ es ⟦2⟧ ⟦3⟧ y vale 3')
  assert.equal(
    checks.safePolish(text, text.replace('derivda', 'derivada'), kept),
    note.replace('derivda', 'derivada'),
  )
  assert.equal(checks.safePolish(text, text.replace('vale 3', 'vale 4'), kept), null)
  assert.equal(checks.safePolish(text, text.replace('⟦2⟧', ''), kept), null)
  assert.equal(checks.safePolish(text, 'la derivada de ⟦2⟧ es ⟦1⟧ ⟦3⟧ y vale 3', kept), null)
})

test('only real days reach the calendar', () => {
  assert.equal(checks.isDay('2026-12-31'), true)
  assert.equal(checks.isDay('2026-02-30'), false)
  assert.equal(checks.isDay('tomorrow'), false)
})

test('a section of Wikipedia keeps its formulas whole', () => {
  const wikitext =
    "The '''area'''<ref>a</ref> is <math display=\"block\">A = \\frac{1}{2}{{b}h}</math>{{citation needed}} of a [[triangle (shape)|triangle]]."
  assert.equal(readable(wikitext), 'The area is $A = \\frac{1}{2}{{b}h}$ of a triangle.')
})

test('a fix it promised is in the text', () => {
  const said = [
    { before: 'formula:', after: 'fórmula:' },
    { before: 'mas', after: 'más' },
    { before: 'una frase entera', after: 'otra frase entera' },
    { before: 'perdida', after: 'pérdida' },
  ]
  assert.deepEqual(checks.keepPromises('La formula: es más corta, formulas no', said), {
    text: 'La fórmula: es más corta, formulas no',
    changes: [
      { before: 'formula', after: 'fórmula' },
      { before: 'mas', after: 'más' },
    ],
  })
})
