import { useState } from 'react'
import { View } from 'react-native'
import { short, standing } from '../core/grades.ts'
import { changeSubject, newId, subjectOf, undoable, useStore } from '../data/store'
import { useWords } from '../words'
import { Field, IconButton, InkLink, PencilButton, Row, Say } from './basics'
import { Sketch } from './Sketch'
import { Sheet } from './screen'
import { color } from './theme'

const numberOf = (text: string) => Number(text.replace(',', '.'))

/** The question of every student: how much do I need to pass? */
export function Grades({ name }: { name: string }) {
  const t = useWords()
  useStore((s) => s.subjects)
  const subject = subjectOf(name)
  const [open, setOpen] = useState(false)
  const [what, setWhat] = useState('')
  const [score, setScore] = useState('')
  const [weight, setWeight] = useState('')
  const now = standing(subject)
  const text =
    now.state === 'empty'
      ? t('gradeEmpty')
      : now.state === 'passed'
        ? t('gradePassed')
        : now.state === 'closed'
          ? t('gradeClosed')
          : t('needToPass', { n: short(now.need!), max: subject.max })
  const valid =
    numberOf(score) >= 0 &&
    numberOf(score) <= subject.max &&
    numberOf(weight) > 0 &&
    numberOf(weight) <= now.left &&
    !!score
  const add = () => {
    const grade = {
      id: newId('g'),
      name: what.trim() || t('exam'),
      score: numberOf(score),
      weight: numberOf(weight),
    }
    changeSubject(name, { grades: [...subject.grades, grade] })
    setWhat('')
    setScore('')
    setWeight('')
  }
  return (
    <Sketch
      fill={color.sheet}
      width={1.6}
      seed={31}
      inner={{ paddingHorizontal: 20, paddingVertical: 14, gap: 4 }}
    >
      <Say voice={now.state === 'empty' ? 'text' : 'strong'}>{text}</Say>
      {now.state !== 'empty' && (
        <Say voice="small">{t('gradeSoFar', { n: short(now.earned), left: short(now.left) })}</Say>
      )}
      <InkLink label={now.state === 'empty' ? t('addGrade') : t('grades')} onPress={() => setOpen(true)} />
      <Sheet open={open} title={`${t('grades')}: ${name}`} onClose={() => setOpen(false)}>
        <Say voice="strong">{text}</Say>
        {subject.grades.map((g) => (
          <Row key={g.id}>
            <Say style={{ flex: 1 }}>{g.name}</Say>
            <Say voice="strong">
              {short(g.score)}/{subject.max}
            </Say>
            <Say voice="small">{short(g.weight)}%</Say>
            <IconButton
              icon="trash"
              label={`${t('remove')}: ${g.name}`}
              onPress={() =>
                undoable(t('removed'), () =>
                  changeSubject(name, { grades: subject.grades.filter((x) => x.id !== g.id) }),
                )
              }
            />
          </Row>
        ))}
        <Field label={t('gradeName')} value={what} onChangeText={setWhat} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Field
            style={{ flex: 1 }}
            label={t('gradeScore')}
            value={score}
            onChangeText={setScore}
            keyboardType="decimal-pad"
          />
          <Field
            style={{ flex: 1 }}
            label={t('gradeWeight')}
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
          />
        </View>
        <PencilButton label={t('addGrade')} disabled={!valid} onPress={add} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Field
            style={{ flex: 1 }}
            label={t('scale')}
            defaultValue={String(subject.max)}
            keyboardType="decimal-pad"
            onChangeText={(x) => numberOf(x) > 0 && changeSubject(name, { max: numberOf(x) })}
          />
          <Field
            style={{ flex: 1 }}
            label={t('passWith')}
            defaultValue={String(subject.pass)}
            keyboardType="decimal-pad"
            onChangeText={(x) => numberOf(x) > 0 && changeSubject(name, { pass: numberOf(x) })}
          />
        </View>
      </Sheet>
    </Sketch>
  )
}
