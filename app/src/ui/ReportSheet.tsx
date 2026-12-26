import { useState } from 'react'
import { call } from '../data/server'
import { say } from '../data/store'
import { useWords } from '../words'
import { Field, PencilButton, Say } from './basics'
import { Sheet } from './screen'

/** Something wrong or offensive in an answer goes to us, without knowing who sent it. */
export function ReportSheet({
  agent,
  answer,
  about,
  onClose,
}: {
  agent: string
  answer: string
  /** Which part of the page, shown to the student */
  about?: string
  onClose: () => void
}) {
  const t = useWords()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    setBusy(true)
    try {
      // The server takes 4000 letters at most: a longer answer is cut, never refused.
      await call('report', { agent, reason, answer: answer.slice(0, 4000) })
      say(t('reported'))
      onClose()
    } catch {
      say(t('failed'))
      setBusy(false)
    }
  }
  return (
    <Sheet open title={t('report')} onClose={onClose}>
      {!!about && <Say voice="strong">{about}</Say>}
      <Field label={t('reportWhy')} value={reason} onChangeText={setReason} multiline autoFocus />
      <Say voice="small">{t('reportNote')}</Say>
      <PencilButton label={t('sendReport')} onPress={send} disabled={busy || !reason.trim()} />
    </Sheet>
  )
}
