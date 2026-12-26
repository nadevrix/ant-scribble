import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Keyboard, Platform, Pressable, TextInput, View } from 'react-native'
import { plain } from '../../core/plain.ts'
import { say, set, useStore } from '../../data/store'
import { askTeacher } from '../../data/teacher'
import { Ant } from '../../ui/Ant'
import { Icon, IconButton, InkLink, Row, Say } from '../../ui/basics'
import { Paper } from '../../ui/Paper'
import { chatPage } from '../../ui/pages'
import { ReportSheet } from '../../ui/ReportSheet'
import { Sketch } from '../../ui/Sketch'
import { Header, Screen, Scroll } from '../../ui/screen'
import { COLUMN, color, font } from '../../ui/theme'
import { isWord, useWords } from '../../words'

export default function Teacher() {
  const t = useWords()
  const messages = useStore((s) => s.messages)
  const notes = useStore((s) => s.notes)
  const lang = useStore((s) => s.settings.lang)
  const [text, setText] = useState('')
  const [about, setAbout] = useState('')
  const [busy, setBusy] = useState(false)
  const [work, setWork] = useState('')
  const [reporting, setReporting] = useState('')

  const send = async (question: string, note = about) => {
    if (!question.trim() || busy) return
    setText('')
    if (Platform.OS !== 'web') Keyboard.dismiss()
    setBusy(true)
    await askTeacher(question.trim(), note, setWork)
    setWork('')
    setBusy(false)
  }

  // Coming from a note: she already knows which one, and a chosen exercise is asked right away.
  const asking = useStore((s) => s.asking)
  useEffect(() => {
    if (!asking) return
    set({ asking: null })
    setAbout(asking.note)
    if (asking.text) send(asking.text, asking.note)
  })

  const html = useMemo(() => chatPage(messages, notes), [messages, notes, lang])
  const act = (name: string, arg: string) => {
    if (name === 'open') router.push(`/note/${arg}`)
    if (name === 'report') setReporting(arg)
    if (name === 'again') {
      const failed = messages.find((m) => m.id === arg)
      set((s) => ({ messages: s.messages.filter((m) => m.id !== arg) }))
      if (failed) send(failed.text)
    }
  }
  const doing = `doing_${work}`
  const reported = messages.find((m) => m.id === reporting)
  return (
    <Screen>
      <Header title={t('teacher')}>
        {messages.length > 0 && !busy && (
          <InkLink
            label={t('clearChat')}
            style={{ paddingRight: 12 }}
            onPress={() => {
              set({ messages: [] })
              setAbout('')
              say(t('chatCleared'), () => set({ messages, bubble: null }))
            }}
          />
        )}
      </Header>
      {messages.length ? (
        <Paper html={html} onAct={act} toEnd />
      ) : (
        <Scroll style={{ alignItems: 'center', gap: 12 }}>
          <Ant film="teacher-idle" size={210} />
          <Say voice="title">{t('teacherHello')}</Say>
          <Say style={{ textAlign: 'center', maxWidth: 400 }}>{t('teacherHelloBody')}</Say>
          {([t('tryAsk1'), t('tryAsk2'), t('tryAsk3')] as const).map((question) => (
            <Pressable key={question} accessibilityRole="button" onPress={() => send(question)}>
              {({ pressed }) => (
                <Sketch
                  fill={pressed ? color.pale : color.sheet}
                  width={1.5}
                  seed={question.length}
                  inner={{ paddingHorizontal: 18, paddingVertical: 12 }}
                >
                  <Say>{question}</Say>
                </Sketch>
              )}
            </Pressable>
          ))}
          <Say voice="small">{t('isAi')}</Say>
        </Scroll>
      )}
      {busy && (
        <Row style={{ width: '100%', maxWidth: COLUMN, alignSelf: 'center', paddingHorizontal: 16 }}>
          <Ant film={work === 'solve' ? 'engineer-write' : 'teacher-think'} size={76} />
          <Say voice="hand" accessibilityLiveRegion="polite" style={{ flex: 1 }}>
            {isWord(doing) ? t(doing) : t('thinking')}…
          </Say>
        </Row>
      )}
      <View
        style={{
          width: '100%',
          maxWidth: COLUMN,
          alignSelf: 'center',
          paddingHorizontal: 12,
          paddingVertical: 8,
          gap: 2,
        }}
      >
        {!!about && !!notes[about] && (
          <Row>
            <Say voice="small" numberOfLines={1} style={{ flex: 1, paddingLeft: 8 }}>
              {plain(notes[about].title)}
            </Say>
            <IconButton
              icon="close"
              size={16}
              label={t('close')}
              style={{ height: 32 }}
              onPress={() => setAbout('')}
            />
          </Row>
        )}
        <Row style={{ gap: 6, alignItems: 'flex-end' }}>
          <Sketch fill={color.sheet} seed={14} width={1.8} style={{ flex: 1 }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={t('askAnything')}
              placeholderTextColor={color.soft}
              accessibilityLabel={t('askAnything')}
              multiline
              // On Android a number of rows would fix the height; without it the box grows with the text.
              rows={Platform.OS === 'web' ? 1 : undefined}
              submitBehavior="submit"
              onSubmitEditing={() => send(text)}
              onKeyPress={(event) => {
                // On a computer Enter sends and Shift + Enter makes a new line.
                const key = event.nativeEvent as unknown as KeyboardEvent
                if (Platform.OS !== 'web' || key.key !== 'Enter' || key.shiftKey) return
                event.preventDefault()
                send(text)
              }}
              style={[
                {
                  fontFamily: font.text,
                  fontSize: 17,
                  lineHeight: 24,
                  color: color.ink,
                  maxHeight: 130,
                  minHeight: 50,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                },
                { outlineStyle: 'none', fieldSizing: 'content' } as object,
              ]}
            />
          </Sketch>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('sendReport')}
            accessibilityState={{ disabled: busy || !text.trim() }}
            disabled={busy || !text.trim()}
            onPress={() => send(text)}
            style={{ opacity: busy || !text.trim() ? 0.45 : 1 }}
          >
            <Sketch
              fill={color.yellow}
              raised
              seed={15}
              inner={{ width: 54, height: 52, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="send" />
            </Sketch>
          </Pressable>
        </Row>
      </View>
      {reported && <ReportSheet agent="teacher" answer={reported.text} onClose={() => setReporting('')} />}
    </Screen>
  )
}
